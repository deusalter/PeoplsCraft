// Milestone C17 QA Tests:
// 1. BuildPresetsModel (4 archetype slots: vanguard, skirmisher, arcanist, nightstalker;
//    snapshotLiveLoadout capturing weapon+temper, offhand, armor set, wing tier, echo & relics;
//    deterministic computeGearPower scaling empty -> starter -> midgame -> endgame;
//    onSaveSlot/onEquipSlot/onClearSlot custom & store-backed hooks, monotonic getBuildPresetsRev,
//    resetBuildPresetsState, and strict pixel-font safety: ASCII + Ā ā ī ū, zero ś/#/°/emoji/tofu).
// 2. CombatTelemetryModel & recordCombatTelemetry Pure Reducer (pure immutability, peak single hit,
//    rolling 10s DPS window excluding hits > 10s old, Perfect Parries & Stagger Breaks counters,
//    active weapon mastery label, 4 elemental/physical damage share bars summing to 100% when > 0
//    and 0% when empty/reset, telemetry store helpers & rev increments).
// 3. Interactive Journal Build <-> Presets Spread Audit across 320x240, 400x240, 427x240, 480x270:
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, crewMode: 'build' (4-pill header bld.mode.presets)
//    <-> crewMode: 'presets' (bp.mode.*), all 4 archetype cards (bp.slot.*), bp.btn.save/equip/clear/reset,
//    keyboard nav (1..4, ArrowUp/ArrowDown), zero overlaps, zero bounds violations, zero pill ellipsis, zero tofu.
// 4. Endgame & Starter Combat Telemetry Layout Audit across 320x240, 400x240, 427x240, 480x270:
//    full endgame (4 saved high-GP slots + 4-channel active telemetry) and starter (1 saved slot +
//    empty telemetry + disabled equip/clear on empty slots), zero overlaps, zero bounds violations,
//    zero pill ellipsis, and zero tofu.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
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
  BUILD_ARCHETYPE_KEYS,
  type BuildArchetypeKey,
  type BuildPresetsSpreadView,
  type BuildPresetsWords,
  DAMAGE_CHANNEL_KEYS,
  buildPresetsPages,
} from '../../src/ui/kit/screens/books/builds';
import {
  type CrewMode,
  type JournalView,
  type JournalWords,
  SECTIONS,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  type LoadoutSpreadView,
  type LoadoutSpreadWords,
} from '../../src/ui/kit/screens/books/loadout';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  BUILD_ARCHETYPE_IDS,
  type BuildArchetypeId,
  type BuildPresetSnapshot,
  type BuildPresetsModel,
  type CombatTelemetryModel,
  type CombatTelemetryState,
  DAMAGE_CHANNELS,
  buildPresetsModel,
  clearBuildPresetSlot,
  combatTelemetryModel,
  computeGearPower,
  createCombatTelemetryState,
  equipBuildPresetSlot,
  getBuildPresetsRev,
  getBuildPresetsState,
  getCombatTelemetryState,
  pushCombatTelemetry,
  recordCombatTelemetry,
  resetBuildPresetsState,
  resetCombatTelemetryState,
  saveBuildPresetSlot,
  snapshotLiveLoadout,
} from '../../src/ui/models/buildPresets';
import { loadoutStatsModel } from '../../src/ui/models/loadoutStats';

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
 * Strict pixel-font safety check for Build Presets & Combat Telemetry display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero #, zero °, zero …, zero ·, zero emoji, zero tofu.
 */
function assertBuildPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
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
  'activeSlotId',
  'weaponKey',
  'offhandKey',
  'wingKey',
  'echoKey',
  'accent',
  'channel',
  'activeWeaponKey',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertBuildPixelFontSafe(value, path, TEXT);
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
    // Check ZERO pill ellipsis on mode tabs & action buttons
    if (
      (activeNodeId.startsWith('bp.mode.') ||
        activeNodeId.startsWith('bld.mode.') ||
        activeNodeId.startsWith('bp.btn.')) &&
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

// ---- Fixture Builders for Starter, Mid-Game, and 4 Endgame Archetypes ----

function makeLoadoutFixture(kind: 'starter' | 'midgame' | BuildArchetypeId): {
  inv: Inventory;
  stats: PlayerStats;
} {
  const inv = new Inventory();
  const stats = new PlayerStats();

  if (kind === 'starter') {
    inv.slots[0] = { k: 'iron_sword', n: 1 };
    inv.sel = 0;
    inv.armor = [{ k: 'hide_0', n: 1 }, { k: 'hide_1', n: 1 }, { k: 'hide_2', n: 1 }];
    stats.level = 4;
  } else if (kind === 'midgame') {
    inv.slots[0] = { k: 'ward_aegis_blade', n: 1, t: 2 };
    inv.sel = 0;
    inv.armor = [
      { k: 'cinder_melee_0', n: 1 },
      { k: 'cinder_melee_1', n: 1 },
      { k: 'cinder_melee_2', n: 1 },
    ];
    inv.acc = [
      { k: 'sporeveil_wings', n: 1 },
      { k: 'wisp_lantern_echo', n: 1 },
      { k: 'wardens_aegis', n: 1 },
      null,
      null,
    ];
    stats.level = 16;
  } else if (kind === 'vanguard') {
    inv.slots[0] = { k: 'crucible_maul', n: 1, t: 5 };
    inv.sel = 0;
    inv.armor = [{ k: 'crucible_0', n: 1 }, { k: 'crucible_1', n: 1 }, { k: 'crucible_2', n: 1 }];
    inv.acc = [
      { k: 'solar_cairn_wings', n: 1 },
      { k: 'prism_seraph_echo', n: 1 },
      { k: 'wardens_aegis', n: 1 },
      { k: 'sun_sigil', n: 1 },
      { k: 'seam_heart', n: 1 },
    ];
    stats.level = 30;
  } else if (kind === 'skirmisher') {
    inv.slots[0] = { k: 'seraph_prismbow', n: 1, t: 4 };
    inv.sel = 0;
    inv.armor = [{ k: 'skydancer_0', n: 1 }, { k: 'skydancer_1', n: 1 }, { k: 'skydancer_2', n: 1 }];
    inv.acc = [
      { k: 'prismglass_wings', n: 1 },
      { k: 'storm_owl_echo', n: 1 },
      { k: 'wind_band', n: 1 },
      { k: 'storm_capacitor', n: 1 },
      { k: 'eclipse_veil', n: 1 },
    ];
    stats.level = 30;
  } else if (kind === 'arcanist') {
    inv.slots[0] = { k: 'night_tear_orb', n: 1, t: 5 };
    inv.slots[1] = { k: 'astral_codex', n: 1, t: 3 };
    inv.sel = 0;
    inv.armor = [
      { k: 'stormcaller_0', n: 1 },
      { k: 'stormcaller_1', n: 1 },
      { k: 'stormcaller_2', n: 1 },
    ];
    inv.acc = [
      { k: 'stormplume_wings', n: 1 },
      { k: 'spore_sprite_echo', n: 1 },
      { k: 'frost_lens', n: 1 },
      { k: 'prism_core', n: 1 },
      { k: 'rift_compass', n: 1 },
    ];
    stats.level = 30;
  } else {
    // nightstalker
    inv.slots[0] = { k: 'nightlord_greatsword', n: 1, t: 5 };
    inv.sel = 0;
    inv.armor = [{ k: 'duelist_0', n: 1 }, { k: 'duelist_1', n: 1 }, { k: 'duelist_2', n: 1 }];
    inv.acc = [
      { k: 'solar_cairn_wings', n: 1 },
      { k: 'cleft_moon_echo', n: 1 },
      { k: 'nightlord_signet', n: 1 },
      { k: 'blood_chalice', n: 1 },
      { k: 'vampire_fang', n: 1 },
    ];
    stats.level = 30;
  }

  inv.touch();
  stats.sync(inv);
  return { inv, stats };
}

function makeEndgameSlots(): Record<BuildArchetypeId, BuildPresetSnapshot> {
  return {
    vanguard: (() => {
      const f = makeLoadoutFixture('vanguard');
      return snapshotLiveLoadout(f.inv, f.stats);
    })(),
    skirmisher: (() => {
      const f = makeLoadoutFixture('skirmisher');
      return snapshotLiveLoadout(f.inv, f.stats);
    })(),
    arcanist: (() => {
      const f = makeLoadoutFixture('arcanist');
      return snapshotLiveLoadout(f.inv, f.stats);
    })(),
    nightstalker: (() => {
      const f = makeLoadoutFixture('nightstalker');
      return snapshotLiveLoadout(f.inv, f.stats);
    })(),
  };
}

function makeActiveTelemetryState(): { state: CombatTelemetryState; nowSec: number } {
  let s = createCombatTelemetryState();
  // Stale hit 25s ago -> counted in totalDamage/peak/shares, excluded from rolling 10s DPS
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 75,
    amount: 420,
    channel: 'physical',
    weaponKey: 'nightlord_greatsword',
    masteryLabel: 'Greatsword Mastery V',
  });
  // Active 10s window hits around nowSec = 100
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 92,
    amount: 640,
    channel: 'physical',
    weaponKey: 'nightlord_greatsword',
    masteryLabel: 'Greatsword Mastery V',
  });
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 94.5,
    amount: 510,
    channel: 'ember',
  });
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 96,
    amount: 390,
    channel: 'storm',
  });
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 98.2,
    amount: 1280,
    channel: 'frost_rift',
  });
  s = recordCombatTelemetry(s, { kind: 'parry', timeSec: 95 });
  s = recordCombatTelemetry(s, { kind: 'parry', timeSec: 97 });
  s = recordCombatTelemetry(s, { kind: 'parry', timeSec: 99 });
  s = recordCombatTelemetry(s, { kind: 'stagger', timeSec: 98.5 });
  s = recordCombatTelemetry(s, { kind: 'stagger', timeSec: 99.4 });
  return { state: s, nowSec: 100 };
}

// ============================================================================
// 1. BuildPresetsModel (4 Archetypes, Gear Power, Snapshot & Store Hooks)
// ============================================================================

