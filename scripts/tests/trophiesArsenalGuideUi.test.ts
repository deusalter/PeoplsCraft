// Milestone C27 QA Tests:
// 1. bossTrophiesModel & spiritArsenalModel progression, filtering, alias normalization,
//    callbacks, and reactive store transitions (all 4 Boss Trophy Plinths: solar_seraph_plinth,
//    glacial_sovereign_plinth, tempest_dragon_plinth, nightlord_eclipse_plinth; all 4 Spirit
//    Arsenal Formations: solar_phalanx_blades, glacial_crystal_swords, tempest_arc_drones,
//    nightlord_eclipse_daggers; exact weapon counts 5/6/4/7, exact cooldowns 12s/10s/14s/15s,
//    exact elements solar/frost/storm/void).
// 2. Armory 2-page spread layout audit across 320x240, 400x240, 427x240, and 480x270:
//    full endgame (4/4 claimed, 4/4 mastered, focused trophy + pinned formation), starter empty
//    filter (claimed when 0/4 + solar filter), endgame empty filter (unclaimed when 4/4 + void
//    filter), measure-based fit checks, ZERO overlaps, ZERO bounds violations, ZERO tofu, ZERO
//    ellipsis across all ar.* focus nodes (ar.tab.*, ar.tf.*, ar.tr.*, ar.ef.*, ar.fm.*).
// 3. Interactive mouse/keyboard navigation & Journal Standing integration:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, standingMode: 'atlas' mounts jr.atlas.armory
//    (ARMORY) with zero overlap/truncation, switches to 'armory', clicks & keyboard navigates
//    (1..4, ArrowLeft/Right, ArrowUp/Down, Enter) across trophy filters, trophies, elemental
//    filters, arsenal formations (pin/unpin), and tab jumps (atlas / sanctum / atelier) across
//    all 4 viewports.
// 4. Pixel-font safety & complete ui.books:ar_* catalog coverage:
//    every ar_* key resolves via tx(...) with ONLY ASCII + Ā ā ī ū, zero ś/#/°/…/·/!/emoji/
//    double-spaces, zero [ui.books:...] fallback markers, and zero tofu in TEXT and SMALL faces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hasText, textIds, tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import { measure } from '../../src/ui/kit/font/measure';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import {
  ARSENAL_FILTER_KEYS,
  ARSENAL_FORM_KEYS,
  type ArmorySpreadView,
  type ArmoryWords,
  type ArsenalFilterKey,
  type ArsenalFormKey,
  BOSS_TROPHY_KEYS,
  type BossTrophyKey,
  TROPHY_FILTER_KEYS,
  type TrophyFilterKey,
  armoryFocusId,
  armoryLeftPage,
  armoryPages,
  armoryRightFocusId,
  armoryRightPage,
} from '../../src/ui/kit/screens/books/armory';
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
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  ARSENAL_ELEMENT_FILTERS,
  ARSENAL_FORM_IDS,
  type ArsenalElementFilter,
  type ArsenalFormId,
  BOSS_TROPHY_IDS,
  type BossTrophiesModel,
  type BossTrophyId,
  type SpiritArsenalModel,
  TROPHY_FILTERS,
  type TrophyFilter,
  bossTrophiesModel,
  getTrophiesArsenalRev,
  getTrophiesArsenalState,
  normalizeArsenalElementFilter,
  normalizeArsenalFormId,
  normalizeBossTrophyId,
  normalizeTrophyFilter,
  pinArsenalForm,
  resetTrophiesArsenalState,
  selectBossTrophy,
  setArsenalElementFilter,
  setTrophyFilter,
  spiritArsenalModel,
} from '../../src/ui/models/trophiesArsenalGuide';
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
 * Strict pixel-font safety check for Boss Trophies & Spirit Arsenal display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, #, °, …, ·, !, emoji, double spaces, or tofu.
 * Note: TEXT renders Ā ā ī ū natively; SMALL renders ASCII capitals (armory.ts folds macrons via NFD).
 */
function assertArmoryPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedTrophyId',
  'elementFilter',
  'pinnedFormId',
  'element',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertArmoryPixelFontSafe(value, path, TEXT);
      assertArmoryPixelFontSafe(value, path, SMALL);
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
  renderedTexts: { nodeId: string; text: string; face: string; w: number }[];
  setActiveNodeId(id: string): void;
}

