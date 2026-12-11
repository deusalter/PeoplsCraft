// Milestone C18 QA Tests:
// 1. CrucibleBriefingModel (5 Tiers I-V: ash, stone, gale, rift, night; par times parS < parA < parB < parC;
//    rpg.trials Map & Record + flags best grades S/A/B/C; 4 modifiers +0.35/+0.35/+0.45/+0.35;
//    exact multiplier progression 1.0x -> 1.35x -> 1.7x -> 2.15x -> 2.5x; onSelectTier/onToggleMod/onBeginTrial
//    custom & store-backed hooks, monotonic getCrucibleBriefingRev, resetCrucibleBriefingState, and strict
//    pixel-font safety: ASCII + Ā ā ī ū, zero ś/#/°/emoji/tofu).
// 2. WorldEventsBriefingModel (5 World Events: blood_moon, sky_storm, gloom_march, solar_eclipse, night_wake;
//    canonical & alias normalization via normalizeBriefingEventId; active/tracked/dormant status tags,
//    onFocusEvent custom & store-backed focusBriefingEvent, and strict pixel-font safety).
// 3. Interactive Journal Encounters <-> Crucible Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, guideMode: 'encounters' (4-pill header enc.mode.crucible)
//    <-> guideMode: 'crucible' (cr.mode.*), all 5 tier chips (cr.tier.*), cr.tier.card, all 4 mods (cr.mod.*),
//    cr.footer, cr.btn.begin, all 5 event cards (cr.ev.*), keyboard nav (1..5, ArrowUp/ArrowDown),
//    zero overlaps, zero bounds violations, zero pill ellipsis, zero tofu.
// 4. Full 2.5x Night Tier & Starter Ash Tier Visual Layout Audit across 320x240, 400x240, 427x240, 480x270:
//    endgame Tier V Night (2.5x, S-grade, multiple live/tracked events) and starter Tier I Ash (1.0x & 1.35x,
//    dormant & live events), zero overlaps, zero bounds violations, zero pill ellipsis, and zero tofu.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  BRIEFING_EVENT_KEYS,
  CRUCIBLE_MOD_KEYS,
  CRUCIBLE_TIER_KEYS,
  type BriefingEventKey,
  type CrucibleBriefingSpreadView,
  type CrucibleBriefingWords,
  type CrucibleModKey,
  type CrucibleTierKey,
  crucibleBriefingPages,
} from '../../src/ui/kit/screens/books/crucible';
import {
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
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BRIEFING_EVENT_IDS,
  CRUCIBLE_MOD_IDS,
  CRUCIBLE_TIER_IDS,
  type BriefingEventId,
  type CrucibleBriefingModel,
  type CrucibleModId,
  type CrucibleTierId,
  type WorldEventsBriefingModel,
  crucibleBriefingModel,
  focusBriefingEvent,
  formatMultiplier,
  formatParSec,
  getCrucibleBriefingRev,
  getCrucibleBriefingState,
  normalizeBriefingEventId,
  resetCrucibleBriefingState,
  selectCrucibleTier,
  setCrucibleMods,
  toggleCrucibleMod,
  triggerBeginCrucibleTrial,
  worldEventsBriefingModel,
} from '../../src/ui/models/crucibleBriefing';
import {
  type EncounterEntryModel,
  encounterGuideModel,
} from '../../src/ui/models/encounterGuide';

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
 * Strict pixel-font safety check for Crucible Briefing & World Events display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertCruciblePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedTier',
  'activeMods',
  'trackedEventId',
  'accent',
  'bestGrade',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertCruciblePixelFontSafe(value, path, TEXT);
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

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph, forbidden ś/#/°, or pill ellipsis fails immediately.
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
    if (str.includes('ś') || str.includes('#') || str.includes('°')) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden glyph (ś/#/°) rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    // Check ZERO pill ellipsis on mode tabs, tier chips, and action buttons
    if (
      (activeNodeId.startsWith('enc.mode.') ||
        activeNodeId.startsWith('cr.mode.') ||
        activeNodeId.startsWith('cr.tier.') ||
        activeNodeId.startsWith('cr.btn.')) &&
      activeNodeId !== 'cr.tier.card' &&
      (str.includes('...') || str.includes('…'))
    ) {
      violations.push(
        `${tag}/${activeNodeId}: pill label truncated with ellipsis: ${JSON.stringify(str)}`,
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
// 1. CrucibleBriefingModel (5 Tiers I-V, 4 Modifiers, 1.0x..2.5x, Par & Store)
// ============================================================================

test('crucibleBriefingModel covers 5 tiers (I-V), par times, Map/Record grades S/A/B/C, 4 modifiers (1.0x..2.5x), callbacks, store rev/reset, and strict pixel-font safety', () => {
  resetCrucibleBriefingState();

  assert.deepEqual([...CRUCIBLE_TIER_IDS], ['ash', 'stone', 'gale', 'rift', 'night']);
  assert.deepEqual([...CRUCIBLE_TIER_KEYS], [...CRUCIBLE_TIER_IDS]);
  assert.deepEqual([...CRUCIBLE_MOD_IDS], ['fury_surge', 'iron_posture', 'void_eclipse', 'dry_flask']);
  assert.deepEqual([...CRUCIBLE_MOD_KEYS], [...CRUCIBLE_MOD_IDS]);

  // 1a. Verify all 5 tiers (I: Ash .. V: Night), par times (parS < parA < parB < parC), and power scaling
  const expectedTierLabels: readonly [CrucibleTierId, 'I' | 'II' | 'III' | 'IV' | 'V', string][] = [
    ['ash', 'I', 'I: Ash'],
    ['stone', 'II', 'II: Stone'],
    ['gale', 'III', 'III: Gale'],
    ['rift', 'IV', 'IV: Rift'],
    ['night', 'V', 'V: Night'],
  ];

  const baseModel: CrucibleBriefingModel = crucibleBriefingModel({
    flags: new Set<string>(),
    rpg: null,
    selectedTier: 'ash',
    activeMods: [],
  });

  assert.equal(baseModel.selectedTier, 'ash');
  assert.equal(baseModel.selected.id, 'ash');
  assert.equal(baseModel.tiers.length, 5);
  assert.equal(baseModel.mods.length, 4);
  assert.equal(baseModel.activeMods.length, 0);
  assert.equal(baseModel.rewardMultiplier, 1.0);
  assert.equal(baseModel.multiplierText, '1.0x');

  let prevPower = 0;
  baseModel.tiers.forEach((tier, i) => {
    const [expId, expRoman, expBookLabel] = expectedTierLabels[i];
    assert.equal(tier.id, expId);
    assert.equal(tier.tierNum, i + 1);
    assert.equal(tier.roman, expRoman);
    assert.equal(tier.name, expBookLabel, `tier ${tier.id} resolves name "${expBookLabel}"`);
    assert.equal(tx(`ui.books:cr_t.${tier.id}`), expBookLabel, `ui.books:cr_t.${tier.id} is "${expBookLabel}"`);
    assert.ok(tier.shortLabel.length > 0, `${tier.id}: non-empty shortLabel`);
    assert.ok(tier.recommendedPower > prevPower, `${tier.id}: recommendedPower increases monotonically`);
    prevPower = tier.recommendedPower;
    assert.ok(
      tier.parS > 0 && tier.parS < tier.parA && tier.parA < tier.parB && tier.parB < tier.parC,
      `${tier.id}: par times satisfy parS(${tier.parS}) < parA(${tier.parA}) < parB(${tier.parB}) < parC(${tier.parC})`,
    );
    assert.equal(tier.bestGrade, null, `${tier.id}: fresh tier has null bestGrade`);
    assert.equal(tier.clears, 0, `${tier.id}: fresh tier has 0 clears`);
    assert.equal(tier.selected, tier.id === 'ash');
  });

  assert.equal(formatParSec(75), '1:15');
  assert.equal(formatParSec(145), '2:25');
  assert.equal(formatMultiplier(1), '1.0x');
  assert.equal(formatMultiplier(1.35), '1.35x');
  assert.equal(formatMultiplier(1.7), '1.7x');
  assert.equal(formatMultiplier(2.15), '2.15x');
  assert.equal(formatMultiplier(2.5), '2.5x');
  assert.ok(baseModel.parLine.includes(formatParSec(baseModel.selected.parS)), 'parLine includes S par');

  // 1b. rpg.trials as plain Record + flags: verifies S / A / B / C grades & clears
  const recordModel = crucibleBriefingModel({
    flags: new Set<string>(['trial_grade:meadow:bronze', 'trial_clears:meadow:2']),
    rpg: {
      trials: {
        hollow: { clears: 3, bestGrade: 'B' },
        rift: { clears: 4, bestGrade: 'gold' },
        mythic: { clears: 5, bestGrade: 'S' },
        bossrush: { clears: 2, bestGrade: 'mythic' },
      },
    },
    selectedTier: 'night',
  });
  const recById = new Map(recordModel.tiers.map((t) => [t.id, t]));
  assert.equal(recById.get('ash')!.bestGrade, 'C', 'bronze flag maps to C grade');
  assert.equal(recById.get('ash')!.clears, 2);
  assert.equal(recById.get('stone')!.bestGrade, 'B', 'Record hollow B grade resolves');
  assert.equal(recById.get('stone')!.clears, 3);
  assert.equal(recById.get('gale')!.bestGrade, 'A', 'Record rift gold maps to A grade');
  assert.equal(recById.get('gale')!.clears, 4);
  assert.equal(recById.get('rift')!.bestGrade, 'S', 'Record mythic S grade resolves');
  assert.equal(recById.get('rift')!.clears, 5);
  assert.equal(recById.get('night')!.bestGrade, 'S', 'Record bossrush mythic maps to S grade');
  assert.equal(recById.get('night')!.clears, 2);
  assert.equal(recordModel.selected.id, 'night');
  assert.equal(recordModel.selected.bestGrade, 'S');

  // 1c. rpg.trials as Map: verifies S / A / B / C grades via canonical trial keys & tr_* keys
  const trialMap = new Map<string, { clears: number; bestGrade: string }>([
    ['meadow', { clears: 1, bestGrade: 'C' }],
    ['hollow', { clears: 2, bestGrade: 'silver' }],
    ['tr_rift', { clears: 3, bestGrade: 'A' }],
    ['mythic', { clears: 6, bestGrade: 'S' }],
  ]);
  const mapModel = crucibleBriefingModel({
    flags: new Set<string>(),
    rpg: { trials: trialMap },
    selectedTier: 'rift',
  });
  const mapById = new Map(mapModel.tiers.map((t) => [t.id, t]));
  assert.equal(mapById.get('ash')!.bestGrade, 'C');
  assert.equal(mapById.get('stone')!.bestGrade, 'B');
  assert.equal(mapById.get('gale')!.bestGrade, 'A');
  assert.equal(mapById.get('rift')!.bestGrade, 'S');
  assert.equal(mapById.get('night')!.bestGrade, null);

  // 1d. All 4 modifiers (+0.35, +0.35, +0.45, +0.35) & exact multiplier progression 1.0x -> 1.35x -> 1.7x -> 2.15x -> 2.5x
  const expectedModBonuses: readonly [CrucibleModId, number, string][] = [
    ['fury_surge', 0.35, '+0.35x'],
    ['iron_posture', 0.35, '+0.35x'],
    ['void_eclipse', 0.45, '+0.45x'],
    ['dry_flask', 0.35, '+0.35x'],
  ];
  baseModel.mods.forEach((mod, i) => {
    const [expId, expBonus, expTag] = expectedModBonuses[i];
    assert.equal(mod.id, expId);
    assert.equal(mod.multBonus, expBonus);
    assert.equal(mod.multTag, expTag);
    assert.equal(mod.active, false);
  });

  const progression: readonly [readonly CrucibleModId[], number, string][] = [
    [[], 1.0, '1.0x'],
    [['fury_surge'], 1.35, '1.35x'],
    [['fury_surge', 'iron_posture'], 1.7, '1.7x'],
    [['fury_surge', 'iron_posture', 'void_eclipse'], 2.15, '2.15x'],
    [['fury_surge', 'iron_posture', 'void_eclipse', 'dry_flask'], 2.5, '2.5x'],
  ];
  for (const [modList, expMult, expText] of progression) {
    const m = crucibleBriefingModel({ selectedTier: 'night', activeMods: modList });
    assert.equal(m.rewardMultiplier, expMult, `mods [${modList.join(',')}] yield multiplier ${expMult}`);
    assert.equal(m.multiplierText, expText, `mods [${modList.join(',')}] yield text "${expText}"`);
    assert.deepEqual([...m.activeMods], [...modList]);
  }

  // 1e. Custom callbacks (onSelectTier / onToggleMod / onBeginTrial)
  const calls: string[] = [];
  const customM = crucibleBriefingModel({
    selectedTier: 'gale',
    activeMods: ['fury_surge', 'void_eclipse'],
    onSelectTier: (id) => calls.push(`tier:${id}`),
    onToggleMod: (id) => calls.push(`mod:${id}`),
    onBeginTrial: (tier, mods, mult) => calls.push(`begin:${tier}:${mods.join('+')}:${mult}`),
  });
  customM.onSelectTier('night');
  customM.onToggleMod('dry_flask');
  customM.onBeginTrial(customM.selectedTier, customM.activeMods, customM.rewardMultiplier);
  assert.deepEqual(calls, ['tier:night', 'mod:dry_flask', 'begin:gale:fury_surge+void_eclipse:1.8']);

  // 1f. Store helpers + monotonic getCrucibleBriefingRev + resetCrucibleBriefingState
  let rev = getCrucibleBriefingRev();
  selectCrucibleTier('ash');
  assert.equal(getCrucibleBriefingRev(), rev, 'selecting already-selected default tier is a no-op');

  selectCrucibleTier('night');
  assert.equal(getCrucibleBriefingRev(), ++rev, 'selectCrucibleTier bumps rev');
  assert.equal(getCrucibleBriefingState().selectedTier, 'night');

  assert.equal(toggleCrucibleMod('fury_surge'), true);
  assert.equal(getCrucibleBriefingRev(), ++rev, 'toggleCrucibleMod on bumps rev');
  assert.equal(toggleCrucibleMod('void_eclipse'), true);
  assert.equal(getCrucibleBriefingRev(), ++rev, 'second toggleCrucibleMod on bumps rev');
  assert.deepEqual([...getCrucibleBriefingState().activeMods], ['fury_surge', 'void_eclipse']);

  assert.equal(toggleCrucibleMod('fury_surge'), false);
  assert.equal(getCrucibleBriefingRev(), ++rev, 'toggleCrucibleMod off bumps rev');
  assert.deepEqual([...getCrucibleBriefingState().activeMods], ['void_eclipse']);

  setCrucibleMods(['dry_flask', 'fury_surge', 'iron_posture', 'void_eclipse']);
  assert.equal(getCrucibleBriefingRev(), ++rev, 'setCrucibleMods bumps rev & canonicalizes order');
  assert.deepEqual([...getCrucibleBriefingState().activeMods], [...CRUCIBLE_MOD_IDS]);

  setCrucibleMods([...CRUCIBLE_MOD_IDS]);
  assert.equal(getCrucibleBriefingRev(), rev, 'identical setCrucibleMods is a no-op');

  const launch = triggerBeginCrucibleTrial();
  assert.equal(getCrucibleBriefingRev(), ++rev, 'triggerBeginCrucibleTrial bumps rev');
  assert.equal(launch.tier, 'night');
  assert.deepEqual([...launch.mods], [...CRUCIBLE_MOD_IDS]);
  assert.equal(launch.multiplier, 2.5);
  assert.equal(getCrucibleBriefingState().launchCount, 1);
  assert.equal(getCrucibleBriefingState().lastLaunch?.multiplier, 2.5);

  // Default store-backed callbacks via crucibleBriefingModel()
  const storeBacked = crucibleBriefingModel();
  storeBacked.onSelectTier('stone');
  assert.equal(getCrucibleBriefingRev(), ++rev, 'default onSelectTier updates store');
  storeBacked.onToggleMod('dry_flask');
  assert.equal(getCrucibleBriefingRev(), ++rev, 'default onToggleMod updates store');
  storeBacked.onBeginTrial('stone', ['fury_surge'], 1.35);
  assert.equal(getCrucibleBriefingRev(), ++rev, 'default onBeginTrial updates store');
  assert.equal(getCrucibleBriefingState().launchCount, 2);

  resetCrucibleBriefingState();
  assert.equal(getCrucibleBriefingRev(), ++rev, 'resetCrucibleBriefingState bumps rev when dirty');
  const cleared = getCrucibleBriefingState();
  assert.equal(cleared.selectedTier, 'ash');
  assert.deepEqual([...cleared.activeMods], []);
  assert.equal(cleared.trackedEventId, null);
  assert.equal(cleared.launchCount, 0);
  assert.equal(cleared.lastLaunch, null);

  resetCrucibleBriefingState();
  assert.equal(getCrucibleBriefingRev(), rev, 'second resetCrucibleBriefingState is idempotent');

  // 1g. Strict pixel-font safety across full 2.5x endgame model & starter model
  const full25Model = crucibleBriefingModel({
    flags: new Set<string>(['trial_grade:bossrush:mythic']),
    selectedTier: 'night',
    activeMods: [...CRUCIBLE_MOD_IDS],
  });
  assertAllDisplayStringsSafe(full25Model, 'crucibleBriefingModel(night-2.5x)');
  assertAllDisplayStringsSafe(baseModel, 'crucibleBriefingModel(ash-base)');
  for (const t of full25Model.tiers) {
    assertCruciblePixelFontSafe(t.roman, `tier.${t.id}.roman`, SMALL);
    assertCruciblePixelFontSafe(t.name, `tier.${t.id}.name`, SMALL);
    assertCruciblePixelFontSafe(tx(`ui.books:cr_t.${t.id}`), `ui.books:cr_t.${t.id}`, SMALL);
  }
  for (const mod of full25Model.mods) {
    assertCruciblePixelFontSafe(mod.name, `mod.${mod.id}.name`, SMALL);
    assertCruciblePixelFontSafe(mod.effectLine, `mod.${mod.id}.effectLine`, SMALL);
    assertCruciblePixelFontSafe(mod.multTag, `mod.${mod.id}.multTag`, SMALL);
    assertCruciblePixelFontSafe(tx(`ui.books:cr_m.${mod.id}`), `ui.books:cr_m.${mod.id}`, SMALL);
    assertCruciblePixelFontSafe(tx(`ui.books:cr_me.${mod.id}`), `ui.books:cr_me.${mod.id}`, SMALL);
  }
  assertCruciblePixelFontSafe(full25Model.multiplierText, 'multiplierText', SMALL);
  assertCruciblePixelFontSafe(full25Model.parLine, 'parLine', SMALL);
});

// ============================================================================
// 2. WorldEventsBriefingModel (5 World Events, Live/Tracked/Dormant & Aliases)
// ============================================================================

test('worldEventsBriefingModel covers all 5 world events, alias normalization, live/tracked/dormant states, onFocusEvent & strict pixel-font safety', () => {
  resetCrucibleBriefingState();

  assert.deepEqual([...BRIEFING_EVENT_IDS], [
    'blood_moon',
    'sky_storm',
    'gloom_march',
    'solar_eclipse',
    'night_wake',
  ]);
  assert.deepEqual([...BRIEFING_EVENT_KEYS], [...BRIEFING_EVENT_IDS]);

  // 2a. Canonical & alias normalization
  assert.equal(normalizeBriefingEventId('blood_moon'), 'blood_moon');
  assert.equal(normalizeBriefingEventId('blood_eclipse'), 'blood_moon');
  assert.equal(normalizeBriefingEventId('BLOOD_ECLIPSE'), 'blood_moon');
  assert.equal(normalizeBriefingEventId('sky_storm'), 'sky_storm');
  assert.equal(normalizeBriefingEventId('storm'), 'sky_storm');
  assert.equal(normalizeBriefingEventId('tempest_front'), 'sky_storm');
  assert.equal(normalizeBriefingEventId('gloom_march'), 'gloom_march');
  assert.equal(normalizeBriefingEventId('raid'), 'gloom_march');
  assert.equal(normalizeBriefingEventId('night_raid'), 'gloom_march');
  assert.equal(normalizeBriefingEventId('solar_eclipse'), 'solar_eclipse');
  assert.equal(normalizeBriefingEventId('solar_flare'), 'solar_eclipse');
  assert.equal(normalizeBriefingEventId('night_wake'), 'night_wake');
  assert.equal(normalizeBriefingEventId('astral_convergence'), 'night_wake');
  assert.equal(normalizeBriefingEventId('astral_starfall'), 'night_wake');
  assert.equal(normalizeBriefingEventId('void_wake'), 'night_wake');
  assert.equal(normalizeBriefingEventId(null), null);
  assert.equal(normalizeBriefingEventId(undefined), null);
  assert.equal(normalizeBriefingEventId(''), null);
  assert.equal(normalizeBriefingEventId('unknown_phenomenon'), null);

  // 2b. All dormant baseline & exact 5 event names
  const dormant: WorldEventsBriefingModel = worldEventsBriefingModel({
    flags: new Set<string>(),
    activeEventId: null,
    trackedEventId: null,
  });
  assert.equal(dormant.events.length, 5);
  assert.equal(dormant.activeCount, 0);
  assert.equal(dormant.trackedEventId, null);
  assert.deepEqual(
    dormant.events.map((e) => e.name),
    ['Blood Moon', 'Sky Storm', 'Gloom March', 'Solar Eclipse', 'Night Wake'],
  );
  for (const ev of dormant.events) {
    assert.equal(ev.active, false);
    assert.equal(ev.tracked, false);
    assert.equal(ev.statusTag, tx('ui.books:cr_ev_dormant') || 'Dormant');
    assert.ok(ev.locus.length > 0, `${ev.id}: non-empty locus`);
    assert.ok(ev.recommendedPower > 0, `${ev.id}: positive recommendedPower`);
    assert.ok(ev.powerTag.includes(String(ev.recommendedPower)), `${ev.id}: powerTag includes GP`);
    assert.ok(ev.dropsSummary.length > 0, `${ev.id}: non-empty dropsSummary`);
  }

  // 2c. Active (single alias + multi activeEventIds + flags) & Tracked states
  const mixed = worldEventsBriefingModel({
    flags: new Set<string>(['wev_live:raid']),
    activeEventId: 'solar_flare',
    activeEventIds: ['blood_eclipse'],
    trackedEventId: 'night_wake',
  });
  assert.equal(mixed.activeCount, 3, 'blood_moon + gloom_march + solar_eclipse active');
  assert.equal(mixed.trackedEventId, 'night_wake');
  const byId = new Map(mixed.events.map((e) => [e.id, e]));
  assert.equal(byId.get('blood_moon')!.active, true);
  assert.equal(byId.get('blood_moon')!.statusTag, tx('ui.books:cr_ev_live') || 'Live');
  assert.equal(byId.get('gloom_march')!.active, true);
  assert.equal(byId.get('gloom_march')!.statusTag, tx('ui.books:cr_ev_live') || 'Live');
  assert.equal(byId.get('solar_eclipse')!.active, true);
  assert.equal(byId.get('solar_eclipse')!.statusTag, tx('ui.books:cr_ev_live') || 'Live');
  assert.equal(byId.get('night_wake')!.active, false);
  assert.equal(byId.get('night_wake')!.tracked, true);
  assert.equal(byId.get('night_wake')!.statusTag, tx('ui.books:cr_ev_track') || 'Tracked');
  assert.equal(byId.get('sky_storm')!.active, false);
  assert.equal(byId.get('sky_storm')!.tracked, false);
  assert.equal(byId.get('sky_storm')!.statusTag, tx('ui.books:cr_ev_dormant') || 'Dormant');

  // Active status takes visual precedence over tracked when the same event is both live and tracked
  const liveAndTracked = worldEventsBriefingModel({
    activeEventId: 'astral_convergence',
    trackedEventId: 'night_wake',
  });
  const nw = liveAndTracked.events.find((e) => e.id === 'night_wake')!;
  assert.equal(nw.active, true);
  assert.equal(nw.tracked, true);
  assert.equal(nw.statusTag, tx('ui.books:cr_ev_live') || 'Live');

  // 2d. Custom onFocusEvent callback & store-backed focusBriefingEvent + rev
  const focusedCalls: BriefingEventId[] = [];
  const customEv = worldEventsBriefingModel({
    onFocusEvent: (id) => focusedCalls.push(id),
  });
  customEv.onFocusEvent('sky_storm');
  customEv.onFocusEvent('night_wake');
  assert.deepEqual(focusedCalls, ['sky_storm', 'night_wake']);

  let rev = getCrucibleBriefingRev();
  const storeEv = worldEventsBriefingModel();
  storeEv.onFocusEvent('solar_eclipse');
  assert.equal(getCrucibleBriefingRev(), ++rev, 'default onFocusEvent updates store & bumps rev');
  assert.equal(getCrucibleBriefingState().trackedEventId, 'solar_eclipse');

  focusBriefingEvent('solar_eclipse');
  assert.equal(getCrucibleBriefingRev(), rev, 'focusing same event is idempotent');

  focusBriefingEvent(null);
  assert.equal(getCrucibleBriefingRev(), ++rev, 'clearing focus bumps rev');
  assert.equal(getCrucibleBriefingState().trackedEventId, null);

  resetCrucibleBriefingState();

  // 2e. Strict pixel-font safety across dormant & active/tracked models + ui-books tokens
  assertAllDisplayStringsSafe(dormant, 'worldEventsBriefingModel(dormant)');
  assertAllDisplayStringsSafe(mixed, 'worldEventsBriefingModel(mixed)');
  for (const ev of mixed.events) {
    assertCruciblePixelFontSafe(ev.name, `ev.${ev.id}.name`, SMALL);
    assertCruciblePixelFontSafe(ev.locus, `ev.${ev.id}.locus`, SMALL);
    assertCruciblePixelFontSafe(ev.powerTag, `ev.${ev.id}.powerTag`, SMALL);
    assertCruciblePixelFontSafe(ev.dropsSummary, `ev.${ev.id}.dropsSummary`, SMALL);
    assertCruciblePixelFontSafe(ev.statusTag, `ev.${ev.id}.statusTag`, SMALL);
    assertCruciblePixelFontSafe(tx(`ui.books:cr_ev_n.${ev.id}`), `ui.books:cr_ev_n.${ev.id}`, SMALL);
    assertCruciblePixelFontSafe(tx(`ui.books:cr_ev_l.${ev.id}`), `ui.books:cr_ev_l.${ev.id}`, SMALL);
    assertCruciblePixelFontSafe(tx(`ui.books:cr_ev_d.${ev.id}`), `ui.books:cr_ev_d.${ev.id}`, SMALL);
  }
});

// ============================================================================
// Shared Journal Encounters <-> Crucible Interactive Harness for Tests 3 & 4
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

const ENCOUNTER_WORDS: EncounterGuideWords = {
  title: tx('ui.books:enc_title') || 'Encounters',
  bestiaryTab: tx('ui.books:bst_tab') || 'Bosses',
  tasksTab: tx('ui.books:rcp_tab_tasks') || 'Tasks',
  worldTab: tx('ui.books:enc_tab') || 'World',
  crucibleTab: tx('ui.books:cr_tab') || 'Crucible',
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
  emptyFilter: tx('ui.books:enc_empty') || 'No encounters in this filter.',
  moreAbove: 'More above',
  moreBelow: 'More below',
};

const CRUCIBLE_WORDS: CrucibleBriefingWords = {
  tasksTab: tx('ui.books:rcp_tab_tasks') || 'Tasks',
  bestiaryTab: tx('ui.books:bst_tab') || 'Bosses',
  worldTab: tx('ui.books:enc_tab') || 'World',
  crucibleTab: tx('ui.books:cr_tab') || 'Crucible',
  modsHead: tx('ui.books:cr_mods_head') || 'Challenge Mods',
  rewardLabel: tx('ui.books:cr_reward_label') || 'Reward',
  beginBtn: tx('ui.books:cr_begin') || 'Begin Trial',
  eventsTitle: tx('ui.books:cr_events_title') || 'World Events',
  evLive: tx('ui.books:cr_ev_live') || 'Live',
  evTracked: tx('ui.books:cr_ev_track') || 'Tracked',
  evDormant: tx('ui.books:cr_ev_dormant') || 'Dormant',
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

function createInteractiveCrucibleJournal(opts: {
  guideMode: GuideMode;
  flags: ReadonlySet<string>;
  rpgTrials?: unknown;
  initialTier?: CrucibleTierKey;
  initialMods?: readonly CrucibleModKey[];
  activeEventIds?: readonly string[];
  initialTrackedEventId?: BriefingEventKey | null;
}) {
  const state = {
    guideMode: opts.guideMode,
    encFilter: 'all' as EncounterFilterKey,
    encRow: 0,
    encScroll: 0,
    selectedTier: (opts.initialTier ?? 'ash') as CrucibleTierKey,
    activeMods: [...(opts.initialMods ?? [])] as CrucibleModKey[],
    trackedEventId: (opts.initialTrackedEventId ?? null) as BriefingEventKey | null,
    beginCount: 0,
    lastLaunchTier: null as CrucibleTierKey | null,
    lastLaunchMult: 1,
  };

  const buildView = (): JournalView => {
    const encModel = encounterGuideModel({
      flags: opts.flags,
      rpg: opts.rpgTrials ? { trials: opts.rpgTrials as never } : null,
      dim: 2,
      playerLevel: 45,
      activeWorldEventId: opts.activeEventIds?.[0] ?? null,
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
      onCrucibleMode: () => {
        state.guideMode = 'crucible';
      },
    };

    const cm = crucibleBriefingModel({
      flags: opts.flags,
      rpg: opts.rpgTrials ? { trials: opts.rpgTrials } : null,
      selectedTier: state.selectedTier,
      activeMods: state.activeMods,
      onSelectTier: (id) => {
        state.selectedTier = id;
      },
      onToggleMod: (id) => {
        const idx = state.activeMods.indexOf(id);
        if (idx >= 0) state.activeMods.splice(idx, 1);
        else state.activeMods.push(id);
      },
      onBeginTrial: (tier, _mods, mult) => {
        state.beginCount++;
        state.lastLaunchTier = tier;
        state.lastLaunchMult = mult;
      },
    });

    const em = worldEventsBriefingModel({
      flags: opts.flags,
      activeEventIds: opts.activeEventIds,
      trackedEventId: state.trackedEventId,
      onFocusEvent: (id) => {
        state.trackedEventId = id;
      },
    });

    const eventsTally = em.activeCount > 0
      ? tx('ui.books:cr_live_tally', { n: em.activeCount }) || `${em.activeCount} Live`
      : tx('ui.books:cr_ev_dormant') || 'Dormant';

    const crucible: CrucibleBriefingSpreadView = {
      selectedTier: cm.selectedTier,
      tiers: cm.tiers.map((t) => ({
        id: t.id,
        roman: t.roman,
        name: tx(`ui.books:cr_t.${t.id}`) || t.name,
        gpText: tx('ui.books:cr_gp', { n: t.recommendedPower }) || `GP ${t.recommendedPower}`,
        bestGrade: t.bestGrade,
        gradeText: t.bestGrade ? (tx('ui.books:cr_grade', { g: t.bestGrade }) || `Best ${t.bestGrade}`) : '--',
        cleared: t.clears > 0 || t.bestGrade !== null,
        accent: t.accent,
      })),
      mods: cm.mods.map((m) => ({
        id: m.id,
        name: tx(`ui.books:cr_m.${m.id}`) || m.name,
        effect: tx(`ui.books:cr_me.${m.id}`) || m.effectLine,
        bonusText: m.multTag,
        active: m.active,
        accent: m.accent,
      })),
      parLine: cm.parLine,
      sParTag: tx('ui.books:cr_s_par', { t: formatParSec(cm.selected.parS) }) || `S Par ${formatParSec(cm.selected.parS)}`,
      rewardMultiplier: cm.rewardMultiplier,
      multiplierText: cm.multiplierText,
      events: em.events.map((ev) => ({
        id: ev.id,
        name: tx(`ui.books:cr_ev_n.${ev.id}`) || ev.name,
        locus: tx(`ui.books:cr_ev_l.${ev.id}`) || ev.locus,
        powerTag: ev.powerTag,
        dropsSummary: tx(`ui.books:cr_ev_d.${ev.id}`) || ev.dropsSummary,
        active: ev.active,
        tracked: ev.tracked,
        accent: ev.accent,
      })),
      activeEventCount: em.activeCount,
      trackedEventId: em.trackedEventId,
      eventsTally,
      words: CRUCIBLE_WORDS,
      onTasksMode: () => {
        state.guideMode = 'tasks';
      },
      onBestiaryMode: () => {
        state.guideMode = 'bestiary';
      },
      onEncountersMode: () => {
        state.guideMode = 'encounters';
      },
      onSelectTier: (id) => cm.onSelectTier(id),
      onToggleMod: (id) => cm.onToggleMod(id),
      onBeginTrial: () => cm.onBeginTrial(cm.selectedTier, cm.activeMods, cm.rewardMultiplier),
      onFocusEvent: (id) => em.onFocusEvent(id),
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
      encounters,
      crucible,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [],
      people: 0,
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
// 3. Interactive Journal Encounters <-> Crucible Spread Audit (All 4 Viewports)
// ============================================================================

test('Journal Encounters <-> Crucible spread switches modes, clicks all 5 tiers, toggles all 4 mods, launches trial, focuses all 5 events & runs keyboard nav with ZERO overlaps, bounds violations, pill ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof crucibleBriefingPages, 'function');

  const violations: string[] = [];
  const flags = new Set<string>([
    'trial_grade:meadow:gold',
    'trial_grade:hollow:silver',
    'trial_grade:rift:gold',
    'trial_grade:mythic:mythic',
    'trial_grade:bossrush:mythic',
    'done:blood_eclipse',
  ]);

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveCrucibleJournal({
      guideMode: 'encounters',
      flags,
      initialTier: 'ash',
      initialMods: [],
      activeEventIds: ['solar_eclipse'],
      initialTrackedEventId: 'blood_moon',
    });

    // 1. Render guideMode: 'encounters' with 4-pill header (TASKS | BOSSES | WORLD | CRUCIBLE) & click enc.mode.crucible
    const encAudit = auditBookSpread(harness.buildView(), ui, w, h, `enc-4pill/${w}x${h}`, violations);
    for (const pillId of ['enc.mode.tasks', 'enc.mode.bestiary', 'enc.mode.encounters', 'enc.mode.crucible']) {
      assert.ok(
        encAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Encounters header mounts ${pillId}`,
      );
    }
    activateNode(encAudit.nodes.find((n) => n.id === 'enc.mode.crucible')!.node);
    assert.equal(harness.state.guideMode, 'crucible', `${w}x${h}: clicking enc.mode.crucible enters crucible mode`);

    // 2. Render guideMode: 'crucible' and verify all required node IDs exist
    const crInit = auditBookSpread(harness.buildView(), ui, w, h, `cr-init/${w}x${h}`, violations);
    const requiredIds = [
      'cr.mode.tasks',
      'cr.mode.bestiary',
      'cr.mode.encounters',
      'cr.mode.crucible',
      'cr.tier.ash',
      'cr.tier.stone',
      'cr.tier.gale',
      'cr.tier.rift',
      'cr.tier.night',
      'cr.tier.card',
      'cr.mod.fury_surge',
      'cr.mod.iron_posture',
      'cr.mod.void_eclipse',
      'cr.mod.dry_flask',
      'cr.footer',
      'cr.btn.begin',
      'cr.ev.blood_moon',
      'cr.ev.sky_storm',
      'cr.ev.gloom_march',
      'cr.ev.solar_eclipse',
      'cr.ev.night_wake',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        crInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Crucible spread mounts required node "${reqId}"`,
      );
    }

    // 3. Mode pill round-trips (cr.mode.tasks, cr.mode.bestiary, cr.mode.encounters)
    activateNode(crInit.nodes.find((n) => n.id === 'cr.mode.tasks')!.node);
    assert.equal(harness.state.guideMode, 'tasks');
    activateNode(crInit.nodes.find((n) => n.id === 'cr.mode.bestiary')!.node);
    assert.equal(harness.state.guideMode, 'bestiary');
    activateNode(crInit.nodes.find((n) => n.id === 'cr.mode.encounters')!.node);
    assert.equal(harness.state.guideMode, 'encounters');
    harness.state.guideMode = 'crucible';

    // 4. Click all 5 tier chips (cr.tier.*) and audit each state
    for (const tierId of CRUCIBLE_TIER_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `cr-pre-${tierId}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `cr.tier.${tierId}`);
      assert.ok(chip, `${w}x${h}: tier chip cr.tier.${tierId} present`);
      activateNode(chip.node);
      assert.equal(harness.state.selectedTier, tierId, `${w}x${h}: clicking cr.tier.${tierId} selects it`);
      auditBookSpread(harness.buildView(), ui, w, h, `cr-sel-${tierId}/${w}x${h}`, violations);
    }

    // 5. Toggle all 4 modifiers (cr.mod.*) on one by one (verifying 1.35x -> 1.7x -> 2.15x -> 2.5x)
    const expectedMults = ['1.35x', '1.7x', '2.15x', '2.5x'];
    CRUCIBLE_MOD_KEYS.forEach((modId, idx) => {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `cr-pre-mod-${modId}/${w}x${h}`, violations);
      activateNode(pre.nodes.find((n) => n.id === `cr.mod.${modId}`)!.node);
      assert.ok(harness.state.activeMods.includes(modId), `${w}x${h}: toggling cr.mod.${modId} activates it`);
      const vAfter = harness.buildView();
      assert.equal(
        vAfter.crucible!.multiplierText,
        expectedMults[idx],
        `${w}x${h}: after ${modId}, multiplier reads ${expectedMults[idx]}`,
      );
      auditBookSpread(vAfter, ui, w, h, `cr-mod-${modId}/${w}x${h}`, violations);
    });

    // 6. Click cr.btn.begin to launch Tier V Night at 2.5x
    const beforeBegin = auditBookSpread(harness.buildView(), ui, w, h, `cr-pre-begin/${w}x${h}`, violations);
    activateNode(beforeBegin.nodes.find((n) => n.id === 'cr.btn.begin')!.node);
    assert.equal(harness.state.beginCount, 1, `${w}x${h}: cr.btn.begin triggers onBeginTrial`);
    assert.equal(harness.state.lastLaunchTier, 'night');
    assert.equal(harness.state.lastLaunchMult, 2.5);

    // 7. Click all 5 world event cards (cr.ev.*) and audit each tracked state
    for (const evId of BRIEFING_EVENT_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `cr-pre-ev-${evId}/${w}x${h}`, violations);
      activateNode(pre.nodes.find((n) => n.id === `cr.ev.${evId}`)!.node);
      assert.equal(harness.state.trackedEventId, evId, `${w}x${h}: clicking cr.ev.${evId} focuses it`);
      auditBookSpread(harness.buildView(), ui, w, h, `cr-ev-${evId}/${w}x${h}`, violations);
    }

    // 8. Keyboard navigation ('1'..'5' for tiers, ArrowDown/ArrowUp for world events)
    const tierKeys: readonly [string, CrucibleTierKey][] = [
      ['1', 'ash'],
      ['2', 'stone'],
      ['3', 'gale'],
      ['4', 'rift'],
      ['5', 'night'],
    ];
    for (const [k, expected] of tierKeys) {
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `cr-k-${k}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(k));
      assert.equal(harness.state.selectedTier, expected, `${w}x${h}: key "${k}" selects tier ${expected}`);
    }

    harness.state.trackedEventId = 'blood_moon';
    const kDn = auditBookSpread(harness.buildView(), ui, w, h, `cr-k-dn/${w}x${h}`, violations);
    kDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.trackedEventId, 'sky_storm', `${w}x${h}: ArrowDown moves blood_moon -> sky_storm`);

    const kUp = auditBookSpread(harness.buildView(), ui, w, h, `cr-k-up/${w}x${h}`, violations);
    kUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.trackedEventId, 'blood_moon', `${w}x${h}: ArrowUp moves sky_storm -> blood_moon`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Encounters <-> Crucible layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Full 2.5x Night Tier & Starter Ash Tier Visual Layout Audit (All 4 Viewports)
// ============================================================================

test('Endgame Tier V Night (2.5x, S-grade, multiple live events) and Starter Tier I Ash (1.0x/1.35x, dormant & live events) render with ZERO overlaps, bounds violations, pill ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  const endgameFlags = new Set<string>([
    'trial_grade:meadow:mythic',
    'trial_grade:hollow:gold',
    'trial_grade:rift:gold',
    'trial_grade:mythic:mythic',
    'trial_grade:bossrush:mythic',
  ]);
  const endgameTrials = new Map([
    ['meadow', { clears: 6, bestGrade: 'S' }],
    ['hollow', { clears: 4, bestGrade: 'A' }],
    ['rift', { clears: 3, bestGrade: 'A' }],
    ['mythic', { clears: 5, bestGrade: 'S' }],
    ['bossrush', { clears: 4, bestGrade: 'S' }],
  ]);

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Full Endgame: Tier V Night (2.5x, S-grade, Solar Eclipse & Blood Moon live + Night Wake tracked)
    const endgameHarness = createInteractiveCrucibleJournal({
      guideMode: 'crucible',
      flags: endgameFlags,
      rpgTrials: endgameTrials,
      initialTier: 'night',
      initialMods: [...CRUCIBLE_MOD_KEYS],
      activeEventIds: ['solar_eclipse', 'blood_moon'],
      initialTrackedEventId: 'night_wake',
    });

    const egView = endgameHarness.buildView();
    assert.equal(egView.crucible!.selectedTier, 'night');
    assert.equal(egView.crucible!.rewardMultiplier, 2.5);
    assert.equal(egView.crucible!.multiplierText, '2.5x');
    assert.equal(egView.crucible!.tiers[4].bestGrade, 'S');
    assert.equal(egView.crucible!.activeEventCount, 2);
    assert.equal(egView.crucible!.trackedEventId, 'night_wake');

    for (const tierId of CRUCIBLE_TIER_KEYS) {
      endgameHarness.state.selectedTier = tierId;
      auditBookSpread(endgameHarness.buildView(), ui, w, h, `endgame-${tierId}/${w}x${h}`, violations);
    }

    // 4b. Starter 1.0x (all dormant events)
    const starterDormant = createInteractiveCrucibleJournal({
      guideMode: 'crucible',
      flags: new Set<string>(),
      rpgTrials: null,
      initialTier: 'ash',
      initialMods: [],
      activeEventIds: [],
      initialTrackedEventId: null,
    });
    const stDormantView = starterDormant.buildView();
    assert.equal(stDormantView.crucible!.selectedTier, 'ash');
    assert.equal(stDormantView.crucible!.rewardMultiplier, 1.0);
    assert.equal(stDormantView.crucible!.multiplierText, '1.0x');
    assert.equal(stDormantView.crucible!.activeEventCount, 0);
    assert.equal(stDormantView.crucible!.tiers[0].bestGrade, null);
    auditBookSpread(stDormantView, ui, w, h, `starter-ash-1.0x/${w}x${h}`, violations);

    // 4c. Starter 1.35x (1 modifier + Blood Moon live)
    const starterBoosted = createInteractiveCrucibleJournal({
      guideMode: 'crucible',
      flags: new Set<string>(['trial_grade:meadow:bronze']),
      rpgTrials: null,
      initialTier: 'ash',
      initialMods: ['fury_surge'],
      activeEventIds: ['blood_moon'],
      initialTrackedEventId: 'gloom_march',
    });
    const stBoostedView = starterBoosted.buildView();
    assert.equal(stBoostedView.crucible!.selectedTier, 'ash');
    assert.equal(stBoostedView.crucible!.rewardMultiplier, 1.35);
    assert.equal(stBoostedView.crucible!.multiplierText, '1.35x');
    assert.equal(stBoostedView.crucible!.activeEventCount, 1);
    assert.equal(stBoostedView.crucible!.tiers[0].bestGrade, 'C');
    auditBookSpread(stBoostedView, ui, w, h, `starter-ash-1.35x/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame Night 2.5x & Starter Ash layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