test('buildPresetsModel snapshots live gear, scales deterministic gearPower, manages 4 archetype slots & Save/Equip/Clear store hooks with strict pixel-font safety', () => {
  resetBuildPresetsState();
  resetCombatTelemetryState();

  assert.deepEqual([...BUILD_ARCHETYPE_IDS], ['vanguard', 'skirmisher', 'arcanist', 'nightstalker']);
  assert.deepEqual([...BUILD_ARCHETYPE_KEYS], [...BUILD_ARCHETYPE_IDS]);

  // 1a. Empty snapshot baseline & computeGearPower(null) === 0
  const emptySnap = snapshotLiveLoadout(null, null);
  assert.equal(emptySnap.weaponKey, null);
  assert.equal(emptySnap.weaponTemper, 0);
  assert.equal(emptySnap.offhandKey, null);
  assert.equal(emptySnap.armorPieces, 0);
  assert.equal(emptySnap.wingKey, null);
  assert.equal(emptySnap.wingTier, 0);
  assert.equal(emptySnap.echoKey, null);
  assert.equal(emptySnap.relicCount, 0);
  assert.equal(computeGearPower(null), 0, 'null snapshot yields 0 gear power');
  assert.equal(computeGearPower(emptySnap), 0, 'empty snapshot yields 0 gear power');

  // 1b. Snapshot starter, midgame, and all 4 endgame archetypes
  const starterFx = makeLoadoutFixture('starter');
  const midFx = makeLoadoutFixture('midgame');
  const vanFx = makeLoadoutFixture('vanguard');
  const skrFx = makeLoadoutFixture('skirmisher');
  const arcFx = makeLoadoutFixture('arcanist');
  const ngtFx = makeLoadoutFixture('nightstalker');

  const starterSnap = snapshotLiveLoadout(starterFx.inv, starterFx.stats);
  const midSnap = snapshotLiveLoadout(midFx.inv, midFx.stats);
  const vanSnap = snapshotLiveLoadout(vanFx.inv, vanFx.stats);
  const skrSnap = snapshotLiveLoadout(skrFx.inv, skrFx.stats);
  const arcSnap = snapshotLiveLoadout(arcFx.inv, arcFx.stats);
  const ngtSnap = snapshotLiveLoadout(ngtFx.inv, ngtFx.stats);

  // Verify Vanguard snapshot fields: weapon +5, offhand shield, 3/3 Crucible armor, T6 wings, echo, 5 relics
  assert.equal(vanSnap.weaponKey, 'crucible_maul');
  assert.equal(vanSnap.weaponTemper, 5);
  assert.equal(vanSnap.offhandKey, 'wardens_aegis');
  assert.equal(vanSnap.armorPieces, 3);
  assert.equal(vanSnap.wingKey, 'solar_cairn_wings');
  assert.equal(vanSnap.wingTier, 6);
  assert.equal(vanSnap.echoKey, 'prism_seraph_echo');
  assert.equal(vanSnap.relicCount, 5);
  assert.ok(vanSnap.relicSummary.length > 0);

  // Verify Arcanist captures grimoire offhand from hotbar
  assert.equal(arcSnap.weaponKey, 'night_tear_orb');
  assert.equal(arcSnap.weaponTemper, 5);
  assert.equal(arcSnap.offhandKey, 'astral_codex');
  assert.equal(arcSnap.armorPieces, 3);
  assert.equal(arcSnap.wingKey, 'stormplume_wings');
  assert.equal(arcSnap.wingTier, 4);
  assert.equal(arcSnap.echoKey, 'spore_sprite_echo');
  assert.equal(arcSnap.relicCount, 5);

  // Verify Nightstalker captures T5 echo + T6 wings + +5 weapon + 3/3 armor
  assert.equal(ngtSnap.weaponKey, 'nightlord_greatsword');
  assert.equal(ngtSnap.weaponTemper, 5);
  assert.equal(ngtSnap.armorPieces, 3);
  assert.equal(ngtSnap.wingTier, 6);
  assert.equal(ngtSnap.echoKey, 'cleft_moon_echo');

  // 1c. Deterministic Gear Power scaling: 0 < starter < midgame < endgame <= 999
  const gpStarter = computeGearPower(starterSnap);
  const gpMid = computeGearPower(midSnap);
  const gpVan = computeGearPower(vanSnap);
  const gpSkr = computeGearPower(skrSnap);
  const gpArc = computeGearPower(arcSnap);
  const gpNgt = computeGearPower(ngtSnap);

  assert.equal(computeGearPower(vanSnap), gpVan, 'computeGearPower is deterministic');
  assert.ok(gpStarter > 0, `starter GP (${gpStarter}) > 0`);
  assert.ok(gpMid > gpStarter, `midgame GP (${gpMid}) > starter GP (${gpStarter})`);
  assert.ok(gpVan > gpMid && gpVan <= 999, `vanguard endgame GP (${gpVan}) > midgame (${gpMid}) and <= 999`);
  assert.ok(gpSkr > gpMid && gpSkr <= 999, `skirmisher endgame GP (${gpSkr}) > midgame (${gpMid})`);
  assert.ok(gpArc > gpMid && gpArc <= 999, `arcanist endgame GP (${gpArc}) > midgame (${gpMid})`);
  assert.ok(gpNgt > gpMid && gpNgt <= 999, `nightstalker endgame GP (${gpNgt}) > midgame (${gpMid})`);

  // 1d. Custom callbacks on buildPresetsModel
  const calls: string[] = [];
  const customModel: BuildPresetsModel = buildPresetsModel({
    inv: vanFx.inv,
    stats: vanFx.stats,
    slots: { vanguard: vanSnap, skirmisher: skrSnap, arcanist: null, nightstalker: ngtSnap },
    activeSlotId: 'vanguard',
    onSaveSlot: (id) => calls.push(`save:${id}`),
    onEquipSlot: (id) => calls.push(`equip:${id}`),
    onClearSlot: (id) => calls.push(`clear:${id}`),
  });
  assert.equal(customModel.slots.length, 4);
  assert.equal(customModel.savedCount, 3);
  assert.equal(customModel.activeSlotId, 'vanguard');
  assert.equal(customModel.liveGearPower, gpVan);
  assert.equal(customModel.slots[0].id, 'vanguard');
  assert.equal(customModel.slots[0].saved, true);
  assert.equal(customModel.slots[0].active, true);
  assert.equal(customModel.slots[0].gearPower, gpVan);
  assert.equal(customModel.slots[2].id, 'arcanist');
  assert.equal(customModel.slots[2].saved, false);
  assert.equal(customModel.slots[2].active, false);
  assert.equal(customModel.slots[2].gearPower, 0);

  customModel.onSaveSlot('arcanist');
  customModel.onEquipSlot('nightstalker');
  customModel.onClearSlot('skirmisher');
  assert.deepEqual(calls, ['save:arcanist', 'equip:nightstalker', 'clear:skirmisher']);

  // 1e. Store helpers + monotonic getBuildPresetsRev() + resetBuildPresetsState()
  let rev = getBuildPresetsRev();
  assert.equal(equipBuildPresetSlot('vanguard'), false, 'cannot equip empty slot');
  assert.equal(getBuildPresetsRev(), rev, 'failed equip does not bump rev');

  saveBuildPresetSlot('vanguard', vanSnap);
  assert.equal(getBuildPresetsRev(), ++rev, 'saveBuildPresetSlot bumps rev');
  assert.equal(getBuildPresetsState().slots.vanguard?.weaponKey, 'crucible_maul');

  assert.equal(equipBuildPresetSlot('vanguard'), true, 'equipping saved vanguard returns true');
  assert.equal(getBuildPresetsRev(), ++rev, 'equipBuildPresetSlot bumps rev');
  assert.equal(getBuildPresetsState().activeSlotId, 'vanguard');

  assert.equal(equipBuildPresetSlot('vanguard'), true, 're-equipping same active slot is idempotent');
  assert.equal(getBuildPresetsRev(), rev, 're-equipping active slot does not bump rev');

  // Default store-backed hooks via buildPresetsModel
  const storeBacked = buildPresetsModel({ inv: ngtFx.inv, stats: ngtFx.stats });
  storeBacked.onSaveSlot('nightstalker');
  assert.equal(getBuildPresetsRev(), ++rev, 'default onSaveSlot bumps rev');
  assert.equal(getBuildPresetsState().slots.nightstalker?.weaponKey, 'nightlord_greatsword');

  storeBacked.onEquipSlot('nightstalker');
  assert.equal(getBuildPresetsRev(), ++rev, 'default onEquipSlot bumps rev');
  assert.equal(getBuildPresetsState().activeSlotId, 'nightstalker');

  storeBacked.onClearSlot('nightstalker');
  assert.equal(getBuildPresetsRev(), ++rev, 'default onClearSlot bumps rev');
  assert.equal(getBuildPresetsState().slots.nightstalker, null);
  assert.equal(getBuildPresetsState().activeSlotId, null, 'clearing active slot clears activeSlotId');

  // Clearing already-empty slot is a no-op
  clearBuildPresetSlot('nightstalker');
  assert.equal(getBuildPresetsRev(), rev, 'clearing already-empty slot does not bump rev');

  // resetBuildPresetsState clears remaining slots and bumps rev once
  resetBuildPresetsState();
  assert.equal(getBuildPresetsRev(), ++rev, 'resetBuildPresetsState bumps rev when dirty');
  assert.equal(getBuildPresetsState().activeSlotId, null);
  for (const id of BUILD_ARCHETYPE_IDS) {
    assert.equal(getBuildPresetsState().slots[id], null, `slot "${id}" cleared on reset`);
  }
  resetBuildPresetsState();
  assert.equal(getBuildPresetsRev(), rev, 'second resetBuildPresetsState is idempotent');

  // 1f. Strict pixel-font safety across full 4-slot endgame model & empty starter model
  const endgameModel = buildPresetsModel({
    inv: vanFx.inv,
    stats: vanFx.stats,
    slots: {
      vanguard: vanSnap,
      skirmisher: skrSnap,
      arcanist: arcSnap,
      nightstalker: ngtSnap,
    },
    activeSlotId: 'nightstalker',
  });
  assertAllDisplayStringsSafe(endgameModel, 'buildPresetsModel(endgame)');
  for (const s of endgameModel.slots) {
    assertBuildPixelFontSafe(s.name, `slot.${s.id}.name`, SMALL);
    assertBuildPixelFontSafe(s.roleTag, `slot.${s.id}.roleTag`, SMALL);
    assertBuildPixelFontSafe(s.synergyBadge, `slot.${s.id}.synergyBadge`, SMALL);
  }
  const emptyModel = buildPresetsModel({ inv: null, stats: null, slots: {} });
  assertAllDisplayStringsSafe(emptyModel, 'buildPresetsModel(empty)');
});