const ZERO_ELLIPSIS_NODE_PREFIXES = [
  'jr.atlas.standing',
  'jr.atlas.town',
  'jr.atlas.atlas',
  'jr.atlas.armory',
  'jr.atlas.g.',
  'ar.',
];

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any raw tofu glyph, forbidden ś/#/°/…/·, or ellipsis fails immediately.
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
  const renderedTexts: { nodeId: string; text: string; face: string; w: number }[] = [];

  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    renderedTexts.push({ nodeId: activeNodeId, text: str, face: f.name, w: measure(str, f) });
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
    if (str.includes('…') && (f === SMALL || activeNodeId.startsWith('ar.'))) {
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

  return {
    surf,
    renderedTexts,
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
// 1. bossTrophiesModel & spiritArsenalModel Progression, Filtering,
//    Alias Normalization, and Reactive Store Verification
// ============================================================================

test('bossTrophiesModel & spiritArsenalModel cover fresh state, exact counts/cooldowns/elements, alias normalization, claimed & elemental filtering, empty filter states, custom callbacks, and store transitions', () => {
  resetTrophiesArsenalState();

  assert.deepEqual([...BOSS_TROPHY_IDS], [
    'solar_seraph_plinth',
    'glacial_sovereign_plinth',
    'tempest_dragon_plinth',
    'nightlord_eclipse_plinth',
  ]);
  assert.deepEqual([...BOSS_TROPHY_KEYS], [...BOSS_TROPHY_IDS]);
  assert.deepEqual([...TROPHY_FILTERS], ['all', 'claimed', 'unclaimed']);
  assert.deepEqual([...TROPHY_FILTER_KEYS], [...TROPHY_FILTERS]);

  assert.deepEqual([...ARSENAL_FORM_IDS], [
    'solar_phalanx_blades',
    'glacial_crystal_swords',
    'tempest_arc_drones',
    'nightlord_eclipse_daggers',
  ]);
  assert.deepEqual([...ARSENAL_FORM_KEYS], [...ARSENAL_FORM_IDS]);
  assert.deepEqual([...ARSENAL_ELEMENT_FILTERS], ['all', 'solar', 'frost', 'storm', 'void']);
  assert.deepEqual([...ARSENAL_FILTER_KEYS], [...ARSENAL_ELEMENT_FILTERS]);

  // 1a. Fresh state {} -> 0/4 claimed trophies & 0/4 mastered arsenal formations
  const freshTrophies: BossTrophiesModel = bossTrophiesModel({});
  assert.equal(freshTrophies.filter, 'all');
  assert.equal(freshTrophies.all.length, 4);
  assert.equal(freshTrophies.entries.length, 4);
  assert.equal(freshTrophies.claimedCount, 0);
  assert.equal(freshTrophies.totalCount, 4);
  assert.equal(freshTrophies.shortTally, tx('ui.books:ar_tr_short', { n: 0 }) || '0/4');
  assert.equal(freshTrophies.tallyText, tx('ui.books:ar_tr_tally', { n: 0 }) || '0/4 claimed');
  assert.equal(freshTrophies.selectedTrophyId, null);
  assert.ok(
    freshTrophies.all.every(
      (tr) =>
        !tr.claimed &&
        !tr.selected &&
        tr.statusLabel === (tx('ui.books:ar_tr_open') || 'Open') &&
        tr.actionLabel === (tx('ui.books:ar_tr_pick') || 'Select'),
    ),
  );
  assertAllDisplayStringsSafe(freshTrophies, 'bossTrophiesModel(fresh)');

  const freshArsenal: SpiritArsenalModel = spiritArsenalModel({});
  assert.equal(freshArsenal.elementFilter, 'all');
  assert.equal(freshArsenal.all.length, 4);
  assert.equal(freshArsenal.entries.length, 4);
  assert.equal(freshArsenal.masteredCount, 0);
  assert.equal(freshArsenal.totalCount, 4);
  assert.equal(freshArsenal.tallyText, tx('ui.books:ar_fm_tally', { n: 0 }) || '0/4 mastered');
  assert.equal(freshArsenal.pinnedFormId, null);

  const expectedForms: readonly [
    ArsenalFormId,
    'solar' | 'frost' | 'storm' | 'void',
    number,
    number,
    string,
  ][] = [
    ['solar_phalanx_blades', 'solar', 5, 12, '12s'],
    ['glacial_crystal_swords', 'frost', 6, 10, '10s'],
    ['tempest_arc_drones', 'storm', 4, 14, '14s'],
    ['nightlord_eclipse_daggers', 'void', 7, 15, '15s'],
  ];
  for (let i = 0; i < expectedForms.length; i++) {
    const [id, element, weaponCount, cooldownSec, cooldownText] = expectedForms[i];
    const entry = freshArsenal.all[i];
    assert.equal(entry.id, id);
    assert.equal(entry.element, element);
    assert.equal(entry.weaponCount, weaponCount);
    assert.equal(entry.cooldownSec, cooldownSec);
    assert.equal(entry.cooldownText, cooldownText);
    assert.equal(entry.mastered, false);
    assert.equal(entry.pinned, false);
    assert.equal(entry.pinLabel, tx('ui.books:ar_fm_pin') || 'Pin');
  }
  assertAllDisplayStringsSafe(freshArsenal, 'spiritArsenalModel(fresh)');

  // 1b. Alias normalization (canonical IDs, aliases, case/whitespace, invalid -> null)
  const trophyAliases: readonly [string | null | undefined, BossTrophyId | null][] = [
    ['solar_seraph_plinth', 'solar_seraph_plinth'],
    ['solar_seraph', 'solar_seraph_plinth'],
    ['solar_plinth', 'solar_seraph_plinth'],
    ['seraph', 'solar_seraph_plinth'],
    ['sun_crest', 'solar_seraph_plinth'],
    ['trophy_solar', 'solar_seraph_plinth'],
    ['luminarch', 'solar_seraph_plinth'],
    ['  SOLAR-SERAPH  ', 'solar_seraph_plinth'],
    ['glacial_sovereign_plinth', 'glacial_sovereign_plinth'],
    ['glacial_sovereign', 'glacial_sovereign_plinth'],
    ['ice_halberd', 'glacial_sovereign_plinth'],
    ['glacies', 'glacial_sovereign_plinth'],
    ['frost', 'glacial_sovereign_plinth'],
    ['  Glacial Plinth ', 'glacial_sovereign_plinth'],
    ['tempest_dragon_plinth', 'tempest_dragon_plinth'],
    ['tempest_dragon', 'tempest_dragon_plinth'],
    ['storm_horn', 'tempest_dragon_plinth'],
    ['dragon', 'tempest_dragon_plinth'],
    ['storm', 'tempest_dragon_plinth'],
    ['  TEMPEST-DRAGON  ', 'tempest_dragon_plinth'],
    ['nightlord_eclipse_plinth', 'nightlord_eclipse_plinth'],
    ['nightlord_eclipse', 'nightlord_eclipse_plinth'],
    ['eclipse', 'nightlord_eclipse_plinth'],
    ['kalanasa', 'nightlord_eclipse_plinth'],
    ['void_plinth', 'nightlord_eclipse_plinth'],
    ['  Nightlord Plinth ', 'nightlord_eclipse_plinth'],
    ['', null],
    ['   ', null],
    ['unknown_plinth', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of trophyAliases) {
    assert.equal(normalizeBossTrophyId(raw), expected, `normalizeBossTrophyId(${JSON.stringify(raw)})`);
  }

  const trophyFilterAliases: readonly [string | null | undefined, TrophyFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['claimed', 'claimed'],
    ['placed', 'claimed'],
    ['unlocked', 'claimed'],
    ['earned', 'claimed'],
    ['collected', 'claimed'],
    ['  CLAIMED  ', 'claimed'],
    ['unclaimed', 'unclaimed'],
    ['open', 'unclaimed'],
    ['locked', 'unclaimed'],
    ['missing', 'unclaimed'],
    ['unplaced', 'unclaimed'],
    ['  OPEN  ', 'unclaimed'],
    ['', null],
    ['   ', null],
    ['bogus_filter', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of trophyFilterAliases) {
    assert.equal(
      normalizeTrophyFilter(raw),
      expected,
      `normalizeTrophyFilter(${JSON.stringify(raw)})`,
    );
  }

  const arsenalAliases: readonly [string | null | undefined, ArsenalFormId | null][] = [
    ['solar_phalanx_blades', 'solar_phalanx_blades'],
    ['solar_phalanx', 'solar_phalanx_blades'],
    ['solar_blades', 'solar_phalanx_blades'],
    ['phalanx', 'solar_phalanx_blades'],
    ['greatswords', 'solar_phalanx_blades'],
    ['  SOLAR-PHALANX  ', 'solar_phalanx_blades'],
    ['glacial_crystal_swords', 'glacial_crystal_swords'],
    ['crystal_swords', 'glacial_crystal_swords'],
    ['estocs', 'glacial_crystal_swords'],
    ['frost', 'glacial_crystal_swords'],
    ['  Crystal Swords ', 'glacial_crystal_swords'],
    ['tempest_arc_drones', 'tempest_arc_drones'],
    ['arc_drones', 'tempest_arc_drones'],
    ['drones', 'tempest_arc_drones'],
    ['storm', 'tempest_arc_drones'],
    ['  TEMPEST-DRONES  ', 'tempest_arc_drones'],
    ['nightlord_eclipse_daggers', 'nightlord_eclipse_daggers'],
    ['eclipse_daggers', 'nightlord_eclipse_daggers'],
    ['daggers', 'nightlord_eclipse_daggers'],
    ['void', 'nightlord_eclipse_daggers'],
    ['kalanasa', 'nightlord_eclipse_daggers'],
    ['  Eclipse Daggers  ', 'nightlord_eclipse_daggers'],
    ['', null],
    ['   ', null],
    ['unknown_form', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of arsenalAliases) {
    assert.equal(normalizeArsenalFormId(raw), expected, `normalizeArsenalFormId(${JSON.stringify(raw)})`);
  }

  const arsenalFilterAliases: readonly [string | null | undefined, ArsenalElementFilter | null][] = [
    ['all', 'all'],
    ['any', 'all'],
    ['  ALL  ', 'all'],
    ['solar', 'solar'],
    ['sun', 'solar'],
    ['radiant', 'solar'],
    ['  SOLAR  ', 'solar'],
    ['frost', 'frost'],
    ['ice', 'frost'],
    ['glacial', 'frost'],
    ['storm', 'storm'],
    ['tempest', 'storm'],
    ['lightning', 'storm'],
    ['thunder', 'storm'],
    ['void', 'void'],
    ['eclipse', 'void'],
    ['nightlord', 'void'],
    ['night', 'void'],
    ['  ECLIPSE  ', 'void'],
    ['', null],
    ['   ', null],
    ['fire_invalid', null],
    [null, null],
    [undefined, null],
  ];
  for (const [raw, expected] of arsenalFilterAliases) {
    assert.equal(
      normalizeArsenalElementFilter(raw),
      expected,
      `normalizeArsenalElementFilter(${JSON.stringify(raw)})`,
    );
  }

  // 1c. Claimed filtering (all, claimed, unclaimed) + empty filter states & progression sources
  const emptyClaimed = bossTrophiesModel({ flags: new Set(), filter: 'claimed' });
  assert.equal(emptyClaimed.filter, 'claimed');
  assert.equal(emptyClaimed.all.length, 4);
  assert.equal(emptyClaimed.entries.length, 0, 'claimed filter returns 0 entries at 0/4 claimed');
  assert.equal(emptyClaimed.claimedCount, 0);

  const allUnclaimed = bossTrophiesModel({ flags: new Set(), filter: 'unclaimed' });
  assert.equal(allUnclaimed.entries.length, 4, 'unclaimed filter returns all 4 at 0/4 claimed');

  // Partial 2/4 via boss flags
  const midClaimed = bossTrophiesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    filter: 'claimed',
    selectedTrophyId: 'glacial_sovereign_plinth',
  });
  assert.equal(midClaimed.claimedCount, 2);
  assert.equal(midClaimed.shortTally, '2/4');
  assert.deepEqual(
    midClaimed.entries.map((tr) => tr.id),
    ['solar_seraph_plinth', 'glacial_sovereign_plinth'],
  );
  assert.equal(midClaimed.entries[1].selected, true);
  assert.equal(midClaimed.entries[1].actionLabel, tx('ui.books:ar_tr_sel') || 'Focused');
  assert.equal(midClaimed.entries[1].statusLabel, tx('ui.books:ar_tr_claimed') || 'Claimed');

  const midUnclaimed = bossTrophiesModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    filter: 'unclaimed',
  });
  assert.deepEqual(
    midUnclaimed.entries.map((tr) => tr.id),
    ['tempest_dragon_plinth', 'nightlord_eclipse_plinth'],
  );

  // Explicit claimedIds alias resolution
  const aliasClaimed = bossTrophiesModel({
    claimedIds: ['seraph', 'kalanasa'],
  });
  assert.equal(aliasClaimed.claimedCount, 2);
  assert.deepEqual(
    aliasClaimed.all.map((tr) => tr.claimed),
    [true, false, false, true],
  );

  // Full 4/4 via trophy:all -> unclaimed filter empty
  const fullTrophies = bossTrophiesModel({
    flags: new Set(['trophy:all']),
    selectedTrophyId: 'nightlord_eclipse_plinth',
  });
  assert.equal(fullTrophies.claimedCount, 4);
  assert.equal(fullTrophies.shortTally, '4/4');
  assert.equal(fullTrophies.tallyText, tx('ui.books:ar_tr_tally', { n: 4 }) || '4/4 claimed');
  assert.ok(fullTrophies.all.every((tr) => tr.claimed));
  assert.equal(fullTrophies.all[3].selected, true);
  assertAllDisplayStringsSafe(fullTrophies, 'bossTrophiesModel(full)');

  const fullUnclaimedEmpty = bossTrophiesModel({
    flags: new Set(['trophy:all']),
    filter: 'unclaimed',
  });
  assert.equal(fullUnclaimedEmpty.entries.length, 0, 'unclaimed filter returns 0 entries at 4/4 claimed');

  // 1d. Elemental filtering (all, solar, frost, storm, void) + mastery progression
  const expectedByElement: Readonly<Record<ArsenalElementFilter, readonly ArsenalFormId[]>> = {
    all: ARSENAL_FORM_IDS,
    solar: ['solar_phalanx_blades'],
    frost: ['glacial_crystal_swords'],
    storm: ['tempest_arc_drones'],
    void: ['nightlord_eclipse_daggers'],
  };
  for (const el of ARSENAL_ELEMENT_FILTERS) {
    const am = spiritArsenalModel({
      flags: new Set(['arsenal:all']),
      elementFilter: el,
    });
    assert.equal(am.elementFilter, el);
    assert.equal(am.all.length, 4);
    assert.equal(am.masteredCount, 4);
    assert.deepEqual(
      am.entries.map((e) => e.id),
      [...expectedByElement[el]],
      `elementFilter="${el}" returns exact matching formation(s)`,
    );
    assertAllDisplayStringsSafe(am, `spiritArsenalModel(filter:${el})`);
  }

  // Partial arsenal mastery via boss flags and masteredIds aliases
  const midArsenal = spiritArsenalModel({
    flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
    pinnedFormId: 'glacial_crystal_swords',
  });
  assert.equal(midArsenal.masteredCount, 2);
  assert.equal(midArsenal.tallyText, tx('ui.books:ar_fm_tally', { n: 2 }) || '2/4 mastered');
  assert.deepEqual(
    midArsenal.all.map((e) => e.mastered),
    [true, true, false, false],
  );
  assert.equal(midArsenal.all[1].pinned, true);
  assert.equal(midArsenal.all[1].pinLabel, tx('ui.books:ar_fm_pinned') || 'Pinned');

  const aliasArsenal = spiritArsenalModel({
    masteredIds: ['drones', 'daggers'],
  });
  assert.equal(aliasArsenal.masteredCount, 2);
  assert.deepEqual(
    aliasArsenal.all.map((e) => e.mastered),
    [false, false, true, true],
  );

  // 1e. Custom callbacks do not mutate module store
  const tfLog: TrophyFilter[] = [];
  const trLog: BossTrophyId[] = [];
  const efLog: ArsenalElementFilter[] = [];
  const fmLog: ArsenalFormId[] = [];
  const revBeforeCustom = getTrophiesArsenalRev();

  const customTr = bossTrophiesModel({
    filter: 'claimed',
    selectedTrophyId: 'tempest_dragon_plinth',
    onFilter: (f) => tfLog.push(f),
    onSelectTrophy: (id) => trLog.push(id),
  });
  customTr.onFilter('unclaimed');
  customTr.onSelectTrophy('nightlord_eclipse_plinth');

  const customFm = spiritArsenalModel({
    elementFilter: 'storm',
    pinnedFormId: 'tempest_arc_drones',
    onElementFilter: (el) => efLog.push(el),
    onPinForm: (id) => fmLog.push(id),
  });
  customFm.onElementFilter('void');
  customFm.onPinForm('nightlord_eclipse_daggers');

  assert.deepEqual(tfLog, ['unclaimed']);
  assert.deepEqual(trLog, ['nightlord_eclipse_plinth']);
  assert.deepEqual(efLog, ['void']);
  assert.deepEqual(fmLog, ['nightlord_eclipse_daggers']);
  assert.equal(getTrophiesArsenalRev(), revBeforeCustom, 'custom callbacks do not mutate module store');

  // 1f. Store transitions: setTrophyFilter, selectBossTrophy toggle on/off, setArsenalElementFilter,
  //     pinArsenalForm toggle on/off, getTrophiesArsenalRev bumps, resetTrophiesArsenalState
  resetTrophiesArsenalState();
  let rev = getTrophiesArsenalRev();
  assert.deepEqual(getTrophiesArsenalState(), {
    trophyFilter: 'all',
    selectedTrophyId: null,
    arsenalFilter: 'all',
    pinnedFormId: null,
  });

  setTrophyFilter('all');
  assert.equal(getTrophiesArsenalRev(), rev, 'setting identical trophyFilter is a no-op');
  setTrophyFilter('claimed');
  assert.equal(getTrophiesArsenalRev(), ++rev, 'setTrophyFilter bumps rev');
  assert.equal(getTrophiesArsenalState().trophyFilter, 'claimed');

  selectBossTrophy('solar_seraph_plinth');
  assert.equal(getTrophiesArsenalRev(), ++rev, 'selectBossTrophy selects and bumps rev');
  assert.equal(getTrophiesArsenalState().selectedTrophyId, 'solar_seraph_plinth');

  // Toggle off when selecting the already-selected trophy
  selectBossTrophy('solar_seraph_plinth');
  assert.equal(getTrophiesArsenalRev(), ++rev, 'selectBossTrophy toggles off when re-selected');
  assert.equal(getTrophiesArsenalState().selectedTrophyId, null);

  selectBossTrophy(null);
  assert.equal(getTrophiesArsenalRev(), rev, 'selectBossTrophy(null) when already null is idempotent');

  selectBossTrophy('tempest_dragon_plinth');
  assert.equal(getTrophiesArsenalRev(), ++rev);
  selectBossTrophy(null);
  assert.equal(getTrophiesArsenalRev(), ++rev, 'selectBossTrophy(null) clears active selection');
  assert.equal(getTrophiesArsenalState().selectedTrophyId, null);

  setArsenalElementFilter('all');
  assert.equal(getTrophiesArsenalRev(), rev, 'setting identical arsenalFilter is a no-op');
  setArsenalElementFilter('frost');
  assert.equal(getTrophiesArsenalRev(), ++rev, 'setArsenalElementFilter bumps rev');
  assert.equal(getTrophiesArsenalState().arsenalFilter, 'frost');

  pinArsenalForm('nightlord_eclipse_daggers');
  assert.equal(getTrophiesArsenalRev(), ++rev, 'pinArsenalForm pins and bumps rev');
  assert.equal(getTrophiesArsenalState().pinnedFormId, 'nightlord_eclipse_daggers');

  // Toggle off when pinning the already-pinned formation
  pinArsenalForm('nightlord_eclipse_daggers');
  assert.equal(getTrophiesArsenalRev(), ++rev, 'pinArsenalForm toggles off when re-pinned');
  assert.equal(getTrophiesArsenalState().pinnedFormId, null);

  pinArsenalForm(null);
  assert.equal(getTrophiesArsenalRev(), rev, 'pinArsenalForm(null) when already null is idempotent');

  pinArsenalForm('solar_phalanx_blades');
  assert.equal(getTrophiesArsenalRev(), ++rev);

  // Store-backed default callbacks mutate store
  const storeTr = bossTrophiesModel();
  assert.equal(storeTr.filter, 'claimed');
  storeTr.onFilter('unclaimed');
  assert.equal(getTrophiesArsenalRev(), ++rev);
  storeTr.onSelectTrophy('nightlord_eclipse_plinth');
  assert.equal(getTrophiesArsenalRev(), ++rev);
  assert.equal(getTrophiesArsenalState().selectedTrophyId, 'nightlord_eclipse_plinth');

  const storeFm = spiritArsenalModel();
  assert.equal(storeFm.elementFilter, 'frost');
  assert.equal(storeFm.pinnedFormId, 'solar_phalanx_blades');
  storeFm.onElementFilter('void');
  assert.equal(getTrophiesArsenalRev(), ++rev);
  storeFm.onPinForm('tempest_arc_drones');
  assert.equal(getTrophiesArsenalRev(), ++rev);
  assert.equal(getTrophiesArsenalState().pinnedFormId, 'tempest_arc_drones');

  resetTrophiesArsenalState();
  assert.equal(getTrophiesArsenalRev(), ++rev, 'resetTrophiesArsenalState bumps rev when dirty');
  assert.deepEqual(getTrophiesArsenalState(), {
    trophyFilter: 'all',
    selectedTrophyId: null,
    arsenalFilter: 'all',
    pinnedFormId: null,
  });
  resetTrophiesArsenalState();
  assert.equal(getTrophiesArsenalRev(), rev, 'second resetTrophiesArsenalState is idempotent');
});

// ============================================================================
// Shared Journal Atlas <-> Armory Interactive Harness for Tests 2 & 3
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

const ARMORY_WORDS: ArmoryWords = {
  atlasTab: tx('ui.books:atl_tab') || 'Atlas',
  sanctumTab: tx('ui.books:at_tab_camps') || 'CAMPS',
  atelierTab: tx('ui.books:at_tab') || 'WORKS',
  armoryTab: tx('ui.books:ar_tab') || 'ARMORY',
  leftTitle: tx('ui.books:ar_left_title') || 'Trophy Plinths',
  rightTitle: tx('ui.books:ar_right_title') || 'Phalanx Arsenal',
  trophyFilters: {
    all: tx('ui.books:ar_tf_all') || 'ALL',
    claimed: tx('ui.books:ar_tf_claimed') || 'CLAIMED',
    unclaimed: tx('ui.books:ar_tf_unclaimed') || 'OPEN',
  },
  arsenalFilters: {
    all: tx('ui.books:ar_ef_all') || 'ALL',
    solar: tx('ui.books:ar_ef_solar') || 'SOLAR',
    frost: tx('ui.books:ar_ef_frost') || 'FROST',
    storm: tx('ui.books:ar_ef_storm') || 'STORM',
    void: tx('ui.books:ar_ef_void') || 'VOID',
  },
  emptyTrophy: tx('ui.books:ar_tr_empty') || 'No trophies in this filter',
  emptyForm: tx('ui.books:ar_fm_empty') || 'No arrays in this element',
};

function createInteractiveArmoryJournal(opts: {
  standingMode: StandingMode;
  flags: ReadonlySet<string>;
  dim?: number;
  claimedIds?: readonly string[];
  masteredIds?: readonly string[];
  trophyFilter?: TrophyFilterKey;
  selectedTrophyId?: BossTrophyKey | null;
  arsenalFilter?: ArsenalFilterKey;
  pinnedFormId?: ArsenalFormKey | null;
  toggleSelection?: boolean;
}) {
  const state = {
    standingMode: opts.standingMode,
    atlasGroup: 'all' as AtlasRealmGroup,
    atlasRow: 0,
    atlasScroll: 0,
    trophyFilter: (opts.trophyFilter ?? 'all') as TrophyFilterKey,
    selectedTrophyId:
      opts.selectedTrophyId !== undefined
        ? opts.selectedTrophyId
        : (null as BossTrophyKey | null),
    arsenalFilter: (opts.arsenalFilter ?? 'all') as ArsenalFilterKey,
    pinnedFormId:
      opts.pinnedFormId !== undefined
        ? opts.pinnedFormId
        : (null as ArsenalFormKey | null),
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

    const tm = bossTrophiesModel({
      flags: opts.flags,
      dim: opts.dim ?? 0,
      claimedIds: opts.claimedIds,
      filter: state.trophyFilter,
      selectedTrophyId: state.selectedTrophyId,
      onFilter: (f) => {
        state.trophyFilter = f;
      },
      onSelectTrophy: (id) => {
        state.selectedTrophyId =
          opts.toggleSelection && state.selectedTrophyId === id ? null : id;
      },
    });

    const am = spiritArsenalModel({
      flags: opts.flags,
      masteredIds: opts.masteredIds,
      elementFilter: state.arsenalFilter,
      pinnedFormId: state.pinnedFormId,
      onElementFilter: (el) => {
        state.arsenalFilter = el;
      },
      onPinForm: (id) => {
        state.pinnedFormId =
          opts.toggleSelection && state.pinnedFormId === id ? null : id;
      },
    });

    const armory: ArmorySpreadView = {
      trophyFilter: tm.filter,
      trophies: tm.entries.map((tr) => ({
        id: tr.id,
        name: tr.name,
        emblemTitle: tr.emblemTitle,
        auraBoon: tr.auraBoon,
        claimed: tr.claimed,
        statusLabel: tr.statusLabel,
        selected: tr.selected,
        actionLabel: tr.actionLabel,
        accent: tr.accent,
      })),
      trophyShortTally: tm.shortTally,
      trophyTally: tm.tallyText,
      selectedTrophyId: tm.selectedTrophyId,
      arsenalFilter: am.elementFilter,
      forms: am.entries.map((fm) => ({
        id: fm.id,
        element: fm.element,
        name: fm.name,
        weaponCount: fm.weaponCount,
        countLabel: fm.countLabel,
        cadenceSummary: fm.cadenceSummary,
        cooldownSec: fm.cooldownSec,
        cooldownText: fm.cooldownText,
        mastered: fm.mastered,
        pinned: fm.pinned,
        pinLabel: fm.pinLabel,
        accent: fm.accent,
      })),
      arsenalTally: am.tallyText,
      pinnedFormId: am.pinnedFormId,
      words: ARMORY_WORDS,
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onSanctumMode: () => {
        state.standingMode = 'sanctum';
      },
      onAtelierMode: () => {
        state.standingMode = 'atelier';
      },
      onTrophyFilter: (f) => tm.onFilter(f),
      onSelectTrophy: (id) => tm.onSelectTrophy(id),
      onArsenalFilter: (el) => am.onElementFilter(el),
      onPinForm: (id) => am.onPinForm(id),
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
      armory,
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
): { screen: Node; nodes: AbsNode[]; renderedTexts: AuditingSurfaceHandle['renderedTexts'] } {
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
  return { screen, nodes, renderedTexts: auditSurf.renderedTexts };
}

// ============================================================================
// 2. Armory 2-Page Spread Layout Audit Across 4 Viewports (Endgame + Filtered/Empty)
// ============================================================================

test('armory 2-page spread renders endgame (4/4 claimed, 4/4 mastered) and starter/endgame empty filter states with ZERO overlaps, ZERO bounds violations, ZERO tofu, and ZERO ellipsis across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(typeof armoryPages, 'function');
  assert.equal(typeof armoryLeftPage, 'function');
  assert.equal(typeof armoryRightPage, 'function');
  assert.equal(typeof armoryFocusId, 'function');
  assert.equal(typeof armoryRightFocusId, 'function');

  // Measure-based sanity checks for every tab pill and filter chip inside SMALL face
  assert.ok(measure(ARMORY_WORDS.atlasTab, SMALL) <= 22, 'atlasTab fits 26px pill');
  assert.ok(measure(ARMORY_WORDS.sanctumTab, SMALL) <= 26, 'sanctumTab (CAMPS) fits 30px pill');
  assert.ok(measure(ARMORY_WORDS.atelierTab, SMALL) <= 26, 'atelierTab (WORKS) fits 30px pill');
  assert.ok(measure(ARMORY_WORDS.armoryTab, SMALL) <= 30, 'armoryTab (ARMORY) fits 34px pill');
  assert.ok(measure(ARMORY_WORDS.trophyFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ARMORY_WORDS.trophyFilters.claimed, SMALL) <= 32, 'CLAIMED fits 36px chip');
  assert.ok(measure(ARMORY_WORDS.trophyFilters.unclaimed, SMALL) <= 22, 'OPEN fits 26px chip');
  assert.ok(measure(ARMORY_WORDS.arsenalFilters.all, SMALL) <= 16, 'ALL fits 20px chip');
  assert.ok(measure(ARMORY_WORDS.arsenalFilters.solar, SMALL) <= 22, 'SOLAR fits 26px chip');
  assert.ok(measure(ARMORY_WORDS.arsenalFilters.frost, SMALL) <= 22, 'FROST fits 26px chip');
  assert.ok(measure(ARMORY_WORDS.arsenalFilters.storm, SMALL) <= 23, 'STORM fits 27px chip');
  assert.ok(measure(ARMORY_WORDS.arsenalFilters.void, SMALL) <= 19, 'VOID fits 23px chip');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 2a. Endgame: 4/4 claimed + 4/4 mastered + focused trophy & pinned formation
    const endgameHarness = createInteractiveArmoryJournal({
      standingMode: 'armory',
      flags: new Set([
        'trophy:all',
        'arsenal:all',
        'dim:3',
        'boss_luminarch',
        'boss_glacies',
        'boss_tempest',
        'boss_kalanasa',
      ]),
      dim: 3,
      trophyFilter: 'all',
      selectedTrophyId: 'nightlord_eclipse_plinth',
      arsenalFilter: 'all',
      pinnedFormId: 'nightlord_eclipse_daggers',
    });

    const endgameView = endgameHarness.buildView();
    assert.equal(endgameView.armory!.trophyShortTally, '4/4');
    assert.equal(endgameView.armory!.trophyTally, tx('ui.books:ar_tr_tally', { n: 4 }) || '4/4 claimed');
    assert.equal(endgameView.armory!.arsenalTally, tx('ui.books:ar_fm_tally', { n: 4 }) || '4/4 mastered');
    assert.equal(endgameView.armory!.trophies.filter((tr) => tr.claimed).length, 4);
    assert.equal(endgameView.armory!.forms.filter((fm) => fm.mastered).length, 4);
    assert.equal(armoryFocusId(endgameView.armory!), 'ar.tr.nightlord_eclipse_plinth');
    assert.equal(armoryRightFocusId(endgameView.armory!), 'ar.fm.nightlord_eclipse_daggers');

    const endgameAudit = auditBookSpread(
      endgameView,
      ui,
      w,
      h,
      `armory-endgame/${w}x${h}`,
      violations,
    );

    const expectedEndgameIds = [
      'ar.tab.atlas',
      'ar.tab.sanctum',
      'ar.tab.atelier',
      'ar.tab.armory',
      'ar.tf.all',
      'ar.tf.claimed',
      'ar.tf.unclaimed',
      'ar.left.tally',
      'ar.right.tally',
      'ar.ef.all',
      'ar.ef.solar',
      'ar.ef.frost',
      'ar.ef.storm',
      'ar.ef.void',
      'ar.tr.solar_seraph_plinth',
      'ar.tr.glacial_sovereign_plinth',
      'ar.tr.tempest_dragon_plinth',
      'ar.tr.nightlord_eclipse_plinth',
      'ar.fm.solar_phalanx_blades',
      'ar.fm.glacial_crystal_swords',
      'ar.fm.tempest_arc_drones',
      'ar.fm.nightlord_eclipse_daggers',
    ];
    for (const reqId of expectedEndgameIds) {
      assert.ok(
        endgameAudit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: endgame Armory mounts ${reqId}`,
      );
    }
    assert.ok(
      endgameAudit.renderedTexts.some((t) => t.nodeId === 'ar.tab.armory' && t.text === 'ARMORY'),
      `${w}x${h}: ar.tab.armory renders "ARMORY" without truncation`,
    );

    // 2b. Starter Empty Filter: claimed when 0/4 + solar elemental filter
    const starterEmptyHarness = createInteractiveArmoryJournal({
      standingMode: 'armory',
      flags: new Set(),
      dim: 0,
      trophyFilter: 'claimed',
      selectedTrophyId: null,
      arsenalFilter: 'solar',
      pinnedFormId: 'solar_phalanx_blades',
    });

    const starterEmptyView = starterEmptyHarness.buildView();
    assert.equal(starterEmptyView.armory!.trophyShortTally, '0/4');
    assert.equal(starterEmptyView.armory!.trophies.length, 0);
    assert.deepEqual(
      starterEmptyView.armory!.forms.map((f) => f.id),
      ['solar_phalanx_blades'],
    );
    assert.equal(armoryFocusId(starterEmptyView.armory!), 'ar.tf.claimed');
    assert.equal(armoryRightFocusId(starterEmptyView.armory!), 'ar.fm.solar_phalanx_blades');

    const starterAudit = auditBookSpread(
      starterEmptyView,
      ui,
      w,
      h,
      `armory-starter-empty/${w}x${h}`,
      violations,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ar.tr.empty'),
      `${w}x${h}: claimed filter at 0/4 mounts ar.tr.empty`,
    );
    assert.ok(
      starterAudit.nodes.some((n) => n.id === 'ar.fm.solar_phalanx_blades'),
      `${w}x${h}: solar filter mounts ar.fm.solar_phalanx_blades`,
    );

    // 2c. Endgame Empty Filter: unclaimed when 4/4 + void elemental filter
    const endgameEmptyHarness = createInteractiveArmoryJournal({
      standingMode: 'armory',
      flags: new Set(['trophy:all', 'arsenal:all']),
      dim: 3,
      trophyFilter: 'unclaimed',
      selectedTrophyId: null,
      arsenalFilter: 'void',
      pinnedFormId: 'nightlord_eclipse_daggers',
    });

    const endgameEmptyView = endgameEmptyHarness.buildView();
    assert.equal(endgameEmptyView.armory!.trophies.length, 0);
    assert.deepEqual(
      endgameEmptyView.armory!.forms.map((f) => f.id),
      ['nightlord_eclipse_daggers'],
    );
    const eeAudit = auditBookSpread(
      endgameEmptyView,
      ui,
      w,
      h,
      `armory-endgame-empty-void/${w}x${h}`,
      violations,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ar.tr.empty'),
      `${w}x${h}: unclaimed filter at 4/4 mounts ar.tr.empty`,
    );
    assert.ok(
      eeAudit.nodes.some((n) => n.id === 'ar.fm.nightlord_eclipse_daggers'),
      `${w}x${h}: void filter mounts ar.fm.nightlord_eclipse_daggers`,
    );
  }

  assert.deepEqual(
    violations,
    [],
    `Armory 2-page spread layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 3. Interactive Mouse/Keyboard Navigation & Journal Standing Integration
// ============================================================================

test('Journal Standing Atlas -> Armory (ARMORY) transition, mouse clicks, keyboard navigation (1..4, ArrowLeft/Right, ArrowUp/Down, Enter), and tab round-trips work cleanly across all 4 viewports', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof atlasPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveArmoryJournal({
      standingMode: 'atlas',
      flags: new Set(['boss_luminarch', 'domain_frost_cleared']),
      dim: 1,
      trophyFilter: 'all',
      selectedTrophyId: null,
      arsenalFilter: 'all',
      pinnedFormId: null,
      toggleSelection: true,
    });

    // 3a. Opening Journal in standingMode: 'atlas' mounts jr.atlas.armory (ARMORY) cleanly
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas-armory/${w}x${h}`, violations);
    for (const pillId of [
      'jr.atlas.standing',
      'jr.atlas.town',
      'jr.atlas.atlas',
      'jr.atlas.armory',
    ]) {
      assert.ok(
        atlasAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Atlas header mounts ${pillId}`,
      );
    }
    assert.ok(
      atlasAudit.renderedTexts.some((t) => t.nodeId === 'jr.atlas.armory' && t.text === 'ARMORY'),
      `${w}x${h}: jr.atlas.armory renders "ARMORY" with zero truncation`,
    );

    // Activate jr.atlas.armory -> switches to standingMode: 'armory'
    activateNode(atlasAudit.nodes.find((n) => n.id === 'jr.atlas.armory')!.node);
    assert.equal(
      harness.state.standingMode,
      'armory',
      `${w}x${h}: activating jr.atlas.armory enters armory mode`,
    );

    // 3b. Click every trophy filter chip (ar.tf.claimed / unclaimed / all)
    for (const tf of ['claimed', 'unclaimed', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `ar-pre-tf-${tf}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `ar.tf.${tf}`);
      assert.ok(chip, `${w}x${h}: trophy filter chip ar.tf.${tf} present`);
      activateNode(chip.node);
      assert.equal(harness.state.trophyFilter, tf);
      const nextView = harness.buildView();
      assert.equal(nextView.armory!.trophyFilter, tf);
      if (tf === 'claimed') assert.equal(nextView.armory!.trophies.length, 2);
      if (tf === 'unclaimed') assert.equal(nextView.armory!.trophies.length, 2);
      if (tf === 'all') assert.equal(nextView.armory!.trophies.length, 4);
      auditBookSpread(nextView, ui, w, h, `ar-tf-${tf}/${w}x${h}`, violations);
    }

    // 3c. Click every elemental arsenal filter chip (ar.ef.solar / frost / storm / void / all)
    for (const ef of ['solar', 'frost', 'storm', 'void', 'all'] as const) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `ar-pre-ef-${ef}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `ar.ef.${ef}`);
      assert.ok(chip, `${w}x${h}: arsenal filter chip ar.ef.${ef} present`);
      activateNode(chip.node);
      assert.equal(harness.state.arsenalFilter, ef);
      const nextView = harness.buildView();
      assert.equal(nextView.armory!.arsenalFilter, ef);
      assert.equal(nextView.armory!.forms.length, ef === 'all' ? 4 : 1);
      auditBookSpread(nextView, ui, w, h, `ar-ef-${ef}/${w}x${h}`, violations);
    }

    // 3d. Click every boss trophy card (select & toggle off)
    for (const trId of BOSS_TROPHY_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `ar-pre-tr-${trId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `ar.tr.${trId}`);
      assert.ok(card, `${w}x${h}: trophy card ar.tr.${trId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedTrophyId, trId);
      auditBookSpread(harness.buildView(), ui, w, h, `ar-tr-${trId}/${w}x${h}`, violations);
    }
    // Re-click currently focused trophy to verify toggle-off
    const curTrCard = auditBookSpread(harness.buildView(), ui, w, h, `ar-tr-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `ar.tr.${harness.state.selectedTrophyId}`)!;
    activateNode(curTrCard.node);
    assert.equal(harness.state.selectedTrophyId, null, `${w}x${h}: re-clicking trophy toggles focus off`);

    // 3e. Click every arsenal formation card (pin & toggle unpin)
    for (const fmId of ARSENAL_FORM_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `ar-pre-fm-${fmId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `ar.fm.${fmId}`);
      assert.ok(card, `${w}x${h}: formation card ar.fm.${fmId} present`);
      activateNode(card.node);
      assert.equal(harness.state.pinnedFormId, fmId);
      auditBookSpread(harness.buildView(), ui, w, h, `ar-fm-${fmId}/${w}x${h}`, violations);
    }
    const curFmCard = auditBookSpread(harness.buildView(), ui, w, h, `ar-fm-toggle/${w}x${h}`, violations)
      .nodes.find((n) => n.id === `ar.fm.${harness.state.pinnedFormId}`)!;
    activateNode(curFmCard.node);
    assert.equal(harness.state.pinnedFormId, null, `${w}x${h}: re-clicking formation toggles pin off`);

    // 3f. Keyboard navigation: '1'..'4' select trophies 0..3 and focus ar.tr.*
    harness.state.selectedTrophyId = null;
    for (let i = 0; i < BOSS_TROPHY_KEYS.length; i++) {
      const expectedTr = BOSS_TROPHY_KEYS[i];
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-${i + 1}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(i + 1)));
      assert.equal(harness.state.selectedTrophyId, expectedTr);
      assert.equal(ui.focused(), `ar.tr.${expectedTr}`);
    }

    // Left-page focus (ar.tr.* / ar.tf.*): ArrowRight / ArrowLeft cycle trophy filter chips
    ui.focusOn('ar.tf.all');
    harness.state.trophyFilter = 'all';
    const kTfRight1 = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-tfr1/${w}x${h}`, violations);
    kTfRight1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.trophyFilter, 'claimed');
    assert.equal(ui.focused(), 'ar.tf.claimed');

    const kTfRight2 = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-tfr2/${w}x${h}`, violations);
    kTfRight2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.trophyFilter, 'unclaimed');
    assert.equal(ui.focused(), 'ar.tf.unclaimed');

    const kTfLeft = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-tfl1/${w}x${h}`, violations);
    kTfLeft.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.trophyFilter, 'claimed');
    assert.equal(ui.focused(), 'ar.tf.claimed');

    // Enter on focused ar.tf.all restores 'all'
    ui.focusOn('ar.tf.all');
    const kEnterTf = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-enter-tf/${w}x${h}`, violations);
    kEnterTf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.trophyFilter, 'all');

    // Left-page ArrowDown / ArrowUp step through trophies & Enter toggles selection
    harness.state.selectedTrophyId = 'solar_seraph_plinth';
    ui.focusOn('ar.tr.solar_seraph_plinth');
    const kTrDn = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-trdn/${w}x${h}`, violations);
    kTrDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedTrophyId, 'glacial_sovereign_plinth');
    assert.equal(ui.focused(), 'ar.tr.glacial_sovereign_plinth');

    const kTrUp = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-trup/${w}x${h}`, violations);
    kTrUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedTrophyId, 'solar_seraph_plinth');
    assert.equal(ui.focused(), 'ar.tr.solar_seraph_plinth');

    // Enter on focused ar.tr.tempest_dragon_plinth selects it
    ui.focusOn('ar.tr.tempest_dragon_plinth');
    const kEnterTr = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-enter-tr/${w}x${h}`, violations);
    kEnterTr.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.selectedTrophyId, 'tempest_dragon_plinth');

    // Right-page focus (ar.ef.* / ar.fm.*): ArrowRight / ArrowLeft cycle elemental arsenal filters
    ui.focusOn('ar.ef.all');
    harness.state.arsenalFilter = 'all';
    const kEfR1 = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-efr1/${w}x${h}`, violations);
    kEfR1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.arsenalFilter, 'solar');
    assert.equal(ui.focused(), 'ar.ef.solar');

    const kEfR2 = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-efr2/${w}x${h}`, violations);
    kEfR2.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.arsenalFilter, 'frost');
    assert.equal(ui.focused(), 'ar.ef.frost');

    const kEfL1 = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-efl1/${w}x${h}`, violations);
    kEfL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.arsenalFilter, 'solar');

    // Enter on focused ar.ef.all restores 'all'
    ui.focusOn('ar.ef.all');
    const kEnterEf = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-enter-ef/${w}x${h}`, violations);
    kEnterEf.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.arsenalFilter, 'all');

    // Right-page ArrowDown / ArrowUp step through formations & Enter pins/unpins focused formation
    harness.state.pinnedFormId = 'solar_phalanx_blades';
    ui.focusOn('ar.fm.solar_phalanx_blades');
    const kFmDn = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-fmdn/${w}x${h}`, violations);
    kFmDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.pinnedFormId, 'glacial_crystal_swords');
    assert.equal(ui.focused(), 'ar.fm.glacial_crystal_swords');

    const kFmUp = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-fmup/${w}x${h}`, violations);
    kFmUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.pinnedFormId, 'solar_phalanx_blades');

    ui.focusOn('ar.fm.nightlord_eclipse_daggers');
    const kEnterFm = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-enter-fm/${w}x${h}`, violations);
    kEnterFm.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.pinnedFormId, 'nightlord_eclipse_daggers');

    // Enter again on already-pinned formation toggles unpin
    const kEnterFmOff = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-enter-fm-off/${w}x${h}`, violations);
    kEnterFmOff.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.pinnedFormId, null);

    // 3g. Tab jumps via keyboard Enter AND pointer click: sanctum, atelier, atlas -> round-trip to armory
    ui.focusOn('ar.tab.sanctum');
    const kTabSanctum = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-tab-sn/${w}x${h}`, violations);
    kTabSanctum.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'sanctum');

    harness.state.standingMode = 'armory';
    ui.focusOn('ar.tab.atelier');
    const kTabAtelier = auditBookSpread(harness.buildView(), ui, w, h, `ar-k-tab-at/${w}x${h}`, violations);
    kTabAtelier.screen.on?.key?.(keyEv('Enter'));
    assert.equal(harness.state.standingMode, 'atelier');

    harness.state.standingMode = 'armory';
    const arRound = auditBookSpread(harness.buildView(), ui, w, h, `ar-round/${w}x${h}`, violations);
    activateNode(arRound.nodes.find((n) => n.id === 'ar.tab.sanctum')!.node);
    assert.equal(harness.state.standingMode, 'sanctum');
    activateNode(arRound.nodes.find((n) => n.id === 'ar.tab.atelier')!.node);
    assert.equal(harness.state.standingMode, 'atelier');
    activateNode(arRound.nodes.find((n) => n.id === 'ar.tab.atlas')!.node);
    assert.equal(harness.state.standingMode, 'atlas');

    const atlasBack = auditBookSpread(harness.buildView(), ui, w, h, `atlas-back/${w}x${h}`, violations);
    activateNode(atlasBack.nodes.find((n) => n.id === 'jr.atlas.armory')!.node);
    assert.equal(harness.state.standingMode, 'armory', `${w}x${h}: jr.atlas.armory round-trips back to armory`);
  }

  assert.deepEqual(
    violations,
    [],
    `Interactive Atlas <-> Armory navigation/layout violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Pixel-Font Safety & Complete ui.books:ar_* Catalog Coverage
// ============================================================================

test('all ui.books:ar_* localization tokens exist, resolve cleanly without fallback markers, and pass strict pixel-font safety in both TEXT and SMALL faces', () => {
  const expectedArKeys = [
    'ui.books:ar_tab',
    'ui.books:ar_left_title',
    'ui.books:ar_right_title',
    'ui.books:ar_tf_all',
    'ui.books:ar_tf_claimed',
    'ui.books:ar_tf_unclaimed',
    'ui.books:ar_tr_short',
    'ui.books:ar_tr_tally',
    'ui.books:ar_tr_claimed',
    'ui.books:ar_tr_open',
    'ui.books:ar_tr_sel',
    'ui.books:ar_tr_pick',
    'ui.books:ar_tr_empty',
    'ui.books:ar_tr_n.solar_seraph_plinth',
    'ui.books:ar_tr_n.glacial_sovereign_plinth',
    'ui.books:ar_tr_n.tempest_dragon_plinth',
    'ui.books:ar_tr_n.nightlord_eclipse_plinth',
    'ui.books:ar_tr_e.solar_seraph_plinth',
    'ui.books:ar_tr_e.glacial_sovereign_plinth',
    'ui.books:ar_tr_e.tempest_dragon_plinth',
    'ui.books:ar_tr_e.nightlord_eclipse_plinth',
    'ui.books:ar_tr_b.solar_seraph_plinth',
    'ui.books:ar_tr_b.glacial_sovereign_plinth',
    'ui.books:ar_tr_b.tempest_dragon_plinth',
    'ui.books:ar_tr_b.nightlord_eclipse_plinth',
    'ui.books:ar_ef_all',
    'ui.books:ar_ef_solar',
    'ui.books:ar_ef_frost',
    'ui.books:ar_ef_storm',
    'ui.books:ar_ef_void',
    'ui.books:ar_fm_tally',
    'ui.books:ar_fm_cd',
    'ui.books:ar_fm_pin',
    'ui.books:ar_fm_pinned',
    'ui.books:ar_fm_empty',
    'ui.books:ar_fm_n.solar_phalanx_blades',
    'ui.books:ar_fm_n.glacial_crystal_swords',
    'ui.books:ar_fm_n.tempest_arc_drones',
    'ui.books:ar_fm_n.nightlord_eclipse_daggers',
    'ui.books:ar_fm_q.solar_phalanx_blades',
    'ui.books:ar_fm_q.glacial_crystal_swords',
    'ui.books:ar_fm_q.tempest_arc_drones',
    'ui.books:ar_fm_q.nightlord_eclipse_daggers',
    'ui.books:ar_fm_c.solar_phalanx_blades',
    'ui.books:ar_fm_c.glacial_crystal_swords',
    'ui.books:ar_fm_c.tempest_arc_drones',
    'ui.books:ar_fm_c.nightlord_eclipse_daggers',
  ] as const;

  // Verify every ui.books:ar_* key present in the catalog is covered and audited
  const catalogArKeys = textIds().filter((id) => id.startsWith('ui.books:ar_'));
  assert.ok(catalogArKeys.length >= expectedArKeys.length, 'catalog includes all ui.books:ar_* keys');

  const allAuditKeys = Array.from(new Set([...expectedArKeys, ...catalogArKeys]));
  const sampleSlots = { n: 4, s: 15 };

  for (const key of allAuditKeys) {
    assert.equal(hasText(key), true, `hasText(${JSON.stringify(key)}) must be true`);
    const resolved = tx(key, sampleSlots);
    assert.ok(resolved.length > 0, `tx(${JSON.stringify(key)}) resolves non-empty`);
    assert.ok(
      !resolved.includes('{'),
      `tx(${JSON.stringify(key)}) has no unresolved slot in ${JSON.stringify(resolved)}`,
    );
    assertArmoryPixelFontSafe(resolved, key, TEXT);
    assertArmoryPixelFontSafe(resolved, key, SMALL);
  }
});
