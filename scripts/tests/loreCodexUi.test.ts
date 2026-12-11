// Milestone C15 QA Tests:
// 1. Lore Codex Model across Starter, Mid-Game, and Endgame Progression:
//    all 4 categories (sites: 12, eight: 8, realms: 6, total: 26), LORE_CATEGORIES exact order,
//    locked vs unlocked progression transitions (flags, cxFlag, rpg.landmarks, dim), spoiler-free
//    veiled hints when locked, authentic prose when discovered, and strict pixel-font safety
//    (ONLY ASCII + Ā ā ī ū, zero ś, zero emoji, clean Kāla-Nāsa reference).
// 2. Adventure & Combat Ledger Scorecard & Mastery Ranks:
//    all 9 ledger rows (story_bosses, domain_bosses, town_housed, waystones, milestones, recipes,
//    trials, temper, lore), accurate counts across Starter (novice), Mid-Game (wayfarer/veteran),
//    and Endgame (ascendant with 8/8 story bosses, 5/5 domain bosses, 8/8 town housed, 5/5 trials,
//    +5 temper, 26/26 lore).
// 3. Interactive Journal Milestones <-> Lore Codex Spread Audit (320x240, 400x240, 427x240, 480x270):
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, ms.mode.lore -> crewMode: 'lore', all 4
//    categories (lr.cat.sites, lr.cat.eight, lr.cat.realms, lr.cat.ledger), scrolling (lr.down/lr.up),
//    selecting discovered & veiled rows (lr.row.0..5), zero overlaps, zero bounds violations, zero tofu.
// 4. Adventure & Combat Ledger Visual Layout Audit (320x240, 400x240, 427x240, 480x270):
//    journalScreen in crewMode: 'lore' + activeCategory: 'ledger' across Starter (Novice) and Endgame
//    (Ascendant) profiles across all 4 resolutions — all 9 scorecard rows, Mastery Crest, and summary
//    cards verified with zero overlaps, zero bounds violations, and zero tofu pixels.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { tx } from '../../src/core/text';
import { EIGHT_STEPS, SUBJECT, cxFlag } from '../../src/data/codex';
import { BOSSES } from '../../src/data/mobs';
import { NPCS } from '../../src/data/npcs';
import { RECIPES } from '../../src/data/recipes';
import { Inventory } from '../../src/sim/inventory';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  type CrewMode,
  type CrewPageView,
  type JournalView,
  type JournalWords,
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  type LoadoutSpreadView,
  type LoadoutSpreadWords,
} from '../../src/ui/kit/screens/books/loadout';
import {
  LORE_CATEGORY_KEYS,
  LORE_LIST_VISIBLE,
  type LoreCategoryKey,
  type LoreCodexView,
  type LoreCodexWords,
} from '../../src/ui/kit/screens/books/lore';
import {
  MILESTONE_LIST_VISIBLE,
  type MilestoneRowView,
  type MilestonesSpreadView,
  type MilestonesSpreadWords,
} from '../../src/ui/kit/screens/books/milestones';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  type AdventureLedgerModel,
  LORE_CATEGORIES,
  type LoreCategory,
  type LoreCodexInput,
  type LoreCodexModel,
  type LoreEntryModel,
  loreCodexModel,
} from '../../src/ui/models/loreCodex';
import {
  type MilestoneCategory,
  type MilestoneEntry,
  type MilestoneGroup,
  milestonesModel,
} from '../../src/ui/models/milestones';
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

const SITE_IDS = [
  'site:village',
  'site:ruin',
  'site:dungeon',
  'site:hearth',
  'site:crossing',
  'site:pan',
  'site:fire_ring',
  'site:burned_hearths',
  'site:quarry',
  'site:stump',
  'site:cache1',
  'site:cache2',
] as const;

const EXPECTED_REALM_IDS = [
  'place:0',
  'place:1',
  'place:2',
  'realm:turning',
  'realm:crucible',
  'realm:shattered_night',
] as const;

const EXPECTED_LEDGER_ROW_IDS = [
  'story_bosses',
  'domain_bosses',
  'town_housed',
  'waystones',
  'milestones',
  'recipes',
  'trials',
  'temper',
  'lore',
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

/**
 * Strict pixel-font safety check for model display strings:
 * ONLY ASCII (+ \n for multi-paragraph body prose) + Ā ā ī ū, zero ś / … / · / emoji, zero tofu.
 */
function assertModelPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in ${JSON.stringify(text)}`);
  assert.ok(
    /^[\n\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in ${JSON.stringify(text)}`,
  );
  for (const line of text.split('\n')) {
    const bad = tokens(line, face).filter((tk) => tk.g === face.tofu);
    assert.equal(
      bad.length,
      0,
      `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(line)}`,
    );
  }
}

