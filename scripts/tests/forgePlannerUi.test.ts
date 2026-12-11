// Milestone C19 QA Tests:
// 1. ForgePlannerModel (4 slots: weapon, head, chest, legs; 6 ranks +0..+5; monotonic deterministic
//    scaling matching TEMPER_TIERS +8%..+48% dmg, +2%..+12% crit, +6%..+35% resonance; catalogKey
//    inspection override on empty inventory; catalyst aggregation & bag met/allCatalystsMet toggling;
//    +3 Resonance & +5 Ascended Capstone milestone callouts; custom & store-backed callbacks,
//    monotonic getForgePlannerRev, resetForgePlannerState; strict pixel-font safety: ASCII + Ā ā ī ū,
//    zero ś/#/°/…/·/emoji/tofu).
// 2. MasterySynergyModel & classifyWeaponClass (all 5 weapon classes: greatsword, halberd, staff,
//    bow, blade via real equipped weapons & explicit weaponClass override; 3 curated synergy cards
//    offhand/relic/echo with real ITEMS keys, non-empty tactical reasoning, accurate Owned/Target
//    badge toggling 0->1->2->3 via trinkets/bag/hotbar & Inventory; strict pixel-font safety).
// 3. Interactive Journal Presets <-> Forge Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, crewMode: 'presets' (4-pill header bp.mode.forge)
//    <-> crewMode: 'forge' (fp.mode.*), all 4 slot chips (fp.slot.*), all 6 rank chips (fp.rank.0..5),
//    stat bars (fp.stat.0..2), catalysts, milestone callout (fp.milestone), 3 synergy cards (fp.syn.0..2),
//    keyboard nav (0..5, ArrowLeft/ArrowRight, ArrowUp/ArrowDown), zero overlaps, zero bounds violations,
//    zero pill/chip ellipsis, zero tofu.
// 4. Endgame (+5 Star-Forged, 3/3 Owned Synergy, All Catalysts Ready) & Starter (+0/+2 Missing Mats,
//    0/3 Target Synergy, Armor Chest Preview) Visual Layout Audit across 320x240, 400x240, 427x240, 480x270.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { ITEMS } from '../../src/data/items';
import { AWAKENED_CAPSTONES, TEMPER_TIERS } from '../../src/data/mastery';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats } from '../../src/sim/stats';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  type BuildArchetypeKey,
  type BuildPresetsSpreadView,
  type BuildPresetsWords,
  buildPresetsPages,
} from '../../src/ui/kit/screens/books/builds';
import {
  FORGE_RANK_KEYS,
  FORGE_SLOT_KEYS,
  type ForgePlannerSpreadView,
  type ForgePlannerWords,
  type ForgeRankKey,
  type ForgeSlotKey,
  forgePlannerPages,
} from '../../src/ui/kit/screens/books/forgePlanner';
import {
  type CrewMode,
  type JournalView,
  type JournalWords,
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  buildPresetsModel,
  combatTelemetryModel,
  createCombatTelemetryState,
  recordCombatTelemetry,
  snapshotLiveLoadout,
} from '../../src/ui/models/buildPresets';
import {
  FORGE_PLANNER_SLOTS,
  FORGE_TEMPER_RANKS,
  type ForgePlannerModel,
  type ForgePlannerSlotId,
  type ForgeTemperRank,
  type MasterySynergyModel,
  WEAPON_SYNERGY_CLASSES,
  type WeaponSynergyClass,
  classifyWeaponClass,
  forgePlannerModel,
  getForgePlannerRev,
  getForgePlannerState,
  masterySynergyModel,
  resetForgePlannerState,
  setForgePlannerRank,
  setForgePlannerSlot,
} from '../../src/ui/models/forgePlanner';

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
 * Strict pixel-font safety check for Forge Planner & Mastery Synergy display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertForgePixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'selectedSlot',
  'itemKey',
  'weaponKey',
  'weaponClass',
  'role',
  'key',
  'accent',
  'style',
  'catalystMode',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertForgePixelFontSafe(value, path, TEXT);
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
    if (str.includes('ś') || str.includes('#') || str.includes('°') || str.includes('…') || str.includes('·')) {
      violations.push(
        `${tag}/${activeNodeId || 'text'}: forbidden glyph (ś/#/°/…/·) rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    // Check ZERO pill/chip ellipsis on mode tabs, slot chips, rank chips, and action buttons
    if (
      (activeNodeId.startsWith('bp.mode.') ||
        activeNodeId.startsWith('fp.mode.') ||
        activeNodeId.startsWith('fp.slot.') ||
        activeNodeId.startsWith('fp.rank.') ||
        activeNodeId.startsWith('bp.btn.')) &&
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

// ---- Fixture Builders ----

function stockCatalystsForRanks(inv: Inventory, fromRank: number, toRank: number): void {
  for (let lv = fromRank + 1; lv <= toRank; lv++) {
    const tier = TEMPER_TIERS[lv - 1];
    if (!tier) continue;
    for (const [itemKey, count] of tier.costs) {
      inv.add({ k: itemKey, n: count });
    }
  }
  inv.touch();
}

function makeEndgameForgeFixture(): { inv: Inventory; stats: PlayerStats } {
  const inv = new Inventory();
  const stats = new PlayerStats();

  inv.slots[0] = { k: 'eclipse_cleaver', n: 1, t: 1 };
  inv.sel = 0;
  inv.armor = [
    { k: 'crucible_0', n: 1, t: 2 },
    { k: 'crucible_1', n: 1, t: 2 },
    { k: 'crucible_2', n: 1, t: 1 },
  ];
  // 3/3 Greatsword synergy gear: wardens_aegis, blood_chalice, cleft_moon_echo
  inv.acc = [
    { k: 'wardens_aegis', n: 1 },
    { k: 'blood_chalice', n: 1 },
    { k: 'cleft_moon_echo', n: 1 },
    { k: 'solar_cairn_wings', n: 1 },
    { k: 'sun_sigil', n: 1 },
  ];
  // Stock all catalysts required for +1 -> +5 Star-Forged
  stockCatalystsForRanks(inv, 1, 5);
  stats.level = 30;
  inv.touch();
  stats.sync(inv);
  return { inv, stats };
}

function makeStarterStaffFixture(ownedSynergyCount: 0 | 1 = 0): {
  inv: Inventory;
  stats: PlayerStats;
} {
  const inv = new Inventory();
  const stats = new PlayerStats();

  inv.slots[0] = { k: 'nova_conduit', n: 1 };
  inv.sel = 0;
  inv.armor = [
    { k: 'hide_0', n: 1 },
    { k: 'hide_1', n: 1 },
    { k: 'hide_2', n: 1 },
  ];
  if (ownedSynergyCount === 1) {
    inv.acc = [{ k: 'prism_core', n: 1 }, null, null, null, null];
  }
  // Partial mats so Need Mats is clearly shown
  inv.add({ k: 'iron_bar', n: 2 });
  inv.add({ k: 'lumenite', n: 1 });
  stats.level = 12;
  inv.touch();
  stats.sync(inv);
  return { inv, stats };
}

// ============================================================================
// 1. ForgePlannerModel (4 Slots, +0..+5 Scaling, Catalog Override, Catalysts,
//    +3 Resonance / +5 Ascended, Custom & Store Callbacks, Pixel-Font Safety)
// ============================================================================

test('forgePlannerModel covers all 4 slots x 6 ranks, TEMPER_TIERS scaling, catalogKey override, catalyst aggregation, +3/+5 milestones, callbacks/store rev/reset, and strict pixel-font safety', () => {
  resetForgePlannerState();

  assert.deepEqual([...FORGE_PLANNER_SLOTS], ['weapon', 'head', 'chest', 'legs']);
  assert.deepEqual([...FORGE_SLOT_KEYS], [...FORGE_PLANNER_SLOTS]);
  assert.deepEqual([...FORGE_TEMPER_RANKS], [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...FORGE_RANK_KEYS], [...FORGE_TEMPER_RANKS]);

  // 1a. Equipped loadout: test all 4 slots across all 6 ranks (+0 through +5)
  const fx = makeEndgameForgeFixture();
  fx.inv.slots[0] = { k: 'eclipse_cleaver', n: 1 }; // +0 base weapon for exact TEMPER_TIERS verification
  fx.inv.armor = [
    { k: 'crucible_0', n: 1 },
    { k: 'crucible_1', n: 1 },
    { k: 'crucible_2', n: 1 },
  ];
  fx.inv.touch();
  fx.stats.sync(fx.inv);

  const expectedDmgMuls = [0, 0.08, 0.16, 0.25, 0.36, 0.48];
  const expectedCritBonuses = [0, 2, 4, 6, 9, 12];
  const expectedResPcts = [0, 6, 12, 19, 27, 35];

  for (const slotId of FORGE_PLANNER_SLOTS) {
    let prevPrimary = -1;
    let prevCrit = -1;
    let prevRes = -1;

    for (const rank of FORGE_TEMPER_RANKS) {
      const m: ForgePlannerModel = forgePlannerModel({
        inv: fx.inv,
        stats: fx.stats,
        selectedSlot: slotId,
        targetRank: rank,
      });

      assert.equal(m.selectedSlot, slotId);
      assert.equal(m.activeSlot.id, slotId);
      assert.equal(m.activeSlot.equipped, true, `${slotId}: equipped`);
      assert.equal(m.slots.length, 4);
      assert.equal(m.targetRank, rank);
      assert.equal(m.statBars.length, 3);

      const primary = slotId === 'weapon' ? m.targetAtk : m.targetDef;
      assert.ok(primary > prevPrimary, `${slotId} +${rank}: primary stat (${primary}) > prev (${prevPrimary})`);
      assert.ok(m.targetCritPct > prevCrit, `${slotId} +${rank}: crit (${m.targetCritPct}%) > prev (${prevCrit}%)`);
      assert.ok(m.targetResPct > prevRes, `${slotId} +${rank}: res (${m.targetResPct}%) > prev (${prevRes}%)`);
      prevPrimary = primary;
      prevCrit = m.targetCritPct;
      prevRes = m.targetResPct;

      if (slotId === 'weapon') {
        const tier = rank > 0 ? TEMPER_TIERS[rank - 1] : null;
        assert.equal(tier ? tier.damageMul : 0, expectedDmgMuls[rank], `TEMPER_TIERS[${rank}] dmgMul`);
        assert.equal(
          Math.round((tier ? tier.critBonus : 0) * 100),
          expectedCritBonuses[rank],
          `TEMPER_TIERS[${rank}] critBonus`,
        );
        assert.equal(
          Math.round((tier ? tier.resonanceGainMul : 0) * 100),
          expectedResPcts[rank],
          `TEMPER_TIERS[${rank}] resonanceGainMul`,
        );

        const baseAtk = ITEMS.get('eclipse_cleaver')!.weapon!.dmg;
        assert.equal(m.targetAtk, Math.round(baseAtk * (1 + expectedDmgMuls[rank])));
        assert.equal(m.deltaCritPct, expectedCritBonuses[rank]);
        assert.equal(m.targetResPct, expectedResPcts[rank]);
      }

      // +3 Resonance & +5 Ascended unlock gates
      assert.equal(m.resonanceUnlocked, rank >= 3, `${slotId} +${rank}: resonanceUnlocked`);
      assert.equal(m.ascendedUnlocked, rank === 5, `${slotId} +${rank}: ascendedUnlocked`);
      if (rank === 5) {
        assert.equal(m.capstoneName, AWAKENED_CAPSTONES.melee.name);
        assert.ok(
          m.milestoneCallout.includes(m.capstoneName),
          `${slotId} +5: milestoneCallout mentions capstone "${m.capstoneName}"`,
        );
      }

      // Deterministic re-evaluation check
      const m2 = forgePlannerModel({
        inv: fx.inv,
        stats: fx.stats,
        selectedSlot: slotId,
        targetRank: rank,
      });
      assert.equal(m2.targetAtk, m.targetAtk);
      assert.equal(m2.targetDef, m.targetDef);
      assert.equal(m2.targetCritPct, m.targetCritPct);
      assert.equal(m2.targetResPct, m.targetResPct);

      // Strict pixel-font safety on every display string
      assertAllDisplayStringsSafe(m, `forgePlannerModel(${slotId},+${rank})`);
    }
  }

  // 1b. Catalog inspection override on empty inventory (`solstice_halberd`, `cairn_melee_1`, `crucible_1`)
  const emptyInv = new Inventory();
  const catHalberd = forgePlannerModel({
    inv: emptyInv,
    selectedSlot: 'weapon',
    targetRank: 5,
    catalogKey: 'solstice_halberd',
  });
  assert.equal(catHalberd.activeSlot.itemKey, 'solstice_halberd');
  assert.equal(catHalberd.activeSlot.itemName, 'Solstice Halberd');
  assert.equal(catHalberd.activeSlot.equipped, false);
  assert.equal(catHalberd.currentRank, 0);
  assert.equal(catHalberd.targetAtk, Math.round(ITEMS.get('solstice_halberd')!.weapon!.dmg * 1.48));
  assert.equal(catHalberd.ascendedUnlocked, true);
  assert.equal(catHalberd.capstoneName, AWAKENED_CAPSTONES.melee.name);
  assertAllDisplayStringsSafe(catHalberd, 'forgePlannerModel(catalog:solstice_halberd)');

  const catCairnChest = forgePlannerModel({
    inv: emptyInv,
    selectedSlot: 'chest',
    targetRank: 4,
    catalogKey: 'cairn_melee_1',
  });
  assert.equal(catCairnChest.activeSlot.itemKey, 'cairn_melee_1');
  assert.equal(catCairnChest.activeSlot.equipped, false);
  assert.equal(catCairnChest.currentRank, 0);
  assert.equal(catCairnChest.resonanceUnlocked, true);
  assert.equal(catCairnChest.ascendedUnlocked, false);
  assertAllDisplayStringsSafe(catCairnChest, 'forgePlannerModel(catalog:cairn_melee_1)');

  const catCrucibleChest = forgePlannerModel({
    inv: emptyInv,
    selectedSlot: 'chest',
    targetRank: 5,
    catalogKey: 'crucible_1',
  });
  assert.equal(catCrucibleChest.activeSlot.itemKey, 'crucible_1');
  assert.equal(catCrucibleChest.activeSlot.itemName, 'Solar Crucible Plate');
  assert.equal(catCrucibleChest.activeSlot.equipped, false);
  assert.ok(catCrucibleChest.targetDef > catCrucibleChest.curDef, 'catalog chest armor scales DEF');
  assertAllDisplayStringsSafe(catCrucibleChest, 'forgePlannerModel(catalog:crucible_1)');

  // 1c. Magic & Ranged +5 Ascended capstone perk resolution
  const magicPlus5 = forgePlannerModel({
    inv: emptyInv,
    selectedSlot: 'weapon',
    targetRank: 5,
    catalogKey: 'nova_conduit',
  });
  assert.equal(magicPlus5.capstoneName, AWAKENED_CAPSTONES.magic.name);
  assert.ok(magicPlus5.milestoneCallout.includes(AWAKENED_CAPSTONES.magic.name));

  const rangedPlus5 = forgePlannerModel({
    inv: emptyInv,
    selectedSlot: 'weapon',
    targetRank: 5,
    catalogKey: 'comet_bow',
  });
  assert.equal(rangedPlus5.capstoneName, AWAKENED_CAPSTONES.ranged.name);
  assert.ok(rangedPlus5.milestoneCallout.includes(AWAKENED_CAPSTONES.ranged.name));

  // 1d. Catalyst aggregation vs owned bag counts (`inv.add(...)` flips met & allCatalystsMet false -> true)
  const matInv = new Inventory();
  matInv.slots[0] = { k: 'solstice_halberd', n: 1, t: 1 };
  matInv.sel = 0;

  const baseMode = forgePlannerModel({ inv: matInv, selectedSlot: 'weapon', targetRank: 0 });
  assert.equal(baseMode.catalystMode, 'base');
  assert.equal(baseMode.catalysts.length, 0);

  const reachedMode = forgePlannerModel({ inv: matInv, selectedSlot: 'weapon', targetRank: 1 });
  assert.equal(reachedMode.catalystMode, 'reached');

  const beforeMats = forgePlannerModel({ inv: matInv, selectedSlot: 'weapon', targetRank: 3 });
  assert.equal(beforeMats.catalystMode, 'upgrade');
  assert.ok(beforeMats.catalysts.length > 0, '+1 -> +3 requires catalysts from tiers 2 and 3');
  assert.equal(beforeMats.allCatalystsMet, false);
  for (const row of beforeMats.catalysts) {
    assert.equal(row.owned, 0);
    assert.equal(row.met, false);
    assert.ok(ITEMS.has(row.itemKey), `catalyst ${row.itemKey} exists in ITEMS`);
  }

  // Verify aggregated sum across tier 2 + tier 3
  const expectedTotals = new Map<string, number>();
  for (const lv of [2, 3]) {
    for (const [k, n] of TEMPER_TIERS[lv - 1].costs) {
      expectedTotals.set(k, (expectedTotals.get(k) ?? 0) + n);
    }
  }
  assert.equal(beforeMats.catalysts.length, expectedTotals.size);
  for (const row of beforeMats.catalysts) {
    assert.equal(row.required, expectedTotals.get(row.itemKey));
  }

  // Add each required catalyst to inventory and verify met flips false -> true
  for (const [k, n] of expectedTotals.entries()) {
    matInv.add({ k, n });
  }
  const afterMats = forgePlannerModel({ inv: matInv, selectedSlot: 'weapon', targetRank: 3 });
  assert.equal(afterMats.catalystMode, 'upgrade');
  assert.equal(afterMats.allCatalystsMet, true, 'allCatalystsMet flips true after adding required mats');
  for (const row of afterMats.catalysts) {
    assert.equal(row.owned, row.required);
    assert.equal(row.met, true, `catalyst ${row.itemKey} met flips true`);
    assert.equal(row.countText, `${row.required}/${row.required}`);
  }

  // 1e. Custom callbacks (`onSelectSlot` / `onSelectRank`)
  const cbLog: string[] = [];
  const customM = forgePlannerModel({
    inv: matInv,
    selectedSlot: 'weapon',
    targetRank: 2,
    onSelectSlot: (s) => cbLog.push(`slot:${s}`),
    onSelectRank: (r) => cbLog.push(`rank:${r}`),
  });
  customM.onSelectSlot('chest');
  customM.onSelectRank(5);
  assert.deepEqual(cbLog, ['slot:chest', 'rank:5']);

  // 1f. Store hooks (`setForgePlannerSlot`, `setForgePlannerRank`, `getForgePlannerState`, `getForgePlannerRev`, `resetForgePlannerState`)
  resetForgePlannerState();
  let rev = getForgePlannerRev();
  assert.deepEqual(getForgePlannerState(), { selectedSlot: 'weapon', targetRank: 3 });

  setForgePlannerSlot('weapon');
  assert.equal(getForgePlannerRev(), rev, 'setting identical slot is a no-op');
  setForgePlannerRank(3);
  assert.equal(getForgePlannerRev(), rev, 'setting identical rank is a no-op');

  setForgePlannerSlot('chest');
  assert.equal(getForgePlannerRev(), ++rev, 'setForgePlannerSlot bumps rev');
  assert.equal(getForgePlannerState().selectedSlot, 'chest');

  setForgePlannerRank(5);
  assert.equal(getForgePlannerRev(), ++rev, 'setForgePlannerRank bumps rev');
  assert.equal(getForgePlannerState().targetRank, 5);

  // Rank clamping (out-of-range high/low)
  setForgePlannerRank(99);
  assert.equal(getForgePlannerState().targetRank, 5);
  assert.equal(getForgePlannerRev(), rev, 'clamping to same rank is a no-op');
  setForgePlannerRank(-4);
  assert.equal(getForgePlannerRev(), ++rev, 'clamping negative to 0 bumps rev');
  assert.equal(getForgePlannerState().targetRank, 0);

  // Default store-backed callbacks via forgePlannerModel()
  const storeBacked = forgePlannerModel();
  assert.equal(storeBacked.selectedSlot, 'chest');
  assert.equal(storeBacked.targetRank, 0);
  storeBacked.onSelectSlot('legs');
  assert.equal(getForgePlannerRev(), ++rev, 'default onSelectSlot updates store');
  storeBacked.onSelectRank(4);
  assert.equal(getForgePlannerRev(), ++rev, 'default onSelectRank updates store');
  assert.deepEqual(getForgePlannerState(), { selectedSlot: 'legs', targetRank: 4 });

  resetForgePlannerState();
  assert.equal(getForgePlannerRev(), ++rev, 'resetForgePlannerState bumps rev when dirty');
  assert.deepEqual(getForgePlannerState(), { selectedSlot: 'weapon', targetRank: 3 });

  resetForgePlannerState();
  assert.equal(getForgePlannerRev(), rev, 'second resetForgePlannerState is idempotent');

  // 1g. Strict pixel-font safety on all Forge Planner ui-books tokens in both TEXT and SMALL
  const bookTokens = [
    'ui.books:fp_tab',
    'ui.books:fp_synergy_title',
    'ui.books:fp_slot.weapon',
    'ui.books:fp_slot.head',
    'ui.books:fp_slot.chest',
    'ui.books:fp_slot.legs',
    'ui.books:fp_slot_s.weapon',
    'ui.books:fp_slot_s.head',
    'ui.books:fp_slot_s.chest',
    'ui.books:fp_slot_s.legs',
    'ui.books:fp_rk.0',
    'ui.books:fp_rk.1',
    'ui.books:fp_rk.2',
    'ui.books:fp_rk.3',
    'ui.books:fp_rk.4',
    'ui.books:fp_rk.5',
    'ui.books:fp_equipped',
    'ui.books:fp_preview',
    'ui.books:fp_stat_atk',
    'ui.books:fp_stat_def',
    'ui.books:fp_stat_crit',
    'ui.books:fp_stat_res',
    'ui.books:fp_cat_head',
    'ui.books:fp_cat_ready',
    'ui.books:fp_cat_need',
    'ui.books:fp_cat_base',
    'ui.books:fp_cat_done',
    'ui.books:fp_ms_lock',
    'ui.books:fp_ms_res',
    'ui.books:fp_owned',
    'ui.books:fp_target',
    'ui.books:fp_role.offhand',
    'ui.books:fp_role.relic',
    'ui.books:fp_role.echo',
  ];
  for (const key of bookTokens) {
    const val = tx(key);
    assert.ok(val.length > 0, `token ${key} resolves non-empty`);
    assertForgePixelFontSafe(val, key, TEXT);
    assertForgePixelFontSafe(val, key, SMALL);
  }
});

// ============================================================================
// 2. MasterySynergyModel & Weapon Class Classification (All 5 Classes)
// ============================================================================

test('masterySynergyModel classifies all 5 weapon classes, returns 3 curated real-item synergy cards with Owned/Target badge toggling (0->1->2->3) & strict pixel-font safety', () => {
  assert.deepEqual([...WEAPON_SYNERGY_CLASSES], ['greatsword', 'halberd', 'staff', 'bow', 'blade']);

  const weaponSamples: readonly [WeaponSynergyClass, string][] = [
    ['greatsword', 'eclipse_cleaver'],
    ['halberd', 'solstice_halberd'],
    ['staff', 'nova_conduit'],
    ['bow', 'comet_bow'],
    ['blade', 'ashen_katana'],
  ];

  const ownedWord = tx('ui.books:fp_owned') || 'Owned';
  const targetWord = tx('ui.books:fp_target') || 'Target';

  for (const [expectedClass, weaponKey] of weaponSamples) {
    assert.ok(ITEMS.has(weaponKey), `sample weapon ${weaponKey} exists in ITEMS`);
    assert.equal(classifyWeaponClass(weaponKey), expectedClass, `classifyWeaponClass(${weaponKey})`);

    // 2a. Equipped real weapon on empty gear (0/3 Owned)
    const inv = new Inventory();
    inv.slots[0] = { k: weaponKey, n: 1 };
    inv.sel = 0;

    const m0: MasterySynergyModel = masterySynergyModel({ inv });
    assert.equal(m0.weaponClass, expectedClass);
    assert.equal(m0.weaponKey, weaponKey);
    assert.equal(m0.weaponName, ITEMS.get(weaponKey)!.name);
    assert.equal(m0.ownedCount, 0);
    assert.equal(m0.totalCount, 3);
    assert.equal(m0.pairings.length, 3);
    assert.deepEqual(
      m0.pairings.map((p) => p.role),
      ['offhand', 'relic', 'echo'],
      `${expectedClass}: pairing roles are [offhand, relic, echo]`,
    );
    for (const card of m0.pairings) {
      assert.ok(ITEMS.has(card.itemKey), `${expectedClass}/${card.role}: itemKey "${card.itemKey}" exists in ITEMS`);
      assert.ok(card.reason.length > 0, `${expectedClass}/${card.role}: non-empty tactical reasoning`);
      assert.equal(card.owned, false);
      assert.equal(card.statusLabel, targetWord);
    }
    assertAllDisplayStringsSafe(m0, `masterySynergyModel(${expectedClass},0/3)`);

    // 2b. Progressive Owned toggling 0 -> 1 -> 2 -> 3 across acc/slots (Inventory)
    const keys = m0.pairings.map((p) => p.itemKey);

    // 1/3 via acc (trinket slot)
    inv.acc[0] = { k: keys[0], n: 1 };
    const m1 = masterySynergyModel({ inv });
    assert.equal(m1.ownedCount, 1);
    assert.equal(m1.pairings[0].owned, true);
    assert.equal(m1.pairings[0].statusLabel, ownedWord);
    assert.equal(m1.pairings[1].owned, false);
    assert.equal(m1.pairings[1].statusLabel, targetWord);

    // 2/3 via bag/slots (inv.add)
    inv.add({ k: keys[1], n: 1 });
    const m2 = masterySynergyModel({ inv });
    assert.equal(m2.ownedCount, 2);
    assert.equal(m2.pairings[0].owned, true);
    assert.equal(m2.pairings[1].owned, true);
    assert.equal(m2.pairings[2].owned, false);

    // 3/3 via hotbar slot
    inv.slots[3] = { k: keys[2], n: 1 };
    const m3 = masterySynergyModel({ inv });
    assert.equal(m3.ownedCount, 3);
    assert.equal(m3.tallyText, tx('ui.books:fp_syn_tally', { have: 3, total: 3 }) || '3/3 Owned');
    for (const card of m3.pairings) {
      assert.equal(card.owned, true);
      assert.equal(card.statusLabel, ownedWord);
    }
    assertAllDisplayStringsSafe(m3, `masterySynergyModel(${expectedClass},3/3)`);

    // 2c. Also verify loose inventory shape with `trinkets`, `bag`, `hotbar` arrays (0 -> 1 -> 2 -> 3)
    const looseInv = {
      trinkets: [] as ({ k: string; n: number } | null)[],
      bag: [] as ({ k: string; n: number } | null)[],
      hotbar: [{ k: weaponKey, n: 1 }] as ({ k: string; n: number } | null)[],
      sel: 0,
    };
    assert.equal(masterySynergyModel({ inv: looseInv as unknown as Inventory }).ownedCount, 0);
    looseInv.trinkets.push({ k: keys[0], n: 1 });
    assert.equal(masterySynergyModel({ inv: looseInv as unknown as Inventory }).ownedCount, 1);
    looseInv.bag.push({ k: keys[1], n: 1 });
    assert.equal(masterySynergyModel({ inv: looseInv as unknown as Inventory }).ownedCount, 2);
    looseInv.hotbar.push({ k: keys[2], n: 1 });
    assert.equal(masterySynergyModel({ inv: looseInv as unknown as Inventory }).ownedCount, 3);

    // 2d. Explicit weaponClass override (independent of equipped weapon)
    const overrideM = masterySynergyModel({ weaponClass: expectedClass });
    assert.equal(overrideM.weaponClass, expectedClass);
    assert.equal(overrideM.pairings.length, 3);
    assert.deepEqual(
      overrideM.pairings.map((p) => p.itemKey),
      keys,
    );
    assertAllDisplayStringsSafe(overrideM, `masterySynergyModel(override:${expectedClass})`);
    assertForgePixelFontSafe(overrideM.weaponClassLabel, `cls.${expectedClass}`, SMALL);
    assertForgePixelFontSafe(overrideM.synergySummary, `sum.${expectedClass}`, SMALL);
  }
});

// ============================================================================
// Shared Journal Presets <-> Forge Interactive Harness for Tests 3 & 4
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

const PRESETS_WORDS: BuildPresetsWords = {
  crewTab: tx('ui.books:crew') || 'Crew',
  buildTab: tx('ui.books:bld_tab') || 'Build',
  presetsTab: tx('ui.books:bp_tab') || 'Presets',
  milestonesTab: tx('ui.books:ms_tab') || 'Feats',
  forgeTab: tx('ui.books:fp_tab') || 'Forge',
  telemetryTitle: tx('ui.books:bp_tel_title') || 'Combat Telemetry',
  saveBtn: tx('ui.books:bp_save') || 'Save',
  equipBtn: tx('ui.books:bp_equip') || 'Equip',
  activeBtn: tx('ui.books:bp_active') || 'Active',
  clearBtn: tx('ui.books:bp_clear') || 'Clear',
  resetBtn: tx('ui.books:bp_reset') || 'Reset Session',
  dpsLabel: tx('ui.books:bp_dps') || 'Rolling 10s DPS',
  peakHitLabel: tx('ui.books:bp_peak') || 'Peak Single Hit',
  sharesHead: tx('ui.books:bp_shares_head') || 'Damage Split',
};

const FORGE_WORDS: ForgePlannerWords = {
  crewTab: tx('ui.books:crew') || 'Crew',
  buildTab: tx('ui.books:bld_tab') || 'Build',
  presetsTab: tx('ui.books:bp_tab') || 'Presets',
  forgeTab: tx('ui.books:fp_tab') || 'Forge',
  synergyTitle: tx('ui.books:fp_synergy_title') || 'Mastery Synergy',
  catalystsHead: tx('ui.books:fp_cat_head') || 'Catalysts',
  readyTag: tx('ui.books:fp_cat_ready') || 'Ready',
  needTag: tx('ui.books:fp_cat_need') || 'Need Mats',
  equippedTag: tx('ui.books:fp_equipped') || 'Equipped',
  previewTag: tx('ui.books:fp_preview') || 'Preview',
  baseNote: tx('ui.books:fp_cat_base') || 'Base rank, no catalysts needed',
  reachedNote: tx('ui.books:fp_cat_done') || 'Current gear meets this rank',
};

function createInteractiveForgeJournal(opts: {
  crewMode: CrewMode;
  inv: Inventory;
  stats: PlayerStats;
  initialSlot?: ForgeSlotKey;
  initialRank?: ForgeRankKey;
  catalogKey?: string | null;
}) {
  const state = {
    crewMode: opts.crewMode,
    selectedPreset: 'vanguard' as BuildArchetypeKey,
    selectedSlot: (opts.initialSlot ?? 'weapon') as ForgeSlotKey,
    targetRank: (opts.initialRank ?? 5) as ForgeRankKey,
    catalogKey: (opts.catalogKey ?? null) as string | null,
  };

  const snap = snapshotLiveLoadout(opts.inv, opts.stats);
  let telState = createCombatTelemetryState();
  telState = recordCombatTelemetry(telState, {
    kind: 'hit',
    timeSec: 94,
    amount: 640,
    channel: 'physical',
    weaponKey: snap.weaponKey ?? 'eclipse_cleaver',
  });
  telState = recordCombatTelemetry(telState, {
    kind: 'hit',
    timeSec: 97,
    amount: 520,
    channel: 'ember',
  });
  telState = recordCombatTelemetry(telState, { kind: 'parry', timeSec: 98 });
  telState = recordCombatTelemetry(telState, { kind: 'stagger', timeSec: 99 });

  const buildView = (): JournalView => {
    const bpModel = buildPresetsModel({
      inv: opts.inv,
      stats: opts.stats,
      slots: { vanguard: snap, skirmisher: null, arcanist: null, nightstalker: null },
      activeSlotId: 'vanguard',
    });
    const telModel = combatTelemetryModel(telState, 100);

    const buildPresets: BuildPresetsSpreadView = {
      slots: bpModel.slots.map((s) => ({
        id: s.id,
        name: s.name,
        roleTag: s.roleTag,
        accent: s.accent,
        saved: s.saved,
        active: s.active,
        gearPower: s.gearPower,
        gearPowerText: s.saved ? `GP ${s.gearPower}` : '--',
        synergyBadge: s.synergyBadge,
        summaryLine: s.summaryLine,
        detailLine: s.detailLine,
      })),
      selectedSlotId: state.selectedPreset,
      telemetry: {
        dpsText: `${telModel.rollingDps.toFixed(1)}/s`,
        peakHitText: String(telModel.peakHit),
        parryLine: `Parry ${telModel.parries}`,
        staggerLine: `Stagger ${telModel.staggerBreaks}`,
        masteryLine: telModel.activeMastery,
        hasData: telModel.hasData,
        shares: telModel.shares.map((sh) => ({
          channel: sh.channel,
          label: sh.label,
          shortLabel: sh.shortLabel,
          damage: sh.damage,
          pct: sh.pct,
          accent: sh.accent,
        })),
      },
      words: PRESETS_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onBuildMode: () => {
        state.crewMode = 'build';
      },
      onMilestonesMode: () => {
        state.crewMode = 'milestones';
      },
      onForgeMode: () => {
        state.crewMode = 'forge';
      },
      onSelectSlot: (id) => {
        state.selectedPreset = id;
      },
      onSaveSlot() {},
      onEquipSlot() {},
      onClearSlot() {},
      onResetTelemetry() {},
    };

    const fp = forgePlannerModel({
      inv: opts.inv,
      stats: opts.stats,
      selectedSlot: state.selectedSlot,
      targetRank: state.targetRank,
      catalogKey: state.catalogKey,
      onSelectSlot: (slot) => {
        state.selectedSlot = slot;
      },
      onSelectRank: (rank) => {
        state.targetRank = rank;
      },
    });
    const syn = masterySynergyModel({
      inv: opts.inv,
      weaponKey: fp.slots[0]?.itemKey ?? null,
    });

    const forgePlanner: ForgePlannerSpreadView = {
      selectedSlot: fp.selectedSlot,
      slots: fp.slots.map((s) => ({
        id: s.id,
        label: s.label,
        shortLabel: s.shortLabel,
        itemName: s.itemName,
        currentRank: s.currentRank,
        equipped: s.equipped,
        accent: s.accent,
      })),
      targetRank: fp.targetRank,
      rankLabel: fp.rankLabel,
      rankTransitionText: `+${fp.currentRank} to +${fp.targetRank}`,
      statBars: fp.statBars.map((b) => ({
        key: b.key,
        label: b.label,
        currentText: b.currentText,
        targetText: b.targetText,
        deltaText: b.deltaText,
        currentFrac: b.currentFrac,
        targetFrac: b.targetFrac,
        positive: b.deltaValue > 0,
        accent: b.accent,
      })),
      catalystMode: fp.catalystMode,
      catalysts: fp.catalysts.map((c) => ({
        itemKey: c.itemKey,
        name: c.name,
        countText: c.countText,
        met: c.met,
      })),
      allCatalystsMet: fp.allCatalystsMet,
      resonanceUnlocked: fp.resonanceUnlocked,
      ascendedUnlocked: fp.ascendedUnlocked,
      milestoneCallout: fp.milestoneCallout,
      synergy: {
        weaponClassLabel: syn.weaponClassLabel,
        weaponName: syn.weaponName,
        capstoneTag: tx('ui.books:fp_cap_tag', { perk: syn.capstoneName }) || `+5 ${syn.capstoneName}`,
        tallyText: syn.tallyText,
        ownedCount: syn.ownedCount,
        totalCount: syn.totalCount,
        summary: syn.synergySummary,
        pairings: syn.pairings.map((p) => ({
          id: p.id,
          role: p.role,
          roleLabel: p.roleLabel,
          itemName: p.itemName,
          reason: p.reason,
          owned: p.owned,
          statusLabel: p.statusLabel,
          accent: p.accent,
        })),
      },
      words: FORGE_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onBuildMode: () => {
        state.crewMode = 'build';
      },
      onPresetsMode: () => {
        state.crewMode = 'presets';
      },
      onSelectSlot: (slot) => fp.onSelectSlot(slot),
      onSelectRank: (rank) => fp.onSelectRank(rank),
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
      crew: [],
      member: 0,
      crewMode: state.crewMode,
      onCrewMode: (m) => {
        state.crewMode = m;
      },
      buildPresets,
      forgePlanner,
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
// 3. Interactive Journal Presets <-> Forge Spread & Layout Audit (4 Viewports)
// ============================================================================

test('Journal Presets <-> Forge spread switches modes, clicks all 4 slots & all 6 ranks, runs keyboard nav (0..5, Arrows) & round-trips pills with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof buildPresetsPages, 'function');
  assert.equal(typeof forgePlannerPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const fx = makeEndgameForgeFixture();
    const harness = createInteractiveForgeJournal({
      crewMode: 'presets',
      inv: fx.inv,
      stats: fx.stats,
      initialSlot: 'weapon',
      initialRank: 5,
    });

    // 1. Render crewMode: 'presets' with 4-pill header (CREW | BUILD | PRESETS | FORGE) & click bp.mode.forge
    const bpAudit = auditBookSpread(harness.buildView(), ui, w, h, `bp-4pill/${w}x${h}`, violations);
    for (const pillId of ['bp.mode.crew', 'bp.mode.build', 'bp.mode.presets', 'bp.mode.forge']) {
      assert.ok(
        bpAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Presets header mounts ${pillId}`,
      );
    }
    activateNode(bpAudit.nodes.find((n) => n.id === 'bp.mode.forge')!.node);
    assert.equal(harness.state.crewMode, 'forge', `${w}x${h}: clicking bp.mode.forge enters forge mode`);

    // 2. Render crewMode: 'forge' and verify all required node IDs exist
    const fpInit = auditBookSpread(harness.buildView(), ui, w, h, `fp-init/${w}x${h}`, violations);
    const requiredIds = [
      'fp.mode.crew',
      'fp.mode.build',
      'fp.mode.presets',
      'fp.mode.forge',
      'fp.slot.weapon',
      'fp.slot.head',
      'fp.slot.chest',
      'fp.slot.legs',
      'fp.item.card',
      'fp.rank.0',
      'fp.rank.1',
      'fp.rank.2',
      'fp.rank.3',
      'fp.rank.4',
      'fp.rank.5',
      'fp.stat.0',
      'fp.stat.1',
      'fp.stat.2',
      'fp.cat.head',
      'fp.cat.0',
      'fp.milestone',
      'fp.syn.head',
      'fp.syn.0',
      'fp.syn.1',
      'fp.syn.2',
      'fp.syn.foot',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        fpInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Forge spread mounts required node "${reqId}"`,
      );
    }

    // 3. Round-trip mode pills (fp.mode.crew, fp.mode.build, fp.mode.presets)
    activateNode(fpInit.nodes.find((n) => n.id === 'fp.mode.crew')!.node);
    assert.equal(harness.state.crewMode, 'crew');
    activateNode(fpInit.nodes.find((n) => n.id === 'fp.mode.build')!.node);
    assert.equal(harness.state.crewMode, 'build');
    activateNode(fpInit.nodes.find((n) => n.id === 'fp.mode.presets')!.node);
    assert.equal(harness.state.crewMode, 'presets');
    harness.state.crewMode = 'forge';

    // 4. Click every slot chip (fp.slot.weapon/head/chest/legs) and audit each state
    for (const slotId of FORGE_SLOT_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `fp-pre-slot-${slotId}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `fp.slot.${slotId}`);
      assert.ok(chip, `${w}x${h}: slot chip fp.slot.${slotId} present`);
      activateNode(chip.node);
      assert.equal(harness.state.selectedSlot, slotId, `${w}x${h}: clicking fp.slot.${slotId} selects it`);
      auditBookSpread(harness.buildView(), ui, w, h, `fp-slot-${slotId}/${w}x${h}`, violations);
    }
    harness.state.selectedSlot = 'weapon';

    // 5. Click every rank chip (fp.rank.0..5) and audit each state
    for (const rk of FORGE_RANK_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `fp-pre-rk-${rk}/${w}x${h}`, violations);
      const chip = pre.nodes.find((n) => n.id === `fp.rank.${rk}`);
      assert.ok(chip, `${w}x${h}: rank chip fp.rank.${rk} present`);
      activateNode(chip.node);
      assert.equal(harness.state.targetRank, rk, `${w}x${h}: clicking fp.rank.${rk} selects +${rk}`);
      auditBookSpread(harness.buildView(), ui, w, h, `fp-rk-${rk}/${w}x${h}`, violations);
    }

    // 6. Keyboard navigation ('0'..'5' for ranks, ArrowLeft/ArrowRight for ranks, ArrowUp/ArrowDown for slots)
    for (const rk of FORGE_RANK_KEYS) {
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `fp-k-${rk}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(String(rk)));
      assert.equal(harness.state.targetRank, rk, `${w}x${h}: key "${rk}" selects rank +${rk}`);
    }

    // ArrowRight wraps +5 -> +0, ArrowLeft wraps +0 -> +5, ArrowLeft steps +5 -> +4
    harness.state.targetRank = 5;
    const kR = auditBookSpread(harness.buildView(), ui, w, h, `fp-k-right/${w}x${h}`, violations);
    kR.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.targetRank, 0, `${w}x${h}: ArrowRight wraps +5 -> +0`);

    const kL1 = auditBookSpread(harness.buildView(), ui, w, h, `fp-k-left1/${w}x${h}`, violations);
    kL1.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.targetRank, 5, `${w}x${h}: ArrowLeft wraps +0 -> +5`);

    const kL2 = auditBookSpread(harness.buildView(), ui, w, h, `fp-k-left2/${w}x${h}`, violations);
    kL2.screen.on?.key?.(keyEv('ArrowLeft'));
    assert.equal(harness.state.targetRank, 4, `${w}x${h}: ArrowLeft steps +5 -> +4`);

    // ArrowDown / ArrowUp steps slots: weapon -> head -> weapon
    harness.state.selectedSlot = 'weapon';
    const kDn = auditBookSpread(harness.buildView(), ui, w, h, `fp-k-dn/${w}x${h}`, violations);
    kDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSlot, 'head', `${w}x${h}: ArrowDown moves weapon -> head`);

    const kUp = auditBookSpread(harness.buildView(), ui, w, h, `fp-k-up/${w}x${h}`, violations);
    kUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSlot, 'weapon', `${w}x${h}: ArrowUp moves head -> weapon`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Presets <-> Forge layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame (+5 Star-Forged, 3/3 Owned Synergy, All Catalysts Ready) &
//    Starter (+0/+2 Missing Mats, 0/3 Target Synergy, Armor Chest Preview) Audit
// ============================================================================

test('Endgame (+5 Star-Forged, 3/3 Owned Synergy, Catalysts Ready) and Starter (+0/+2 Missing Mats, 0/3 Target Synergy, Armor Chest Preview) render with ZERO overlaps, bounds violations, pill/chip ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Endgame: eclipse_cleaver +1 -> +5 Star-Forged, 3/3 Owned Synergy, All Catalysts Ready
    const egFx = makeEndgameForgeFixture();
    const egHarness = createInteractiveForgeJournal({
      crewMode: 'forge',
      inv: egFx.inv,
      stats: egFx.stats,
      initialSlot: 'weapon',
      initialRank: 5,
    });
    const egView = egHarness.buildView();
    assert.equal(egView.forgePlanner!.targetRank, 5);
    assert.equal(egView.forgePlanner!.allCatalystsMet, true);
    assert.equal(egView.forgePlanner!.ascendedUnlocked, true);
    assert.equal(egView.forgePlanner!.synergy.ownedCount, 3);
    assert.equal(egView.forgePlanner!.synergy.totalCount, 3);
    auditBookSpread(egView, ui, w, h, `endgame-starforged/${w}x${h}`, violations);

    // Audit endgame across all 4 slots
    for (const slotId of FORGE_SLOT_KEYS) {
      egHarness.state.selectedSlot = slotId;
      auditBookSpread(egHarness.buildView(), ui, w, h, `endgame-${slotId}/${w}x${h}`, violations);
    }

    // 4b. Starter Staff: +0 -> +2 Missing Mats, 0/3 Target Synergy
    const stFx = makeStarterStaffFixture(0);
    const stHarness = createInteractiveForgeJournal({
      crewMode: 'forge',
      inv: stFx.inv,
      stats: stFx.stats,
      initialSlot: 'weapon',
      initialRank: 2,
    });
    const st2View = stHarness.buildView();
    assert.equal(st2View.forgePlanner!.targetRank, 2);
    assert.equal(st2View.forgePlanner!.catalystMode, 'upgrade');
    assert.equal(st2View.forgePlanner!.allCatalystsMet, false);
    assert.equal(st2View.forgePlanner!.resonanceUnlocked, false);
    assert.equal(st2View.forgePlanner!.synergy.ownedCount, 0);
    auditBookSpread(st2View, ui, w, h, `starter-plus2-missing/${w}x${h}`, violations);

    // 4c. Starter Staff +0 Base (empty catalyst note state)
    stHarness.state.targetRank = 0;
    const st0View = stHarness.buildView();
    assert.equal(st0View.forgePlanner!.catalystMode, 'base');
    const st0Audit = auditBookSpread(st0View, ui, w, h, `starter-plus0-base/${w}x${h}`, violations);
    assert.ok(
      st0Audit.nodes.some((n) => n.id === 'fp.cat.empty'),
      `${w}x${h}: +0 base rank renders fp.cat.empty note box`,
    );

    // 4d. Starter Armor Chest Preview (empty inventory, catalogKey: 'crucible_1', +5 Preview)
    const emptyInv = new Inventory();
    const emptyStats = new PlayerStats();
    const chestHarness = createInteractiveForgeJournal({
      crewMode: 'forge',
      inv: emptyInv,
      stats: emptyStats,
      initialSlot: 'chest',
      initialRank: 5,
      catalogKey: 'crucible_1',
    });
    const chestView = chestHarness.buildView();
    const chestSlot = chestView.forgePlanner!.slots.find((s) => s.id === 'chest')!;
    assert.equal(chestSlot.equipped, false);
    assert.equal(chestSlot.itemName, 'Solar Crucible Plate');
    assert.equal(chestView.forgePlanner!.synergy.ownedCount, 0);
    auditBookSpread(chestView, ui, w, h, `starter-chest-preview/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Forge Planner layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