// ============================================================================
// 2. CombatTelemetryModel & recordCombatTelemetry Pure Reducer
// ============================================================================

test('recordCombatTelemetry & combatTelemetryModel enforce pure immutability, peak hit, 10s rolling DPS window, parry/stagger counters, weapon mastery & 100%/0% damage share bars', () => {
  resetCombatTelemetryState();

  assert.deepEqual([...DAMAGE_CHANNELS], ['physical', 'ember', 'storm', 'frost_rift']);
  assert.deepEqual([...DAMAGE_CHANNEL_KEYS], [...DAMAGE_CHANNELS]);

  // 2a. Empty initial telemetry state & 0% shares
  const s0 = createCombatTelemetryState();
  const emptyModel: CombatTelemetryModel = combatTelemetryModel(s0, 50);
  assert.equal(emptyModel.hasData, false);
  assert.equal(emptyModel.peakHit, 0);
  assert.equal(emptyModel.rollingDps, 0);
  assert.equal(emptyModel.totalDamage, 0);
  assert.equal(emptyModel.parries, 0);
  assert.equal(emptyModel.staggerBreaks, 0);
  assert.equal(emptyModel.activeMastery, tx('ui.books:bp_no_mastery') || 'Unarmed');
  assert.equal(emptyModel.shares.length, 4);
  assert.deepEqual(
    emptyModel.shares.map((sh) => sh.pct),
    [0, 0, 0, 0],
    'empty telemetry reports 0% across all 4 damage channels',
  );
  assertAllDisplayStringsSafe(emptyModel, 'combatTelemetryModel(empty)');

  // 2b. Pure immutability of recordCombatTelemetry
  const origEventsRef = s0.events;
  const origTotalsRef = s0.channelTotals;

  // Non-positive / NaN hit amounts are cleanly ignored (returns identical state reference)
  assert.equal(
    recordCombatTelemetry(s0, { kind: 'hit', timeSec: 10, amount: 0, channel: 'physical' }),
    s0,
  );
  assert.equal(
    recordCombatTelemetry(s0, { kind: 'hit', timeSec: 10, amount: -50, channel: 'ember' }),
    s0,
  );
  assert.equal(
    recordCombatTelemetry(s0, { kind: 'hit', timeSec: 10, amount: Number.NaN, channel: 'storm' }),
    s0,
  );

  // Old hit at t = 10s (> 10s before nowSec = 30s) -> excluded from rolling 10s DPS!
  const s1 = recordCombatTelemetry(s0, {
    kind: 'hit',
    timeSec: 10,
    amount: 950,
    channel: 'physical',
    weaponKey: 'solstice_lance',
  });
  assert.notEqual(s1, s0, 'reducer returns a new state object');
  assert.equal(s0.events, origEventsRef, 'original events array untouched');
  assert.equal(s0.events.length, 0, 'original events length stays 0');
  assert.equal(s0.channelTotals, origTotalsRef, 'original channelTotals untouched');
  assert.equal(s0.totalDamage, 0, 'original totalDamage stays 0');
  assert.equal(s1.peakHit, 950);

  // Check weaponKey fallback for activeMastery when masteryLabel is omitted
  const m1 = combatTelemetryModel(s1, 12);
  assert.equal(m1.activeMastery, 'Solstice Lance', 'activeMastery falls back to weapon item name');

  // Recent hits within [20, 30] for nowSec = 30
  let s = s1;
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 21,
    amount: 300,
    channel: 'ember',
    weaponKey: 'crucible_maul',
    masteryLabel: 'Crucible Cleave V',
  });
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 25,
    amount: 450,
    channel: 'storm',
  });
  s = recordCombatTelemetry(s, {
    kind: 'hit',
    timeSec: 28.5,
    amount: 1250,
    channel: 'frost_rift',
  });
  s = recordCombatTelemetry(s, { kind: 'parry', timeSec: 24 });
  s = recordCombatTelemetry(s, { kind: 'parry', timeSec: 27 });
  s = recordCombatTelemetry(s, { kind: 'stagger', timeSec: 29 });

  const active = combatTelemetryModel(s, 30);
  assert.equal(active.hasData, true);
  assert.equal(active.peakHit, 1250, 'peakHit tracks highest single hit (1250 > 950)');
  assert.equal(active.totalDamage, 950 + 300 + 450 + 1250, 'totalDamage accumulates all hits');
  // Rolling 10s window at nowSec=30: includes t=21 (300), t=25 (450), t=28.5 (1250) = 2000 / 10s = 200.0 DPS
  // Excludes t=10 (950)!
  assert.equal(active.rollingDps, 200, 'rolling 10s DPS excludes hits > 10s old (2000 / 10 = 200)');
  assert.equal(active.parries, 2, 'tracks Perfect Parries');
  assert.equal(active.staggerBreaks, 1, 'tracks Stagger Breaks');
  assert.equal(active.activeMastery, 'Crucible Cleave V', 'uses explicit active mastery label');

  // At nowSec = 45 (all hits > 10s old), rollingDps drops cleanly to 0 while totals/peak remain!
  const cooled = combatTelemetryModel(s, 45);
  assert.equal(cooled.rollingDps, 0, 'rollingDps drops to 0 once all hits age past 10s');
  assert.equal(cooled.peakHit, 1250, 'peakHit persists after rolling window expires');
  assert.equal(cooled.totalDamage, 2950);

  // 2c. Damage share percentages sum strictly to 100% (including awkward fractions like 1/3 each!)
  const sumActive = active.shares.reduce((acc, sh) => acc + sh.pct, 0);
  assert.equal(sumActive, 100, `active 4-channel shares sum to 100% (got ${sumActive})`);
  assert.ok(active.shares.every((sh) => sh.pct > 0), 'all 4 active channels have positive pct');

  let thirds = createCombatTelemetryState();
  thirds = recordCombatTelemetry(thirds, { kind: 'hit', timeSec: 1, amount: 1, channel: 'physical' });
  thirds = recordCombatTelemetry(thirds, { kind: 'hit', timeSec: 2, amount: 1, channel: 'ember' });
  thirds = recordCombatTelemetry(thirds, { kind: 'hit', timeSec: 3, amount: 1, channel: 'storm' });
  const thirdsModel = combatTelemetryModel(thirds, 4);
  assert.equal(
    thirdsModel.shares.reduce((acc, sh) => acc + sh.pct, 0),
    100,
    'largest-remainder apportionment keeps 1/3 + 1/3 + 1/3 summing to exactly 100%',
  );
  assert.equal(thirdsModel.shares[3].pct, 0, 'unused frost_rift channel stays 0%');

  // 2d. Telemetry store helpers (pushCombatTelemetry, getCombatTelemetryState, resetCombatTelemetryState, rev)
  let rev = getBuildPresetsRev();
  pushCombatTelemetry({
    kind: 'hit',
    timeSec: 50,
    amount: 777,
    channel: 'ember',
    weaponKey: 'solstice_lance',
  });
  assert.equal(getBuildPresetsRev(), ++rev, 'pushCombatTelemetry bumps rev');
  assert.equal(getCombatTelemetryState().peakHit, 777);

  resetCombatTelemetryState();
  assert.equal(getBuildPresetsRev(), ++rev, 'resetCombatTelemetryState bumps rev when dirty');
  const afterReset = combatTelemetryModel(getCombatTelemetryState(), 55);
  assert.equal(afterReset.hasData, false);
  assert.equal(afterReset.totalDamage, 0);
  assert.deepEqual(
    afterReset.shares.map((sh) => sh.pct),
    [0, 0, 0, 0],
    'shares reset cleanly to [0, 0, 0, 0]',
  );

  resetCombatTelemetryState();
  assert.equal(getBuildPresetsRev(), rev, 'second resetCombatTelemetryState is idempotent');

  // 2e. Strict pixel-font safety
  assertAllDisplayStringsSafe(active, 'combatTelemetryModel(active)');
  for (const sh of active.shares) {
    assertBuildPixelFontSafe(sh.label, `share.${sh.channel}.label`, SMALL);
    assertBuildPixelFontSafe(sh.shortLabel, `share.${sh.channel}.shortLabel`, SMALL);
  }
});