const MACHINE_FIELDS = new Set([
  'id',
  'category',
  'activeCategory',
  'masteryRank',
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
// Shared Progression Profile Builders (Starter, Wayfarer, Mid-Game, Endgame)
// ============================================================================

function buildStarterProfile(): LoreCodexInput {
  return {
    flags: new Set<string>(),
    rpg: null,
    inv: new Inventory(),
    dim: 0,
    playerLevel: 1,
    activeCategory: 'sites',
  };
}

function buildWayfarerProfile(): LoreCodexInput {
  const inv = new Inventory();
  inv.slots[0] = { k: 'iron_sword', n: 1, t: 1 };

  const rpg = new RpgMirror();
  rpg.pylons = [[0, 24, 64, -12]];
  rpg.landmarks = [['village', 0, 40, -16], ['ruin', 0, 88, 20]];
  rpg.town = {
    rank: 2,
    score: 5,
    housed: 2,
    bosses: 2,
    acts: 1,
    aura: 2,
    freeCharges: 1,
    hub: [12, 64, -8],
    bounties: [],
  };

  const flags = new Set<string>([
    'bed:set',
    'craft:workbench',
    'craft:anvil',
    'npc:wayfinder',
    'npc:provisioner',
    'boss:1',
    'boss:2',
    cxFlag('b_colossus', 'sight'),
    cxFlag('b_colossus', 'kill'),
    cxFlag('b_maw', 'sight'),
    cxFlag('site:village', 'seen'),
    cxFlag('site:ruin', 'seen'),
    cxFlag('site:hearth', 'seen'),
    'trial:meadow',
  ]);

  return {
    flags,
    rpg,
    inv,
    dim: 0,
    playerLevel: 12,
    activeCategory: 'sites',
  };
}

function buildMidgameProfile(): LoreCodexInput {
  const inv = new Inventory();
  inv.slots[0] = { k: 'ashen_katana', n: 1, t: 3 };
  inv.acc[0] = { k: 'dune_wings', n: 1 };
  inv.acc[1] = { k: 'duelists_sigil', n: 1 };

  const rpg = new RpgMirror();
  rpg.pylons = [[0, 24, 64, -12], [1, 18, 42, -30]];
  rpg.landmarks = [
    ['village', 0, 40, -16],
    ['dungeon', 0, 120, -40],
    ['fire_ring', 0, -180, 64],
  ];
  rpg.town = {
    rank: 3,
    score: 14,
    housed: 5,
    bosses: 5,
    acts: 2,
    aura: 3,
    freeCharges: 2,
    hub: [12, 64, -8],
    bounties: [],
  };

  const flags = new Set<string>([
    'bed:set',
    'dim:1',
    'dungeon:clear',
    'craft:workbench',
    'craft:anvil',
    'craft:runeloom',
    'npc:wayfinder',
    'npc:provisioner',
    'npc:smith',
    'npc:apothecary',
    'npc:tinker',
    'notch:h.1',
    'notch:h.2',
    'town:rank.2',
    'town:rank.3',
    'boss:1',
    'boss:2',
    'boss:3',
    'boss:4',
    'domain:moonsword',
    'turning',
    cxFlag('site:village', 'seen'),
    cxFlag('site:village', 'read'),
    cxFlag('site:ruin', 'seen'),
    cxFlag('site:hearth', 'seen'),
    cxFlag('site:crossing', 'seen'),
    cxFlag('site:quarry', 'seen'),
    cxFlag('b_colossus', 'sight'),
    cxFlag('b_colossus', 'kill'),
    cxFlag('b_colossus', 'said'),
    cxFlag('b_maw', 'sight'),
    cxFlag('b_maw', 'kill'),
    cxFlag('b_warden', 'sight'),
    cxFlag('b_warden', 'kill'),
    cxFlag('b_sporemother', 'sight'),
    cxFlag('b_sporemother', 'kill'),
    cxFlag('b_regent', 'sight'),
    cxFlag('place:0', 'seen'),
    cxFlag('place:0', 'read'),
    cxFlag('place:1', 'seen'),
    'cx:elder_shade.kill',
    'cx:elder_lurker.kill',
    'trial:clear:meadow',
    'trial_grade:hollow:gold',
  ]);

  return {
    flags,
    rpg,
    inv,
    dim: 1,
    playerLevel: 26,
    activeCategory: 'sites',
  };
}

function buildEndgameProfile(): LoreCodexInput {
  const inv = new Inventory();
  inv.slots[0] = { k: 'solstice_lance', n: 1, t: 5 };
  inv.acc[0] = { k: 'solar_cairn_wings', n: 1 };
  inv.acc[1] = { k: 'blood_chalice', n: 1 };

  const rpg = new RpgMirror();
  rpg.pylons = [
    [0, 24, 64, -12],
    [0, -140, 66, 88],
    [1, 32, 42, -24],
    [2, 10, 152, 10],
  ];
  rpg.landmarks = [
    ['village', 0, 40, -16],
    ['ruin', 0, 88, 20],
    ['dungeon', 0, 120, -40],
    ['cache1', 1, 60, -70],
    ['cache2', 2, -45, 90],
  ];
  rpg.town = {
    rank: 5,
    score: 36,
    housed: 8,
    bosses: 13,
    acts: 4,
    aura: 5,
    freeCharges: 5,
    hub: [12, 64, -8],
    bounties: [],
  };

  const flags = new Set<string>([
    'bed:set',
    'dim:1',
    'dim:2',
    'turning',
    'seen:crucible',
    'seen:shattered_night',
    'dungeon:clear',
    'craft:workbench',
    'craft:anvil',
    'craft:runeloom',
    'craft:tinker_bench',
    'craft:town_pylon',
    'craft:leaf_glider',
    'temper:5',
    ...NPCS.map((n) => 'npc:' + n.key),
    'notch:h.1',
    'notch:h.2',
    'notch:h.3',
    'notch:h.4',
    'town:rank.2',
    'town:rank.3',
    'town:rank.4',
    'town:rank.5',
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
    'domain:glacies',
    'domain:solar',
    'domain:void',
    'cx:elder_shade.kill',
    'cx:elder_lurker.kill',
    'cx:elder_knight.kill',
    'trial_grade:meadow:mythic',
    'trial_grade:hollow:gold',
    'trial_grade:rift:gold',
    'trial_grade:mythic:mythic',
    'trial_grade:bossrush:S',
    'act:1',
    'act:2',
    'act:3',
    'act:4',
  ]);

  // Unlock every codex step across all 12 sites, all 8 bosses, and all 3 places
  for (const sid of SITE_IDS) {
    const sub = SUBJECT.get(sid);
    for (const st of sub?.steps ?? ['seen', 'read']) {
      flags.add(cxFlag(sid, st));
    }
  }
  for (const b of BOSSES) {
    for (const st of EIGHT_STEPS) {
      flags.add(cxFlag(b.key, st));
    }
  }
  for (const pid of ['place:0', 'place:1', 'place:2'] as const) {
    const sub = SUBJECT.get(pid);
    for (const st of sub?.steps ?? ['seen', 'read']) {
      flags.add(cxFlag(pid, st));
    }
  }

  return {
    flags,
    rpg,
    inv,
    dim: 2,
    playerLevel: 50,
    activeCategory: 'sites',
  };
}

// ============================================================================
// 1. Lore Codex Model across Starter, Mid-Game, and Endgame Progression
// ============================================================================

test('loreCodexModel covers all 26 entries across 4 categories, transitions cleanly from veiled to discovered, and enforces strict pixel-font safety', () => {
  assert.deepEqual([...LORE_CATEGORIES], ['sites', 'eight', 'realms', 'ledger']);
  assert.deepEqual([...LORE_CATEGORY_KEYS], [...LORE_CATEGORIES]);

  // 1a. Starter profile: 0/12 sites, 0/8 eight, 1/6 realms (place:0) -> 1/26 discovered
  const starterInput = buildStarterProfile();
  const starter: LoreCodexModel = loreCodexModel(starterInput);

  assert.equal(starter.activeCategory, 'sites');
  assert.equal(starter.all.length, 26, 'all contains exactly 26 lore entries');
  assert.equal(new Set(starter.all.map((e) => e.id)).size, 26, 'all 26 entry IDs are unique');
  assert.equal(starter.counts.sites, 12);
  assert.equal(starter.counts.eight, 8);
  assert.equal(starter.counts.realms, 6);
  assert.equal(starter.counts.total, 26);
  assert.equal(starter.counts.sitesDiscovered, 0);
  assert.equal(starter.counts.eightDiscovered, 0);
  assert.equal(starter.counts.realmsDiscovered, 1);
  assert.equal(starter.counts.discovered, 1);
  assert.equal(starter.completionPct, Math.round((1 / 26) * 100));
  assert.equal(starter.entries.length, 12, 'sites category exposes 12 entries');

  // Verify category subsets & IDs across all 4 categories
  const starterEight = loreCodexModel({ ...starterInput, activeCategory: 'eight' });
  assert.equal(starterEight.entries.length, 8);
  assert.deepEqual(
    starterEight.entries.map((e) => e.id),
    BOSSES.map((b) => b.key),
  );

  const starterRealms = loreCodexModel({ ...starterInput, activeCategory: 'realms' });
  assert.equal(starterRealms.entries.length, 6);
  assert.deepEqual(
    starterRealms.entries.map((e) => e.id),
    [...EXPECTED_REALM_IDS],
  );

  const starterLedger = loreCodexModel({ ...starterInput, activeCategory: 'ledger' });
  assert.equal(starterLedger.entries.length, 0, 'ledger category returns empty lore entries list');

  // Veiled vs discovered invariants on starter profile
  for (const e of starter.all) {
    assert.ok(e.title.length > 0, `${e.id}: non-empty title`);
    assert.ok(e.veiledTitle.length > 0, `${e.id}: non-empty veiledTitle`);
    assert.ok(e.subtitle.length > 0, `${e.id}: non-empty subtitle`);
    assert.ok(e.veiledHint.length > 0, `${e.id}: non-empty veiledHint`);
    assert.ok(e.footerTag.length > 0, `${e.id}: non-empty footerTag`);
    assert.ok(e.loreStepTotal >= 1, `${e.id}: positive loreStepTotal`);

    if (e.id === 'place:0') {
      assert.equal(e.discovered, true, 'place:0 is discovered at game start');
      assert.equal(e.loreStepCount, 1);
      assert.ok(e.bodyText.length > 20, 'place:0 exposes authentic discovered prose');
    } else {
      assert.equal(e.discovered, false, `${e.id}: veiled at game start`);
      assert.equal(e.loreStepCount, 0, `${e.id}: 0 steps unlocked when veiled`);
      assert.equal(e.bodyText, '', `${e.id}: bodyText suppressed when veiled (no spoilers)`);
    }
  }

  // 1b. Mid-game progression: flags, cxFlag, rpg.landmarks, and dim unlock transitions
  const midInput = buildMidgameProfile();
  const mid: LoreCodexModel = loreCodexModel(midInput);
  const midById = new Map<string, LoreEntryModel>(mid.all.map((e) => [e.id, e]));

  // Sites unlocked by cxFlag AND rpg.landmarks (dungeon, fire_ring came from landmarks; village/ruin/hearth/crossing/quarry from cxFlag)
  assert.equal(midById.get('site:village')!.discovered, true);
  assert.equal(midById.get('site:village')!.loreStepCount, 2, 'village has seen+read unlocked');
  assert.ok(midById.get('site:village')!.bodyText.includes('well'), 'village includes authentic codex prose');
  assert.equal(midById.get('site:dungeon')!.discovered, true, 'rpg.landmarks unlocks site:dungeon');
  assert.equal(midById.get('site:fire_ring')!.discovered, true, 'rpg.landmarks unlocks site:fire_ring');
  assert.equal(midById.get('site:cache2')!.discovered, false, 'unseen Island store remains veiled');
  assert.equal(mid.counts.sitesDiscovered, 7);

  // Eight bosses unlocked by defeat (boss:1..4) and sight-only (b_regent)
  assert.equal(midById.get('b_colossus')!.discovered, true);
  assert.equal(midById.get('b_colossus')!.loreStepCount, 3, 'b_colossus has sight+kill+said');
  assert.ok(midById.get('b_colossus')!.bodyText.length > 20);
  assert.equal(midById.get('b_regent')!.discovered, true, 'sight-only flag unlocks b_regent');
  assert.equal(midById.get('b_regent')!.loreStepCount, 1);
  assert.ok(midById.get('b_regent')!.bodyText.length > 20);
  assert.equal(midById.get('b_sovereign')!.discovered, false, 'unseen Nihān remains veiled');
  assert.equal(mid.counts.eightDiscovered, 5);

  // Realms unlocked by dim=1, turning, crucible trial, shattered_night via turning
  assert.equal(midById.get('place:0')!.discovered, true);
  assert.equal(midById.get('place:1')!.discovered, true, 'dim=1 unlocks The Hollow');
  assert.equal(midById.get('place:2')!.discovered, false, 'The Islands still veiled');
  assert.equal(midById.get('realm:turning')!.discovered, true, 'turning flag unlocks The Turning');
  assert.equal(midById.get('realm:crucible')!.discovered, true, 'trial clear unlocks Crucible Trials');
  assert.equal(midById.get('realm:shattered_night')!.discovered, true, 'turning unlocks Shattered Night lore');
  assert.equal(mid.counts.realmsDiscovered, 5);
  assert.equal(mid.counts.discovered, 17);
  assert.equal(mid.completionPct, Math.round((17 / 26) * 100));

  // Verify dim=2 alone discovers place:2 even without flags
  const dim2Check = loreCodexModel({
    flags: new Set<string>(),
    dim: 2,
    activeCategory: 'realms',
  });
  assert.equal(
    dim2Check.entries.find((e) => e.id === 'place:2')!.discovered,
    true,
    'dim === 2 discovers place:2',
  );

  // 1c. Endgame progression: all 26/26 discovered, full steps, clean Kāla-Nāsa prose
  const endgame: LoreCodexModel = loreCodexModel(buildEndgameProfile());
  assert.equal(endgame.counts.sitesDiscovered, 12);
  assert.equal(endgame.counts.eightDiscovered, 8);
  assert.equal(endgame.counts.realmsDiscovered, 6);
  assert.equal(endgame.counts.discovered, 26);
  assert.equal(endgame.counts.total, 26);
  assert.equal(endgame.completionPct, 100);

  let mentionsKalaNasa = false;
  for (const e of endgame.all) {
    assert.equal(e.discovered, true, `${e.id}: discovered in endgame`);
    assert.equal(e.loreStepCount, e.loreStepTotal, `${e.id}: full steps unlocked in endgame`);
    assert.ok(e.bodyText.length > 20, `${e.id}: authentic prose populated in endgame`);
    const combined = `${e.title} ${e.subtitle} ${e.bodyText} ${e.veiledHint}`;
    if (combined.includes('Kāla-Nāsa')) mentionsKalaNasa = true;
    assert.ok(!combined.includes('ś'), `${e.id}: must never contain forbidden "ś"`);
  }
  assert.equal(mentionsKalaNasa, true, 'Lore Codex references Kāla-Nāsa cleanly without ś');

  // 1d. Strict pixel-font safety across every display string in all three profiles
  assertAllDisplayStringsSafe(starter, 'loreCodexModel(starter)');
  assertAllDisplayStringsSafe(mid, 'loreCodexModel(mid)');
  assertAllDisplayStringsSafe(endgame, 'loreCodexModel(endgame)');
});

// ============================================================================
// 2. Adventure & Combat Ledger Scorecard & Mastery Ranks
// ============================================================================

test('loreCodexModel Adventure Ledger evaluates all 9 rows and Mastery Ranks across Starter, Mid-Game, and Endgame', () => {
  // 2a. Starter profile -> Novice
  const starterLedger: AdventureLedgerModel = loreCodexModel(buildStarterProfile()).ledger;
  assert.equal(starterLedger.rows.length, 9, 'ledger exposes exactly 9 rows');
  assert.deepEqual(
    starterLedger.rows.map((r) => r.id),
    [...EXPECTED_LEDGER_ROW_IDS],
  );
  assert.equal(starterLedger.storyBossesDefeated, 0);
  assert.equal(starterLedger.storyBossesTotal, 8);
  assert.equal(starterLedger.domainBossesDefeated, 0);
  assert.equal(starterLedger.domainBossesTotal, 5);
  assert.equal(starterLedger.townsfolkHoused, 0);
  assert.equal(starterLedger.townsfolkTotal, 8);
  assert.equal(starterLedger.waystonesAttuned, 0);
  assert.equal(starterLedger.milestonesDone, 0);
  assert.equal(starterLedger.milestonesTotal, 24);
  assert.ok(starterLedger.recipesTotal === RECIPES.length && starterLedger.recipesTotal > 0);
  assert.ok(starterLedger.recipesUnlocked > 0 && starterLedger.recipesUnlocked < starterLedger.recipesTotal);
  assert.equal(starterLedger.trialsCleared, 0);
  assert.equal(starterLedger.trialsTotal, 5);
  assert.equal(starterLedger.highestTemper, 0);
  assert.equal(starterLedger.loreDiscovered, 1);
  assert.equal(starterLedger.loreTotal, 26);
  assert.equal(starterLedger.masteryRank, 'novice');
  assert.equal(starterLedger.masteryRankLabel, 'Novice');
  assert.ok(starterLedger.masteryScorePct < 18, `starter mastery score ${starterLedger.masteryScorePct} < 18`);
  assert.ok(starterLedger.rows.every((r) => !r.complete), 'no ledger row complete at starter');

  // 2b. Early-mid profile -> Wayfarer (18..39%)
  const wayfarerLedger = loreCodexModel(buildWayfarerProfile()).ledger;
  assert.equal(wayfarerLedger.storyBossesDefeated, 2);
  assert.equal(wayfarerLedger.domainBossesDefeated, 0);
  assert.equal(wayfarerLedger.townsfolkHoused, 2);
  assert.equal(wayfarerLedger.waystonesAttuned, 2, '1 pylon + town hub = 2 waystones');
  assert.equal(wayfarerLedger.trialsCleared, 1);
  assert.equal(wayfarerLedger.highestTemper, 1);
  assert.equal(wayfarerLedger.masteryRank, 'wayfarer');
  assert.equal(wayfarerLedger.masteryRankLabel, 'Wayfarer');
  assert.ok(wayfarerLedger.masteryScorePct >= 18 && wayfarerLedger.masteryScorePct < 40);

  // 2c. Mid-game profile -> Veteran (40..64%) + test rpg.trials Map support
  const midInput = buildMidgameProfile();
  const midLedger = loreCodexModel({
    ...midInput,
    rpg: {
      ...(midInput.rpg as RpgMirror),
      trials: new Map([['rift', { clears: 2, bestGrade: 'A' }]]),
    },
  }).ledger;
  assert.equal(midLedger.storyBossesDefeated, 4);
  assert.equal(midLedger.domainBossesDefeated, 1);
  assert.equal(midLedger.townsfolkHoused, 5);
  assert.equal(midLedger.waystonesAttuned, 3, '2 pylons + town hub = 3 waystones');
  assert.equal(midLedger.trialsCleared, 3, 'meadow flag + hollow grade flag + rift rpg.trials Map');
  assert.equal(midLedger.highestTemper, 3);
  assert.equal(midLedger.loreDiscovered, 17);
  assert.equal(midLedger.masteryRank, 'veteran');
  assert.equal(midLedger.masteryRankLabel, 'Veteran');
  assert.ok(midLedger.masteryScorePct >= 40 && midLedger.masteryScorePct < 65);

  const midRowById = new Map(midLedger.rows.map((r) => [r.id, r]));
  assert.equal(midRowById.get('story_bosses')!.valueText, '4/8');
  assert.equal(midRowById.get('domain_bosses')!.valueText, '1/5');
  assert.equal(midRowById.get('town_housed')!.valueText, '5/8');
  assert.equal(midRowById.get('waystones')!.valueText, '3');
  assert.equal(midRowById.get('trials')!.valueText, '3/5');
  assert.equal(midRowById.get('temper')!.valueText, '+3');
  assert.equal(midRowById.get('lore')!.valueText, '17/26');

  // 2d. Late-game Champion tier (65..89%)
  const champFlags = new Set(midInput.flags);
  champFlags.add('boss:5');
  champFlags.add('boss:6');
  champFlags.add('boss:7');
  champFlags.add('domain:tempest');
  champFlags.add('domain:glacies');
  champFlags.add('temper:4');
  const champLedger = loreCodexModel({ ...midInput, flags: champFlags, playerLevel: 36 }).ledger;
  assert.equal(champLedger.masteryRank, 'champion');
  assert.equal(champLedger.masteryRankLabel, 'Champion');
  assert.ok(champLedger.masteryScorePct >= 65 && champLedger.masteryScorePct < 90);

  // 2e. Endgame profile -> Ascendant (8/8 story, 5/5 domain, 8/8 town, 5/5 trials, +5 temper, 26/26 lore)
  const endLedger = loreCodexModel(buildEndgameProfile()).ledger;
  assert.equal(endLedger.storyBossesDefeated, 8);
  assert.equal(endLedger.storyBossesTotal, 8);
  assert.equal(endLedger.domainBossesDefeated, 5);
  assert.equal(endLedger.domainBossesTotal, 5);
  assert.equal(endLedger.townsfolkHoused, 8);
  assert.equal(endLedger.townsfolkTotal, 8);
  assert.equal(endLedger.waystonesAttuned, 5, '4 pylons + town hub = 5 waystones');
  assert.equal(endLedger.milestonesDone, 24);
  assert.equal(endLedger.milestonesTotal, 24);
  assert.equal(endLedger.trialsCleared, 5);
  assert.equal(endLedger.trialsTotal, 5);
  assert.equal(endLedger.highestTemper, 5);
  assert.equal(endLedger.loreDiscovered, 26);
  assert.equal(endLedger.loreTotal, 26);
  assert.equal(endLedger.loreCompletionPct, 100);
  assert.equal(endLedger.masteryScorePct, 100);
  assert.equal(endLedger.masteryRank, 'ascendant');
  assert.equal(endLedger.masteryRankLabel, 'Ascendant');

  const endRowById = new Map(endLedger.rows.map((r) => [r.id, r]));
  assert.equal(endRowById.get('story_bosses')!.valueText, '8/8');
  assert.equal(endRowById.get('story_bosses')!.complete, true);
  assert.equal(endRowById.get('domain_bosses')!.valueText, '5/5');
  assert.equal(endRowById.get('domain_bosses')!.complete, true);
  assert.equal(endRowById.get('town_housed')!.valueText, '8/8');
  assert.equal(endRowById.get('town_housed')!.complete, true);
  assert.equal(endRowById.get('waystones')!.valueText, '5');
  assert.equal(endRowById.get('waystones')!.complete, true);
  assert.equal(endRowById.get('milestones')!.valueText, '24/24');
  assert.equal(endRowById.get('milestones')!.complete, true);
  assert.equal(endRowById.get('trials')!.valueText, '5/5');
  assert.equal(endRowById.get('trials')!.complete, true);
  assert.equal(endRowById.get('temper')!.valueText, '+5');
  assert.equal(endRowById.get('temper')!.complete, true);
  assert.equal(endRowById.get('lore')!.valueText, '26/26');
  assert.equal(endRowById.get('lore')!.complete, true);

  for (const lg of [starterLedger, wayfarerLedger, midLedger, champLedger, endLedger]) {
    assertAllDisplayStringsSafe(lg, `ledger(${lg.masteryRank})`);
    assertModelPixelFontSafe(lg.masteryRankLabel, `ledger.${lg.masteryRank}.label`, SMALL);
    for (const r of lg.rows) {
      assertModelPixelFontSafe(r.label, `ledger.${r.id}.label`, SMALL);
      assertModelPixelFontSafe(r.valueText, `ledger.${r.id}.value`, SMALL);
      assert.ok(r.frac >= 0 && r.frac <= 1, `ledger.${r.id}.frac in [0,1]`);
    }
  }
});

// ============================================================================
// Shared Journal Interactive Harness for Tests 3 & 4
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

const CATEGORY_LABELS: Readonly<Record<MilestoneCategory, string>> = {
  explorer: 'Explorer',
  artisan: 'Artisan',
  slayer: 'Slayer',
  ascendant: 'Ascendant',
};

const MEDAL_LABELS: Readonly<Record<'bronze' | 'silver' | 'gold' | 'mythic', string>> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  mythic: 'Apex',
};

const MILESTONES_WORDS: MilestonesSpreadWords = {
  title: tx('ui.books:ms_title') || 'Feats',
  crewTab: tx('ui.books:bld_tab_crew') || 'Crew',
  buildTab: tx('ui.books:bld_tab') || 'Build',
  milestonesTab: tx('ui.books:ms_tab') || 'Feats',
  loreTab: tx('ui.books:lr_tab') || 'Lore',
  groupLabels: {
    all: tx('ui.books:ms_g.all') || 'All',
    explorer: tx('ui.books:ms_g.explorer') || 'Explore',
    artisan: tx('ui.books:ms_g.artisan') || 'Artisan',
    slayer: tx('ui.books:ms_g.slayer') || 'Slayer',
    ascendant: tx('ui.books:ms_g.ascendant') || 'Ascend',
  },
  reqHead: tx('ui.books:ms_req_head') || 'Checklist',
  nextHead: tx('ui.books:ms_next_head') || 'Next Goal',
  allDoneText: tx('ui.books:ms_all_done') || 'All 24 feats complete',
  emptyText: 'No milestones in this filter.',
};

const LOADOUT_WORDS: LoadoutSpreadWords = {
  title: 'Build',
  crewTab: 'Crew',
  buildTab: 'Build',
  milestonesTab: 'Feats',
  noWeapon: 'No Weapon',
  noArmor: 'No Armor Set',
  noWing: 'No Wings',
  noRelics: 'No Relics',
  relicsHead: 'Relics',
  statsHead: 'Combat Stats',
  flasksHead: 'Active Flasks',
  trophiesHead: 'Trophy Auras',
  noTrophies: 'No boss trophies yet.',
  trialsHead: 'Crucible Trials',
  atkLabel: 'ATK',
  defLabel: 'DEF',
  critLabel: 'CRIT',
  spdLabel: 'SPD',
  resLabel: 'RES',
  hpLabel: 'HP',
  levelTag: 'Lv',
};

const LORE_WORDS: LoreCodexWords = {
  title: tx('ui.books:lr_tab') || 'Lore',
  crewTab: tx('ui.books:bld_tab_crew') || 'Crew',
  buildTab: tx('ui.books:bld_tab') || 'Build',
  milestonesTab: tx('ui.books:ms_tab') || 'Feats',
  loreTab: tx('ui.books:lr_tab') || 'Lore',
  catLabels: {
    sites: tx('ui.books:lr_cat.sites') || 'Sites',
    eight: tx('ui.books:lr_cat.eight') || 'Eight',
    realms: tx('ui.books:lr_cat.realms') || 'Realms',
    ledger: tx('ui.books:lr_cat.ledger') || 'Deeds',
  },
  ledgerTitle: tx('ui.books:lr_ledger_title') || 'Adventure Deeds',
  discoveredTag: tx('ui.books:lr_discovered') || 'Discovered',
  veiledTag: tx('ui.books:lr_veiled') || 'Veiled',
  masteryHead: tx('ui.books:lr_mastery_head') || 'Realm Mastery',
  stepsHead: tx('ui.books:lr_steps_head') || 'Chronicle',
  emptyText: tx('ui.books:lr_empty') || 'No lore entries in this group.',
};

const SAMPLE_CREW: CrewPageView[] = [
  {
    seat: 1,
    name: 'Wren',
    self: true,
    online: true,
    right: '36',
    lines: [
      { text: 'Lv 36 Warden', c: 'ink' },
      { text: 'The Living Ground', c: 'ink.faded' },
    ],
    where: 'Living Ground',
    worn: [null, null, null, null, null],
    wornNames: 'Eclipse Duelist Set',
    trees: [],
    body: {
      head: ['ember.lt', 'ember', 'ember.dk'],
      body: ['arm.lt', 'arm', 'arm.dk'],
      legs: ['clay.lt', 'clay.face', 'clay.sh'],
    },
  },
];

function toMilestoneRows(entries: readonly MilestoneEntry[]): MilestoneRowView[] {
  return entries.map((e) => ({
    id: e.id,
    category: e.category,
    categoryLabel: CATEGORY_LABELS[e.category],
    title: e.title,
    description: e.description,
    tip: e.tip,
    current: e.cur,
    target: e.max,
    frac: e.frac,
    done: e.done,
    progressText: e.done ? 'Done' : e.progressText,
    steps: e.steps.map((st) => ({ label: st.label, done: st.done })),
  }));
}

function createInteractiveLoreJournal(
  profile: LoreCodexInput,
  initialCrewMode: CrewMode = 'milestones',
  initialCategory: LoreCategory = 'sites',
) {
  const state = {
    crewMode: initialCrewMode,
    msGroup: 'all' as MilestoneGroup,
    msRowIdx: 0,
    msScroll: 0,
    loreCat: initialCategory as LoreCategoryKey,
    loreRowIdx: 0,
    loreScroll: 0,
  };

  const buildView = (): JournalView => {
    const msModel = milestonesModel({
      flags: profile.flags,
      inv: profile.inv,
      rpg: profile.rpg as RpgMirror | null,
      playerLevel: profile.playerLevel,
      dim: profile.dim,
      activeGroup: state.msGroup,
    });
    const msRows = toMilestoneRows(msModel.entries);
    const maxMsScroll = Math.max(0, msRows.length - MILESTONE_LIST_VISIBLE);
    state.msScroll = Math.max(0, Math.min(maxMsScroll, state.msScroll));
    state.msRowIdx = msRows.length ? Math.max(0, Math.min(msRows.length - 1, state.msRowIdx)) : 0;

    const milestones: MilestonesSpreadView = {
      activeGroup: msModel.activeGroup,
      rows: msRows,
      rowIdx: state.msRowIdx,
      scroll: state.msScroll,
      tallyText: `${msModel.completed}/${msModel.total} (${msModel.completionPct}%)`,
      completionPct: msModel.completionPct,
      medal: msModel.medal,
      medalLabel: MEDAL_LABELS[msModel.medal],
      nextTitle: msModel.nextRecommended ? msModel.nextRecommended.title : '',
      nextProgress: msModel.nextRecommended ? msModel.nextRecommended.progressText : '',
      allDone: msModel.nextRecommended === null,
      words: MILESTONES_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onBuildMode: () => {
        state.crewMode = 'build';
      },
      onLoreMode: () => {
        state.crewMode = 'lore';
      },
      onGroup: (grp) => {
        state.msGroup = grp;
        state.msRowIdx = 0;
        state.msScroll = 0;
      },
      onRow: (i) => {
        state.msRowIdx = Math.max(0, Math.min(Math.max(0, msRows.length - 1), i));
      },
      onScroll: (d) => {
        state.msScroll = Math.max(0, Math.min(maxMsScroll, state.msScroll + d));
      },
    };

    const loadout: LoadoutSpreadView = {
      weapon: { key: 'solstice_lance', name: 'Solstice Lance', temperTag: '+5', temperLevel: 5, subLine: 'Star-Forged' },
      armor: { iconKey: 'duelist_1', name: 'Eclipse Duelist', countText: '3/3', active: true, bonusLine: '+18% Crit' },
      wing: { key: 'solar_cairn_wings', name: 'Solar Cairn Wings', tierTag: 'T6', subLine: 'Apex Flight' },
      relics: [{ slot: 0, key: 'blood_chalice', name: 'Blood Chalice', rarity: 5 }],
      relicIdx: 0,
      onRelic: () => {},
      stats: { atk: '94', def: '56', crit: '34%', spd: '128%', res: '115%', hp: '220', levelText: 'Lv 50' },
      flasks: FLASK_BUFF_KEYS.map((fk) => ({
        key: fk,
        tag: FLASK_META[fk].tag,
        name: fk,
        accent: FLASK_META[fk].accent,
        active: true,
        timeText: '1:20',
      })),
      flaskTally: '6/6',
      trophies: { count: 10, total: 13, tallyText: '10/13', auraSummary: '+12% ATK', hasAuras: true },
      trials: {
        rows: [
          { key: 'meadow', name: 'Meadow', bossRush: false, cleared: true, grade: 'S', clearsText: '3x', accent: 'growth' },
        ],
        tallyText: '1/5',
        selectedIdx: 0,
        onTrial: () => {},
      },
      words: LOADOUT_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onMilestonesMode: () => {
        state.crewMode = 'milestones';
      },
    };

    const loreM = loreCodexModel({ ...profile, activeCategory: state.loreCat });
    const loreLen = loreM.entries.length;
    const maxLoreScroll = Math.max(0, loreLen - LORE_LIST_VISIBLE);
    state.loreScroll = Math.max(0, Math.min(maxLoreScroll, state.loreScroll));
    state.loreRowIdx = loreLen > 0 ? Math.max(0, Math.min(loreLen - 1, state.loreRowIdx)) : 0;

    const lore: LoreCodexView = {
      activeCategory: loreM.activeCategory,
      entries: loreM.entries.map((e) => ({
        id: e.id,
        category: e.category,
        title: e.title,
        veiledTitle: e.veiledTitle,
        subtitle: e.subtitle,
        discovered: e.discovered,
        loreStepCount: e.loreStepCount,
        loreStepTotal: e.loreStepTotal,
        stepTag: e.discovered ? `${e.loreStepCount}/${e.loreStepTotal}` : '?',
        bodyText: e.bodyText,
        veiledHint: e.veiledHint,
        footerTag: e.footerTag,
      })),
      rowIdx: state.loreRowIdx,
      scroll: state.loreScroll,
      discoveryTally: tx('ui.books:lr_discovery_tally', {
        n: loreM.counts.discovered,
        of: loreM.counts.total,
      }),
      completionPct: loreM.completionPct,
      masteryRank: loreM.ledger.masteryRank,
      masteryRankLabel: loreM.ledger.masteryRankLabel,
      masteryScorePct: loreM.ledger.masteryScorePct,
      masteryScoreText: `${loreM.ledger.masteryScorePct}%`,
      bossSummaryLine: tx('ui.books:lr_boss_sum', {
        s: loreM.ledger.storyBossesDefeated,
        d: loreM.ledger.domainBossesDefeated,
      }),
      worldSummaryLine: tx('ui.books:lr_world_sum', {
        h: loreM.ledger.townsfolkHoused,
        w: loreM.ledger.waystonesAttuned,
      }),
      gearSummaryLine: tx('ui.books:lr_gear_sum', {
        t: loreM.ledger.trialsCleared,
        m: loreM.ledger.highestTemper,
      }),
      ledgerRows: loreM.ledger.rows,
      words: LORE_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onBuildMode: () => {
        state.crewMode = 'build';
      },
      onMilestonesMode: () => {
        state.crewMode = 'milestones';
      },
      onCategory: (cat) => {
        state.loreCat = cat;
        state.loreRowIdx = 0;
        state.loreScroll = 0;
      },
      onRow: (i) => {
        state.loreRowIdx = loreLen > 0 ? Math.max(0, Math.min(loreLen - 1, i)) : 0;
        if (state.loreRowIdx < state.loreScroll) state.loreScroll = state.loreRowIdx;
        else if (state.loreRowIdx >= state.loreScroll + LORE_LIST_VISIBLE) {
          state.loreScroll = state.loreRowIdx - LORE_LIST_VISIBLE + 1;
        }
      },
      onScroll: (d) => {
        state.loreScroll = Math.max(0, Math.min(maxLoreScroll, state.loreScroll + d));
      },
    };

    return {
      section: 'crew',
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
      peoples: [],
      people: 0,
      crew: SAMPLE_CREW,
      member: 0,
      crewMode: state.crewMode,
      onCrewMode: (m) => {
        state.crewMode = m;
      },
      loadout,
      milestones,
      lore,
      onSection: () => {},
      onPage: () => {},
      onChoose: () => {},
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
}

// ============================================================================
// 3. Interactive Journal Milestones <-> Lore Codex Spread Audit (All 4 Viewports)
// ============================================================================

test('Journal Milestones <-> Lore Codex spread switches modes, categories, scroll & rows with ZERO overlaps, bounds violations & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(LORE_LIST_VISIBLE, 6);
  assert.deepEqual([...LORE_CATEGORY_KEYS], ['sites', 'eight', 'realms', 'ledger']);

  const violations: string[] = [];
  const midProfile = buildMidgameProfile();
  const endProfile = buildEndgameProfile();

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveLoreJournal(midProfile, 'milestones', 'sites');

    // 1. Milestones mode exposes ms.mode.lore -> clicking transitions to crewMode: 'lore'
    const msAudit = auditBookSpread(harness.buildView(), ui, w, h, `ms/${w}x${h}`, violations);
    const toLoreBtn = msAudit.nodes.find((n) => n.id === 'ms.mode.lore');
    assert.ok(toLoreBtn, `${w}x${h}: Milestones exposes ms.mode.lore`);
    activateNode(toLoreBtn.node);
    assert.equal(harness.state.crewMode, 'lore', `${w}x${h}: ms.mode.lore activates lore mode`);

    // 2. Lore mode exposes all 4 mode pills & round-trips through Crew, Build, Milestones
    const lrInit = auditBookSpread(harness.buildView(), ui, w, h, `lr-init/${w}x${h}`, violations);
    const toCrew = lrInit.nodes.find((n) => n.id === 'lr.mode.crew');
    const toBuild = lrInit.nodes.find((n) => n.id === 'lr.mode.build');
    const toMs = lrInit.nodes.find((n) => n.id === 'lr.mode.milestones');
    const toLoreSelf = lrInit.nodes.find((n) => n.id === 'lr.mode.lore');
    assert.ok(toCrew && toBuild && toMs && toLoreSelf, `${w}x${h}: Lore exposes all 4 lr.mode.* pills`);

    activateNode(toMs.node);
    assert.equal(harness.state.crewMode, 'milestones');
    activateNode(toCrew.node);
    assert.equal(harness.state.crewMode, 'crew');
    activateNode(toBuild.node);
    assert.equal(harness.state.crewMode, 'build');
    harness.state.crewMode = 'lore';

    // 3. Sites category (12 entries > 6 visible): scroll down, select veiled & discovered rows, scroll up
    const sites0 = auditBookSpread(harness.buildView(), ui, w, h, `lr-sites-0/${w}x${h}`, violations);
    assert.equal(sites0.nodes.some((n) => n.id === 'lr.up'), false, `${w}x${h}: lr.up hidden at scroll=0`);
    const downBtn = sites0.nodes.find((n) => n.id === 'lr.down');
    assert.ok(downBtn, `${w}x${h}: Sites mounts lr.down scroll arrow`);

    // Scroll all the way down to maxScroll = 6 (12 - 6)
    for (let step = 0; step < 6; step++) {
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `lr-sites-dn-${step}/${w}x${h}`, violations);
      const d = cur.nodes.find((n) => n.id === 'lr.down');
      if (!d) break;
      activateNode(d.node);
    }
    assert.equal(harness.state.loreScroll, 6, `${w}x${h}: Sites scrolled down to maxScroll=6`);

    const sitesBottom = auditBookSpread(harness.buildView(), ui, w, h, `lr-sites-bot/${w}x${h}`, violations);
    const row5 = sitesBottom.nodes.find((n) => n.id === 'lr.row.5');
    assert.ok(row5, `${w}x${h}: Sites bottom page renders lr.row.5`);
    activateNode(row5.node); // index 11 = site:cache2 (veiled in mid-game!)
    assert.equal(harness.state.loreRowIdx, 11);
    const veiledAudit = auditBookSpread(harness.buildView(), ui, w, h, `lr-sites-veiled/${w}x${h}`, violations);

    const upBtn = veiledAudit.nodes.find((n) => n.id === 'lr.up');
    assert.ok(upBtn, `${w}x${h}: lr.up appears when scroll > 0`);
    activateNode(upBtn.node);
    assert.equal(harness.state.loreScroll, 5);
    auditBookSpread(harness.buildView(), ui, w, h, `lr-sites-up/${w}x${h}`, violations);

    // 4. Switch across all 4 categories via lr.cat.* pills and audit every visible row
    for (const cat of LORE_CATEGORY_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `lr-pre-${cat}/${w}x${h}`, violations);
      const catBtn = pre.nodes.find((n) => n.id === `lr.cat.${cat}`);
      assert.ok(catBtn, `${w}x${h}: category pill lr.cat.${cat} exists`);
      activateNode(catBtn.node);
      assert.equal(harness.state.loreCat, cat);
      assert.equal(harness.state.loreRowIdx, 0);
      assert.equal(harness.state.loreScroll, 0);

      const post = auditBookSpread(harness.buildView(), ui, w, h, `lr-cat-${cat}/${w}x${h}`, violations);
      if (cat === 'ledger') {
        assert.equal(post.nodes.some((n) => n.id.startsWith('lr.row.')), false);
      } else {
        const rows = post.nodes.filter((n) => n.id.startsWith('lr.row.'));
        assert.equal(rows.length, LORE_LIST_VISIBLE, `${w}x${h}/${cat}: 6 visible rows`);
        for (let r = 0; r < rows.length; r++) {
          activateNode(rows[r].node);
          auditBookSpread(harness.buildView(), ui, w, h, `lr-${cat}-r${r}/${w}x${h}`, violations);
        }
      }
    }

    // 5. Keyboard navigation: ArrowRight wraps ledger -> sites, ArrowDown selects row 1, '2' jumps to eight
    const k0 = auditBookSpread(harness.buildView(), ui, w, h, `lr-key0/${w}x${h}`, violations);
    k0.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.loreCat, 'sites', `${w}x${h}: ArrowRight wraps ledger -> sites`);
    const k1 = auditBookSpread(harness.buildView(), ui, w, h, `lr-key1/${w}x${h}`, violations);
    k1.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.loreRowIdx, 1, `${w}x${h}: ArrowDown advances lore row to 1`);
    const k2 = auditBookSpread(harness.buildView(), ui, w, h, `lr-key2/${w}x${h}`, violations);
    k2.screen.on?.key?.(keyEv('2'));
    assert.equal(harness.state.loreCat, 'eight', `${w}x${h}: key '2' switches to eight category`);
    auditBookSpread(harness.buildView(), ui, w, h, `lr-key-eight/${w}x${h}`, violations);

    // 6. Endgame full multi-step prose audit across Sites, Eight, and Realms (including Kāla-Nāsa)
    const endHarness = createInteractiveLoreJournal(endProfile, 'lore', 'sites');
    for (const cat of ['sites', 'eight', 'realms'] as const) {
      endHarness.state.loreCat = cat;
      endHarness.state.loreScroll = 0;
      const count = cat === 'sites' ? 12 : cat === 'eight' ? 8 : 6;
      for (let i = 0; i < count; i++) {
        endHarness.state.loreRowIdx = i;
        endHarness.state.loreScroll = Math.max(0, Math.min(count - LORE_LIST_VISIBLE, i - 2));
        auditBookSpread(endHarness.buildView(), ui, w, h, `lr-end-${cat}-${i}/${w}x${h}`, violations);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Milestones <-> Lore Codex spread layout/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Adventure & Combat Ledger Visual Layout Audit (All 4 Viewports)
// ============================================================================

test('Adventure & Combat Ledger spread renders Mastery Crest, summary cards & all 9 scorecard rows with ZERO overlaps, bounds violations & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  const profiles: readonly { readonly tag: string; readonly input: LoreCodexInput }[] = [
    { tag: 'starter-novice', input: buildStarterProfile() },
    { tag: 'mid-veteran', input: buildMidgameProfile() },
    { tag: 'endgame-ascendant', input: buildEndgameProfile() },
  ];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    for (const prof of profiles) {
      const harness = createInteractiveLoreJournal(prof.input, 'lore', 'ledger');
      const tag = `ledger/${prof.tag}/${w}x${h}`;
      const res = auditBookSpread(harness.buildView(), ui, w, h, tag, violations);

      // Verify Mastery Crest, both summary cards, and all 9 ledger scorecard rows are mounted
      assert.ok(res.nodes.some((n) => n.id === 'lr.crest'), `${tag}: lr.crest Mastery Crest mounted`);
      assert.ok(res.nodes.some((n) => n.id === 'lr.sum.world'), `${tag}: lr.sum.world summary card mounted`);
      assert.ok(res.nodes.some((n) => n.id === 'lr.sum.gear'), `${tag}: lr.sum.gear summary card mounted`);
      for (let i = 0; i < 9; i++) {
        assert.ok(res.nodes.some((n) => n.id === `lr.lg.${i}`), `${tag}: ledger row lr.lg.${i} mounted`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Adventure & Combat Ledger visual layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