// ============================================================================
// Shared Journal Build <-> Presets Interactive Harness for Tests 3 & 4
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

const LOADOUT_WORDS: LoadoutSpreadWords = {
  title: tx('ui.books:bld_title') || 'Hero Build',
  crewTab: tx('ui.books:bld_tab_crew') || 'Crew',
  buildTab: tx('ui.books:bld_tab') || 'Build',
  presetsTab: tx('ui.books:bp_tab') || 'Presets',
  milestonesTab: tx('ui.books:ms_tab') || 'Feats',
  noWeapon: tx('ui.books:bld_no_wpn') || 'Unarmed',
  noArmor: tx('ui.books:bld_no_arm') || 'No Armor Set',
  noWing: tx('ui.books:bld_no_wing') || 'No Wings',
  noRelics: tx('ui.books:bld_no_rel') || 'No Relics',
  relicsHead: tx('ui.books:bld_relics') || 'Relics',
  statsHead: tx('ui.books:bld_stats') || 'Stats',
  flasksHead: tx('ui.books:bld_flasks') || 'Flasks',
  trophiesHead: tx('ui.books:bld_trophies') || 'Trophy Auras',
  noTrophies: tx('ui.books:bld_no_trophies') || 'No trophies carried.',
  trialsHead: tx('ui.books:bld_trials') || 'Crucible Trials',
  atkLabel: tx('ui.books:bld_atk') || 'ATK',
  defLabel: tx('ui.books:bld_def') || 'DEF',
  critLabel: tx('ui.books:bld_crit') || 'CRIT',
  spdLabel: tx('ui.books:bld_spd') || 'SPD',
  resLabel: tx('ui.books:bld_res') || 'RES',
  hpLabel: tx('ui.books:bld_hp') || 'HP',
  levelTag: 'Lv 30',
};

const BUILD_PRESETS_WORDS: BuildPresetsWords = {
  crewTab: tx('ui.books:bld_tab_crew') || 'Crew',
  buildTab: tx('ui.books:bld_tab') || 'Build',
  presetsTab: tx('ui.books:bp_tab') || 'Presets',
  milestonesTab: tx('ui.books:ms_tab') || 'Feats',
  telemetryTitle: tx('ui.books:bp_telemetry_title') || 'Combat Meter',
  saveBtn: tx('ui.books:bp_save') || 'Save',
  equipBtn: tx('ui.books:bp_equip') || 'Equip',
  activeBtn: tx('ui.books:bp_active') || 'Active',
  clearBtn: tx('ui.books:bp_clear') || 'Clear',
  resetBtn: tx('ui.books:bp_reset') || 'Reset Session',
  dpsLabel: tx('ui.books:bp_dps_label') || 'Rolling DPS',
  peakHitLabel: tx('ui.books:bp_peak_label') || 'Peak Hit',
  sharesHead: tx('ui.books:bp_shares_head') || 'Damage Split',
};

function fmtNum1(n: number): string {
  return n.toFixed(1).replace(/\.0$/, '');
}

function createInteractivePresetsJournal(opts: {
  crewMode: CrewMode;
  liveInv: Inventory;
  liveStats: PlayerStats;
  initialSlots: Partial<Record<BuildArchetypeId, BuildPresetSnapshot | null>>;
  initialActiveSlotId?: BuildArchetypeId | null;
  initialSelectedSlotId?: BuildArchetypeKey;
  initialTelemetry: CombatTelemetryState;
  nowSec: number;
}) {
  const state = {
    crewMode: opts.crewMode,
    selectedSlotId: (opts.initialSelectedSlotId ?? 'vanguard') as BuildArchetypeKey,
    activeSlotId: (opts.initialActiveSlotId ?? null) as BuildArchetypeId | null,
    slots: {
      vanguard: opts.initialSlots.vanguard ?? null,
      skirmisher: opts.initialSlots.skirmisher ?? null,
      arcanist: opts.initialSlots.arcanist ?? null,
      nightstalker: opts.initialSlots.nightstalker ?? null,
    } as Record<BuildArchetypeId, BuildPresetSnapshot | null>,
    telemetry: opts.initialTelemetry,
    nowSec: opts.nowSec,
    saveCount: 0,
    equipCount: 0,
    clearCount: 0,
    resetCount: 0,
  };

  const buildView = (): JournalView => {
    const lm = loadoutStatsModel(opts.liveInv, opts.liveStats, new Set<string>());
    const loadout: LoadoutSpreadView = {
      weapon: lm.weapon
        ? {
          key: lm.weapon.key,
          name: lm.weapon.name,
          temperTag: lm.weapon.temperTag,
          temperLevel: lm.weapon.temperLevel,
          subLine: lm.weapon.temperName ?? '',
        }
        : null,
      armor: {
        iconKey: lm.armor.iconKey,
        name: lm.armor.setName ?? LOADOUT_WORDS.noArmor,
        countText: `${lm.armor.pieces}/${lm.armor.total}`,
        active: lm.armor.active,
        bonusLine: lm.armor.bonusText,
      },
      wing: lm.wing
        ? {
          key: lm.wing.key,
          name: lm.wing.name,
          tierTag: `T${lm.wing.tier}`,
          subLine: `${fmtNum1(lm.wing.flightSec)}s`,
        }
        : null,
      relics: lm.relics.slice(0, 5).map((r) => ({
        slot: r.slot,
        key: r.key,
        name: r.name,
        rarity: r.rarity,
      })),
      relicIdx: 0,
      onRelic() {},
      stats: {
        atk: String(lm.stats.atk),
        def: String(lm.stats.def),
        crit: `${lm.stats.critPct}%`,
        spd: `${lm.stats.spdPct}%`,
        res: `${lm.stats.resPct > 0 ? '+' : ''}${lm.stats.resPct}%`,
        hp: String(lm.stats.maxHp),
        levelText: `Lv ${lm.stats.level}`,
      },
      flasks: lm.flasks.map((f) => ({
        key: f.key,
        tag: f.tag,
        name: f.name,
        accent: f.accent,
        active: f.active,
        timeText: f.active ? `${Math.ceil(f.remainingSec)}s` : '--',
      })),
      flaskTally: `${lm.activeFlaskCount}/${lm.flasks.length}`,
      trophies: {
        count: lm.trophyAuras.ownedCount,
        total: lm.trophyAuras.total,
        tallyText: `${lm.trophyAuras.ownedCount}/${lm.trophyAuras.total}`,
        auraSummary: lm.trophyAuras.cappedLines.join(', '),
        hasAuras: lm.trophyAuras.hasAuras,
      },
      trials: {
        rows: lm.trials.rows.map((tr) => ({
          key: tr.key,
          name: tr.name,
          bossRush: tr.bossRush,
          cleared: tr.cleared,
          grade: tr.gradeLetter,
          clearsText: tr.clears > 0 ? `${tr.clears}x` : '',
          accent: 'ember',
        })),
        tallyText: `${lm.trials.clearedCount}/${lm.trials.total}`,
        selectedIdx: 0,
        onTrial() {},
      },
      words: LOADOUT_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onPresetsMode: () => {
        state.crewMode = 'presets';
      },
      onMilestonesMode: () => {
        state.crewMode = 'milestones';
      },
    };

    const pm = buildPresetsModel({
      inv: opts.liveInv,
      stats: opts.liveStats,
      slots: state.slots,
      activeSlotId: state.activeSlotId,
      onSaveSlot: (id) => {
        state.slots[id] = snapshotLiveLoadout(opts.liveInv, opts.liveStats);
        state.selectedSlotId = id;
        state.saveCount++;
      },
      onEquipSlot: (id) => {
        if (state.slots[id]) {
          state.activeSlotId = id;
          state.selectedSlotId = id;
          state.equipCount++;
        }
      },
      onClearSlot: (id) => {
        state.slots[id] = null;
        if (state.activeSlotId === id) state.activeSlotId = null;
        state.clearCount++;
      },
    });

    const tm = combatTelemetryModel(state.telemetry, state.nowSec);
    const masteryText = tm.activeMastery
      ? tx('ui.books:bp_mastery', { name: tm.activeMastery }) || `Mastery: ${tm.activeMastery}`
      : `Mastery: ${tx('ui.books:bp_no_mastery') || 'Unarmed'}`;

    const buildPresets: BuildPresetsSpreadView = {
      slots: pm.slots.map((s) => ({
        id: s.id,
        name: s.name,
        roleTag: s.roleTag,
        accent: s.accent,
        saved: s.saved,
        active: s.active,
        gearPower: s.gearPower,
        gearPowerText: s.saved ? tx('ui.books:bp_gp', { n: s.gearPower }) || `GP ${s.gearPower}` : '--',
        synergyBadge: s.synergyBadge,
        summaryLine: s.summaryLine,
        detailLine: s.detailLine,
      })),
      selectedSlotId: state.selectedSlotId,
      telemetry: {
        dpsText: tm.hasData ? fmtNum1(tm.rollingDps) : '--',
        peakHitText: tm.hasData ? String(Math.round(tm.peakHit)) : '--',
        parryLine: tx('ui.books:bp_parries', { n: tm.parries }) || `Parries ${tm.parries}`,
        staggerLine: tx('ui.books:bp_staggers', { n: tm.staggerBreaks }) || `Breaks ${tm.staggerBreaks}`,
        masteryLine: masteryText,
        hasData: tm.hasData,
        shares: tm.shares.map((sh) => ({
          channel: sh.channel,
          label: sh.label,
          shortLabel: sh.shortLabel,
          damage: sh.damage,
          pct: sh.pct,
          accent: sh.accent,
        })),
      },
      words: BUILD_PRESETS_WORDS,
      onCrewMode: () => {
        state.crewMode = 'crew';
      },
      onBuildMode: () => {
        state.crewMode = 'build';
      },
      onMilestonesMode: () => {
        state.crewMode = 'milestones';
      },
      onSelectSlot: (id) => {
        state.selectedSlotId = id;
      },
      onSaveSlot: (id) => pm.onSaveSlot(id),
      onEquipSlot: (id) => pm.onEquipSlot(id),
      onClearSlot: (id) => pm.onClearSlot(id),
      onResetTelemetry: () => {
        state.telemetry = createCombatTelemetryState();
        state.resetCount++;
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
      crew: [],
      member: 0,
      crewMode: state.crewMode,
      onCrewMode: (m) => {
        state.crewMode = m;
      },
      loadout,
      buildPresets,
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
// 3. Interactive Journal Build <-> Presets Spread Audit (All 4 Viewports)
// ============================================================================

test('Journal Build <-> Presets spread switches modes, clicks all 4 archetype slots, runs Save/Equip/Clear/Reset & keyboard nav with ZERO overlaps, bounds violations, pill ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(typeof buildPresetsPages, 'function');

  const violations: string[] = [];
  const liveFx = makeLoadoutFixture('vanguard');
  const endgameSlots = makeEndgameSlots();

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const activeTel = makeActiveTelemetryState();
    const harness = createInteractivePresetsJournal({
      crewMode: 'build',
      liveInv: liveFx.inv,
      liveStats: liveFx.stats,
      initialSlots: {
        vanguard: endgameSlots.vanguard,
        skirmisher: endgameSlots.skirmisher,
        arcanist: null,
        nightstalker: endgameSlots.nightstalker,
      },
      initialActiveSlotId: 'vanguard',
      initialSelectedSlotId: 'vanguard',
      initialTelemetry: activeTel.state,
      nowSec: activeTel.nowSec,
    });

    // 1. Render crewMode: 'build' with 4-pill header (CREW | BUILD | PRESETS | FEATS) & click bld.mode.presets
    const buildAudit = auditBookSpread(harness.buildView(), ui, w, h, `build-4pill/${w}x${h}`, violations);
    for (const pillId of ['bld.mode.crew', 'bld.mode.build', 'bld.mode.presets', 'bld.mode.milestones']) {
      assert.ok(
        buildAudit.nodes.some((n) => n.id === pillId),
        `${w}x${h}: Loadout header mounts ${pillId}`,
      );
    }
    const toPresets = buildAudit.nodes.find((n) => n.id === 'bld.mode.presets')!;
    activateNode(toPresets.node);
    assert.equal(harness.state.crewMode, 'presets', `${w}x${h}: clicking bld.mode.presets enters presets mode`);

    // 2. Render crewMode: 'presets' and verify all required node IDs exist
    const presetsInit = auditBookSpread(harness.buildView(), ui, w, h, `bp-init/${w}x${h}`, violations);
    const requiredIds = [
      'bp.mode.crew',
      'bp.mode.build',
      'bp.mode.presets',
      'bp.mode.milestones',
      'bp.slot.vanguard',
      'bp.slot.skirmisher',
      'bp.slot.arcanist',
      'bp.slot.nightstalker',
      'bp.btn.save',
      'bp.btn.equip',
      'bp.btn.clear',
      'bp.tel.hero',
      'bp.tel.counters',
      'bp.ch.physical',
      'bp.ch.ember',
      'bp.ch.storm',
      'bp.ch.frost_rift',
      'bp.btn.reset',
    ];
    for (const reqId of requiredIds) {
      assert.ok(
        presetsInit.nodes.some((n) => n.id === reqId),
        `${w}x${h}: Presets spread mounts required node "${reqId}"`,
      );
    }

    // 3. Mode pill round-trips (bp.mode.crew, bp.mode.build, bp.mode.milestones)
    activateNode(presetsInit.nodes.find((n) => n.id === 'bp.mode.crew')!.node);
    assert.equal(harness.state.crewMode, 'crew');
    activateNode(presetsInit.nodes.find((n) => n.id === 'bp.mode.build')!.node);
    assert.equal(harness.state.crewMode, 'build');
    activateNode(presetsInit.nodes.find((n) => n.id === 'bp.mode.milestones')!.node);
    assert.equal(harness.state.crewMode, 'milestones');
    harness.state.crewMode = 'presets';

    // 4. Click all 4 archetype cards (bp.slot.*) and audit each state
    for (const archId of BUILD_ARCHETYPE_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `bp-pre-${archId}/${w}x${h}`, violations);
      const card = pre.nodes.find((n) => n.id === `bp.slot.${archId}`);
      assert.ok(card, `${w}x${h}: card bp.slot.${archId} present`);
      activateNode(card.node);
      assert.equal(harness.state.selectedSlotId, archId, `${w}x${h}: clicking bp.slot.${archId} selects it`);
      auditBookSpread(harness.buildView(), ui, w, h, `bp-sel-${archId}/${w}x${h}`, violations);
    }

    // 5. Select empty arcanist -> Save -> Equip -> Clear -> audit every transition
    harness.state.selectedSlotId = 'arcanist';
    const beforeSave = auditBookSpread(harness.buildView(), ui, w, h, `bp-arc-empty/${w}x${h}`, violations);
    assert.equal(
      beforeSave.nodes.find((n) => n.id === 'bp.btn.equip')!.node.on,
      undefined,
      `${w}x${h}: bp.btn.equip disabled on empty arcanist slot`,
    );
    assert.equal(
      beforeSave.nodes.find((n) => n.id === 'bp.btn.clear')!.node.on,
      undefined,
      `${w}x${h}: bp.btn.clear disabled on empty arcanist slot`,
    );
    activateNode(beforeSave.nodes.find((n) => n.id === 'bp.btn.save')!.node);
    assert.ok(harness.state.slots.arcanist !== null, `${w}x${h}: bp.btn.save saves live gear into arcanist`);

    const afterSave = auditBookSpread(harness.buildView(), ui, w, h, `bp-arc-saved/${w}x${h}`, violations);
    const equipBtn = afterSave.nodes.find((n) => n.id === 'bp.btn.equip')!;
    assert.ok(equipBtn.node.on, `${w}x${h}: bp.btn.equip enabled after save`);
    activateNode(equipBtn.node);
    assert.equal(harness.state.activeSlotId, 'arcanist', `${w}x${h}: bp.btn.equip activates arcanist`);

    const afterEquip = auditBookSpread(harness.buildView(), ui, w, h, `bp-arc-equipped/${w}x${h}`, violations);
    const clearBtn = afterEquip.nodes.find((n) => n.id === 'bp.btn.clear')!;
    assert.ok(clearBtn.node.on, `${w}x${h}: bp.btn.clear enabled on saved slot`);
    activateNode(clearBtn.node);
    assert.equal(harness.state.slots.arcanist, null, `${w}x${h}: bp.btn.clear clears arcanist`);
    assert.equal(harness.state.activeSlotId, null, `${w}x${h}: clearing active slot clears activeSlotId`);

    // 6. Click bp.btn.reset to reset combat telemetry session
    const beforeReset = auditBookSpread(harness.buildView(), ui, w, h, `bp-pre-reset/${w}x${h}`, violations);
    assert.equal(harness.state.telemetry.totalDamage > 0, true);
    activateNode(beforeReset.nodes.find((n) => n.id === 'bp.btn.reset')!.node);
    assert.equal(harness.state.telemetry.totalDamage, 0, `${w}x${h}: bp.btn.reset zeroes combat telemetry`);
    assert.equal(harness.state.resetCount, 1);
    auditBookSpread(harness.buildView(), ui, w, h, `bp-post-reset/${w}x${h}`, violations);

    // 7. Keyboard navigation ('1'..'4', ArrowDown, ArrowUp)
    const keys: readonly [string, BuildArchetypeKey][] = [
      ['1', 'vanguard'],
      ['2', 'skirmisher'],
      ['3', 'arcanist'],
      ['4', 'nightstalker'],
    ];
    for (const [k, expected] of keys) {
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `bp-k-${k}/${w}x${h}`, violations);
      cur.screen.on?.key?.(keyEv(k));
      assert.equal(harness.state.selectedSlotId, expected, `${w}x${h}: key "${k}" selects ${expected}`);
    }
    const kUp = auditBookSpread(harness.buildView(), ui, w, h, `bp-k-up/${w}x${h}`, violations);
    kUp.screen.on?.key?.(keyEv('ArrowUp'));
    assert.equal(harness.state.selectedSlotId, 'arcanist', `${w}x${h}: ArrowUp moves nightstalker -> arcanist`);
    const kDn = auditBookSpread(harness.buildView(), ui, w, h, `bp-k-dn/${w}x${h}`, violations);
    kDn.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.selectedSlotId, 'nightstalker', `${w}x${h}: ArrowDown moves arcanist -> nightstalker`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Build <-> Presets layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Endgame & Starter Combat Telemetry Layout Audit (All 4 Viewports)
// ============================================================================

test('Endgame (4 saved high-GP slots + 4-channel telemetry) and Starter (1 saved slot + empty telemetry) spreads render with ZERO overlaps, bounds violations, pill ellipsis & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  const endgameFx = makeLoadoutFixture('nightstalker');
  const endgameSlots = makeEndgameSlots();
  const endgameTel = makeActiveTelemetryState();

  const starterFx = makeLoadoutFixture('starter');
  const starterSnap = snapshotLiveLoadout(starterFx.inv, starterFx.stats);
  const emptyTel = createCombatTelemetryState();

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);

    // 4a. Full Endgame: 4 saved high-GP slots + 4-channel active telemetry, auditing every selected card
    const endgameHarness = createInteractivePresetsJournal({
      crewMode: 'presets',
      liveInv: endgameFx.inv,
      liveStats: endgameFx.stats,
      initialSlots: endgameSlots,
      initialActiveSlotId: 'nightstalker',
      initialSelectedSlotId: 'nightstalker',
      initialTelemetry: endgameTel.state,
      nowSec: endgameTel.nowSec,
    });

    const egView0 = endgameHarness.buildView();
    assert.equal(egView0.buildPresets!.telemetry.hasData, true);
    assert.equal(
      egView0.buildPresets!.telemetry.shares.reduce((a, b) => a + b.pct, 0),
      100,
      `${w}x${h}: endgame telemetry shares sum to 100%`,
    );
    assert.ok(
      egView0.buildPresets!.slots.every((s) => s.saved && s.gearPower >= 500),
      `${w}x${h}: all 4 endgame presets are saved with high Gear Power`,
    );

    for (const archId of BUILD_ARCHETYPE_KEYS) {
      endgameHarness.state.selectedSlotId = archId;
      auditBookSpread(endgameHarness.buildView(), ui, w, h, `endgame-${archId}/${w}x${h}`, violations);
    }

    // 4b. Starter: 1 saved starter slot (vanguard) + 3 empty slots + empty telemetry
    const starterHarness = createInteractivePresetsJournal({
      crewMode: 'presets',
      liveInv: starterFx.inv,
      liveStats: starterFx.stats,
      initialSlots: {
        vanguard: starterSnap,
        skirmisher: null,
        arcanist: null,
        nightstalker: null,
      },
      initialActiveSlotId: 'vanguard',
      initialSelectedSlotId: 'vanguard',
      initialTelemetry: emptyTel,
      nowSec: 10,
    });

    const stView0 = starterHarness.buildView();
    assert.equal(stView0.buildPresets!.telemetry.hasData, false);
    assert.equal(stView0.buildPresets!.telemetry.dpsText, '--');
    assert.equal(stView0.buildPresets!.telemetry.peakHitText, '--');
    assert.deepEqual(
      stView0.buildPresets!.telemetry.shares.map((sh) => sh.pct),
      [0, 0, 0, 0],
      `${w}x${h}: starter empty telemetry has 0% shares`,
    );

    for (const archId of BUILD_ARCHETYPE_KEYS) {
      starterHarness.state.selectedSlotId = archId;
      const res = auditBookSpread(
        starterHarness.buildView(),
        ui,
        w,
        h,
        `starter-${archId}/${w}x${h}`,
        violations,
      );
      const equipNode = res.nodes.find((n) => n.id === 'bp.btn.equip')!;
      const clearNode = res.nodes.find((n) => n.id === 'bp.btn.clear')!;
      if (archId === 'vanguard') {
        assert.ok(equipNode.node.on, `${w}x${h}: equip enabled on saved starter slot`);
        assert.ok(clearNode.node.on, `${w}x${h}: clear enabled on saved starter slot`);
      } else {
        assert.equal(equipNode.node.on, undefined, `${w}x${h}: equip disabled on empty slot ${archId}`);
        assert.equal(clearNode.node.on, undefined, `${w}x${h}: clear disabled on empty slot ${archId}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Endgame & Starter Combat Telemetry layout/ellipsis/tofu violations found:\n${violations.join('\n')}`,
  );
});
