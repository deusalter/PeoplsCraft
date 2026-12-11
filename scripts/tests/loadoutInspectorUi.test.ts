// Milestone C7 QA Tests:
// 1. Empty / Starter Loadout Baseline (loadoutStatsModel & trialGradeLetter)
// 2. Full Endgame Build Telemetry (+5 Star-Forged Weapon, 3/3 Hero Armor, T6 Wings, 5 Relics,
//    4 Active Flasks, 6+ Unique Boss Trophies + No Double-Stacking + TROPHY_AURA_CAPS,
//    5-Tier Crucible Trials S/A/B/C/- Scoreboard, & Strict Pixel-Font Compliance)
// 3. Interactive Journal Build & Loadout Spread UI Layout, Crew <-> Build Mode Switch,
//    Relic/Trial Click & Keyboard Navigation, & Zero Overlaps (320x240 & 480x270)
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { BOSS_TROPHIES } from '../../src/data/trophies';
import { TRIAL_TIERS } from '../../src/data/trials';
import { Inventory } from '../../src/sim/inventory';
import { PlayerStats, TROPHY_AURA_CAPS } from '../../src/sim/stats';
import { SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import { SECTIONS, journalScreen } from '../../src/ui/kit/screens/books/journal';
import { GridSurface, WORLD } from '../../src/ui/kit/surface';
import {
  type LoadoutStatsModel,
  loadoutStatsModel,
  trialGradeLetter,
} from '../../src/ui/models/loadoutStats';
import { FLASK_BUFF_KEYS } from '../../src/ui/models/states';
import { journalView } from '../../src/ui/play/books';
import type { PlayGame } from '../../src/ui/play/game';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };
const PAGE_W = PAGE_TEXT.w;
const PAGE_H = PAGE_BOTTOM - PAGE_TEXT.top;

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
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
    focused: () => null,
    focusOn() {},
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function collectAbsNodes(node: Node, ox = 0, oy = 0, out: AbsNode[] = []): AbsNode[] {
  const x = ox + node.x;
  const y = oy + node.y;
  out.push({ node, id: node.id ?? '', x, y, w: node.w, h: node.h });
  for (const k of node.kids ?? []) collectAbsNodes(k, x, y, out);
  return out;
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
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

function assertPixelFontSafe(text: string, label: string, face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden unsupported glyph "ś" found in "${text}"`);
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in "${text}"`,
  );
}

const MACHINE_KEY_FIELDS = new Set([
  'key',
  'setKey',
  'iconKey',
  'pieceKeys',
  'ids',
  'accent',
  'style',
  'element',
  'bestGrade',
]);

function assertModelDisplayStringsPixelFontSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_KEY_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) {
      assertPixelFontSafe(value, path, TEXT);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertModelDisplayStringsPixelFontSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assertModelDisplayStringsPixelFontSafe(v, `${path}.${k}`, k);
    }
  }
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

function buildEndgameBuildState(): {
  inv: Inventory;
  stats: PlayerStats;
  flags: Set<string>;
} {
  const inv = new Inventory();
  // +5 Star-Forged weapon held in hotbar slot 0
  inv.slots[0] = { k: 'solstice_lance', n: 1, t: 5 };
  inv.sel = 0;

  // Full 3-piece Eclipse Duelist Hero Armor set
  inv.armor = [
    { k: 'duelist_0', n: 1 },
    { k: 'duelist_1', n: 1 },
    { k: 'duelist_2', n: 1 },
  ];

  // T6 Solar Cairn Wings + 4 Endgame Relics / Echoes
  inv.acc = [
    { k: 'solar_cairn_wings', n: 1 },
    { k: 'blood_chalice', n: 1 },
    { k: 'storm_capacitor', n: 1 },
    { k: 'seam_heart', n: 1 },
    { k: 'cleft_moon_echo', n: 1 },
  ];

  // 6 unique Boss Trophies in inventory + 1 duplicate copy (trophy_void) to verify no double-stacking
  inv.slots[9] = { k: 'trophy_colossus', n: 1 };
  inv.slots[10] = { k: 'trophy_warden', n: 1 };
  inv.slots[11] = { k: 'trophy_sovereign', n: 1 };
  inv.slots[12] = { k: 'trophy_eclipse', n: 1 };
  inv.slots[13] = { k: 'trophy_ignis', n: 1 };
  inv.slots[14] = { k: 'trophy_void', n: 1 };
  inv.slots[15] = { k: 'trophy_void', n: 1 }; // Duplicate: must NOT double-stack!
  inv.touch();

  const stats = new PlayerStats();
  stats.level = 30;
  stats.attr = { str: 20, agi: 16, vit: 14, arc: 10 };
  // 4 active endgame combat flasks
  stats.buffs.set('flask_resonance', 142);
  stats.buffs.set('flask_crit', 118);
  stats.buffs.set('flask_gale', 95);
  stats.buffs.set('flask_voidward', 160);
  stats.sync(inv);

  const flags = new Set<string>([
    'boss:1',
    'boss:3',
    'boss:8',
    'domain:moonsword',
    'domain:solar',
    'domain:void',
    'trial:meadow',
    'trial_grade:meadow:mythic',
    'trial_clears:meadow:4',
    'trial_grade:hollow:gold',
    'trial_grade:rift:silver',
    'trial_grade:mythic:bronze',
  ]);

  return { inv, stats, flags };
}

function makeFakeGame(opts: {
  inv: Inventory;
  stats: PlayerStats;
  flags: Set<string>;
  level?: number;
}): PlayGame {
  const rpg = new RpgMirror();
  const lvl = opts.level ?? opts.stats.level;
  return {
    inv: opts.inv,
    stats: opts.stats,
    rpg,
    flags: opts.flags,
    clock: 4.35,
    dim: 0,
    player: { x: 12, y: 64, z: -8 },
    quests: {
      index: 10,
      target: null,
      tracker: () => ({ key: 'lumenite', title: 'Find Hirak', have: 2, need: 3, where: '' }),
    },
    social: {
      slot: 1,
      rosterRev: 1,
      list: () => [
        {
          slot: 1,
          name: 'Wren',
          self: true,
          lost: false,
          flags: 0,
          sk: opts.stats.sk,
          level: lvl,
          armor: opts.inv.armor.map((s) => s?.k ?? ''),
          placed: true,
          dim: 0,
          x: 12,
          z: -8,
        },
        {
          slot: 2,
          name: 'Taro',
          self: false,
          lost: false,
          flags: 0,
          sk: opts.stats.sk,
          level: Math.max(1, lvl - 2),
          armor: ['', '', ''],
          placed: true,
          dim: 0,
          x: 24,
          z: -2,
        },
      ],
      state: () => 'ok',
    },
    session: { send() {} },
  } as unknown as PlayGame;
}

// ============================================================================
// 1. Empty / Starter Loadout Baseline (loadoutStatsModel & trialGradeLetter)
// ============================================================================

test('trialGradeLetter and empty starter loadoutStatsModel produce clean baseline telemetry', () => {
  assert.equal(trialGradeLetter('mythic'), 'S');
  assert.equal(trialGradeLetter('gold'), 'A');
  assert.equal(trialGradeLetter('silver'), 'B');
  assert.equal(trialGradeLetter('bronze'), 'C');
  assert.equal(trialGradeLetter(null), null);

  const inv = new Inventory();
  const stats = new PlayerStats();
  stats.sync(inv);
  const flags = new Set<string>();

  const m: LoadoutStatsModel = loadoutStatsModel(inv, stats, flags);

  assert.equal(m.weapon, null, 'empty pack has no held weapon');
  assert.equal(m.armor.active, false, 'empty armor has no active set bonus');
  assert.equal(m.armor.pieces, 0, 'empty armor has 0 equipped pieces');
  assert.equal(m.armor.total, 3, 'armor set total is 3');
  assert.equal(m.armor.hero, false, 'empty armor is not a hero set');
  assert.equal(m.wing, null, 'empty accessory bar has no wings');
  assert.equal(m.relics.length, 0, 'empty accessory bar has 0 relics');

  assert.equal(m.stats.level, 1, 'starter level is 1');
  assert.equal(m.stats.maxHp, stats.maxHp);
  assert.equal(m.stats.maxMana, stats.maxMana);
  assert.ok(m.stats.def >= 0);
  assert.ok(m.stats.critPct >= 0);

  assert.equal(m.flasks.length, 6, 'all 6 combat flasks are listed');
  assert.equal(m.activeFlaskCount, 0, '0 flasks active on default stats');
  assert.deepEqual(
    m.flasks.map((f) => f.key),
    [...FLASK_BUFF_KEYS],
    'flask rows preserve canonical FLASK_BUFF_KEYS order',
  );
  for (const f of m.flasks) {
    assert.equal(f.active, false, `${f.key}: inactive by default`);
    assert.equal(f.remainingSec, 0, `${f.key}: 0 remaining seconds`);
  }

  assert.equal(m.trophyAuras.ownedCount, 0, '0 trophies owned with empty flags & inv');
  assert.equal(m.trophyAuras.inventoryCount, 0, '0 trophies carried in inventory');
  assert.equal(m.trophyAuras.total, 13, '13 canonical boss trophies total');
  assert.equal(m.trophyAuras.hasAuras, false, 'no passive sanctuary auras active');
  assert.equal(m.trophyAuras.cappedLines.length, 0, 'no aura summary lines when none active');

  assert.equal(m.trials.total, 5, '5 Crucible trial tiers total');
  assert.equal(m.trials.rows.length, 5, '5 trial rows returned');
  assert.equal(m.trials.clearedCount, 0, '0 trials cleared');
  assert.equal(m.trials.mythicCount, 0, '0 mythic clears');
  assert.equal(m.trials.totalClears, 0, '0 total clears');
  assert.deepEqual(
    m.trials.rows.map((r) => r.key),
    TRIAL_TIERS.map((t) => t.key),
    'trial rows match TRIAL_TIERS order',
  );
  for (const r of m.trials.rows) {
    assert.equal(r.bestGrade, null, `${r.key}: bestGrade is null`);
    assert.equal(r.gradeLetter, null, `${r.key}: gradeLetter is null`);
    assert.equal(r.cleared, false, `${r.key}: cleared is false`);
    assert.equal(r.clears, 0, `${r.key}: 0 clears`);
  }

  for (const f of m.flasks) assertPixelFontSafe(f.tag, `starter.flask.${f.key}.tag`, SMALL);
  assertModelDisplayStringsPixelFontSafe(m, 'starterModel');
});

// ============================================================================
// 2. Full Endgame Build Telemetry, Trophy Aura Caps & Pixel-Font Compliance
// ============================================================================

test('loadoutStatsModel aggregates +5 Star-Forged weapon, 3/3 Hero Armor, T6 wings, 5 relics, 4 flasks, capped trophy auras & 5-tier Crucible trials', () => {
  const { inv, stats, flags } = buildEndgameBuildState();
  const m = loadoutStatsModel(inv, stats, flags);

  // +5 Star-Forged weapon telemetry
  assert.ok(m.weapon, 'held solstice_lance resolves into weapon telemetry');
  assert.equal(m.weapon.key, 'solstice_lance');
  assert.equal(m.weapon.baseDmg, 96);
  assert.equal(m.weapon.style, 'melee');
  assert.equal(m.weapon.temperLevel, 5, '+5 temper level preserved');
  assert.equal(m.weapon.temperTag, '+5', 'temperTag is "+5"');
  assert.equal(m.weapon.temperName, 'Star-Forged', 'temperName is "Star-Forged"');
  assert.equal(m.weapon.temperDmgPct, 48, '+5 grants +48% damage');
  assert.equal(m.weapon.temperCritPct, 12, '+5 grants +12% crit');
  assert.equal(m.weapon.temperResPct, 35, '+5 grants +35% resonance gain');
  assert.ok(m.weapon.capstoneName && m.weapon.capstoneName.length > 0, '+5 unlocks melee capstone name');

  // 3/3 Hero Armor set telemetry
  assert.equal(m.armor.active, true, '3/3 Eclipse Duelist set bonus active');
  assert.equal(m.armor.hero, true, 'Eclipse Duelist recognized as Hero Armor set');
  assert.equal(m.armor.setKey, 'duelist');
  assert.equal(m.armor.pieces, 3);
  assert.equal(m.armor.total, 3);
  assert.ok(m.armor.bonusText.length > 0, 'active set bonus description non-empty');
  assert.equal(m.armor.pieceKeys.length, 3);

  // T6 Solar Cairn Wings telemetry
  assert.ok(m.wing, 'T6 Solar Cairn Wings detected');
  assert.equal(m.wing.key, 'solar_cairn_wings');
  assert.equal(m.wing.tier, 6);
  assert.equal(m.wing.hover, true, 'Solar Cairn Wings support level hover');
  assert.ok(m.wing.flightSec > 0, 'positive flight duration');
  assert.ok(m.wing.airSpeedMul > 1, 'positive horizontal air speed multiplier');

  // All 5 Relics / Echoes
  assert.equal(m.relics.length, 5, 'all 5 equipped accessories listed');
  assert.ok(
    m.relics.some((r) => r.key === 'solar_cairn_wings' && r.isWing),
    'solar_cairn_wings flagged isWing',
  );
  assert.ok(
    m.relics.some((r) => r.key === 'cleft_moon_echo' && r.isEcho),
    'cleft_moon_echo flagged isEcho',
  );

  // Aggregated combat stats reflect endgame gear & buffs
  assert.equal(m.stats.level, 30);
  assert.ok(m.stats.atk > 96, 'computed ATK includes weapon + multipliers');
  assert.ok(m.stats.def >= 50, 'computed DEF reflects full duelist armor + seam heart + trophy');
  assert.ok(m.stats.critPct >= 40, 'computed critPct reflects gear + temper + flask + trophy');
  assert.ok(m.stats.maxHp > 200, 'computed maxHp reflects level + vit + gear + flask + trophy');
  assert.ok(m.stats.resPct >= 70, 'computed resPct reflects +35% temper + 6% trophy + 30% flask');

  // 4 of 6 active combat flasks
  assert.equal(m.flasks.length, 6);
  assert.equal(m.activeFlaskCount, 4);
  const activeKeys = new Set(['flask_resonance', 'flask_crit', 'flask_gale', 'flask_voidward']);
  for (const f of m.flasks) {
    if (activeKeys.has(f.key)) {
      assert.equal(f.active, true, `${f.key}: active`);
      assert.ok(f.remainingSec > 0, `${f.key}: remainingSec > 0`);
    } else {
      assert.equal(f.active, false, `${f.key}: inactive`);
      assert.equal(f.remainingSec, 0, `${f.key}: remainingSec === 0`);
    }
  }

  // Boss Trophy Sanctuary Auras: 6 unique trophies carried (duplicate trophy_void MUST NOT double-stack!)
  assert.equal(m.trophyAuras.inventoryCount, 6, '6 unique trophies counted despite duplicate trophy_void');
  assert.equal(m.trophyAuras.total, 13);
  assert.equal(m.trophyAuras.hasAuras, true);
  assert.ok(m.trophyAuras.cappedLines.length > 0, 'cappedLines exposes active Sanctuary Aura summaries');
  assert.equal(m.trophyAuras.bonuses.dmgMul, 0.06, 'duplicate trophy_void does not double-stack dmgMul');
  assert.equal(m.trophyAuras.bonuses.maxHp, 12);
  assert.equal(m.trophyAuras.bonuses.def, 5);
  assert.equal(m.trophyAuras.bonuses.crit, 0.04);
  assert.equal(m.trophyAuras.bonuses.resonanceGain, 0.06);
  assert.equal(m.trophyAuras.bonuses.lifeLeech, 0.03);

  // Verify every Trophy Aura stat stays strictly <= TROPHY_AURA_CAPS even with all 13 trophies + duplicates
  const allTrophiesInv = new Inventory();
  BOSS_TROPHIES.forEach((tr, i) => {
    allTrophiesInv.slots[i] = { k: tr.id, n: 1 };
  });
  // Add extra duplicates of every trophy to stress no-double-stacking + cap enforcement
  BOSS_TROPHIES.forEach((tr, i) => {
    allTrophiesInv.slots[13 + i] = { k: tr.id, n: 1 };
  });
  allTrophiesInv.touch();
  const cappedStats = new PlayerStats();
  cappedStats.sync(allTrophiesInv);
  const cappedModel = loadoutStatsModel(allTrophiesInv, cappedStats, flags);
  assert.equal(cappedModel.trophyAuras.inventoryCount, 13, 'duplicates never inflate inventoryCount past 13');
  const b = cappedModel.trophyAuras.bonuses;
  assert.ok(b.maxHp <= TROPHY_AURA_CAPS.maxHp);
  assert.ok(b.def <= TROPHY_AURA_CAPS.def);
  assert.ok(b.crit <= TROPHY_AURA_CAPS.crit);
  assert.ok(b.dmgMul <= TROPHY_AURA_CAPS.dmgMul);
  assert.ok(b.meleeMul <= TROPHY_AURA_CAPS.meleeMul);
  assert.ok(b.rangedMul <= TROPHY_AURA_CAPS.rangedMul);
  assert.ok(b.spellMul <= TROPHY_AURA_CAPS.spellMul);
  assert.ok(b.moveMul <= TROPHY_AURA_CAPS.moveMul);
  assert.ok(b.glideMul <= TROPHY_AURA_CAPS.glideMul);
  assert.ok(b.staminaRegenMul <= TROPHY_AURA_CAPS.staminaRegenMul);
  assert.ok(b.resonanceGain <= TROPHY_AURA_CAPS.resonanceGain);
  assert.ok(b.postureBreakMul <= TROPHY_AURA_CAPS.postureBreakMul);
  assert.ok(b.lifeLeech <= TROPHY_AURA_CAPS.lifeLeech);

  // 5-Tier Crucible Trials Scoreboard
  assert.equal(m.trials.total, 5);
  assert.equal(m.trials.rows.length, 5);
  assert.equal(m.trials.clearedCount, 4, '4 of 5 tiers cleared');
  assert.equal(m.trials.mythicCount, 1, '1 mythic (S) clear');
  assert.ok(m.trials.totalClears >= 4, 'totalClears accounts for meadow x4');
  assert.deepEqual(
    m.trials.rows.map((r) => trialGradeLetter(r.bestGrade)),
    ['S', 'A', 'B', 'C', null],
    'exact S/A/B/C/null grade letters via trialGradeLetter',
  );
  assert.deepEqual(
    m.trials.rows.map((r) => r.gradeLetter),
    ['S', 'A', 'B', 'C', null],
    'exact S/A/B/C/null grade letters on trial rows',
  );
  const meadow = m.trials.rows.find((r) => r.key === 'meadow');
  assert.ok(meadow, 'meadow trial row present');
  assert.equal(meadow.clears, 4, 'meadow clears count parsed from trial_clears:meadow:4');

  // Strict pixel-font compliance across every display string in both endgame & all-trophy models
  if (m.weapon?.temperTag) assertPixelFontSafe(m.weapon.temperTag, 'endgame.weapon.temperTag', SMALL);
  for (const f of m.flasks) assertPixelFontSafe(f.tag, `endgame.flask.${f.key}.tag`, SMALL);
  for (const r of m.trials.rows) {
    if (r.gradeLetter) assertPixelFontSafe(r.gradeLetter, `endgame.trial.${r.key}.gradeLetter`, SMALL);
  }
  assertModelDisplayStringsPixelFontSafe(m, 'endgameModel');
  assertModelDisplayStringsPixelFontSafe(cappedModel, 'allTrophiesModel');
});

// ============================================================================
// 3. Journal Build & Loadout Spread Layout, Mode Toggle & Zero Overlaps
// ============================================================================

test('Journal Crew <-> Build mode switch, relic/trial inspection & keyboard nav render with zero overlaps at 320x240 and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal keeps exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium keeps exactly 7 spreads');

  const emptyInv = new Inventory();
  const emptyStats = new PlayerStats();
  emptyStats.sync(emptyInv);
  const starterGame = makeFakeGame({ inv: emptyInv, stats: emptyStats, flags: new Set<string>(), level: 1 });

  const endgame = buildEndgameBuildState();
  const endgameGame = makeFakeGame({
    inv: endgame.inv,
    stats: endgame.stats,
    flags: endgame.flags,
    level: 30,
  });

  const violations: string[] = [];

  const auditScreen = (
    game: PlayGame,
    ui: Ui,
    w: number,
    h: number,
    tag: string,
  ): { screen: Node; nodes: AbsNode[] } => {
    const v = journalView(game, () => {});
    const screen = journalScreen(v, ui);
    const pages = extractBookPages(screen);
    assert.ok(pages.left.length > 0 && pages.right.length > 0, `${tag}: both pages non-empty`);
    checkPageNodesBoundsAndOverlaps(pages.left, `${tag}/left`, violations);
    checkPageNodesBoundsAndOverlaps(pages.right, `${tag}/right`, violations);

    const surf = new GridSurface(w, h);
    paintTree(screen, surf);
    assert.ok(countPaintedPixels(surf) > 0, `${tag}: journalScreen paints non-zero pixels`);

    const nodes = collectAbsNodes(screen);
    // Validate tooltips on build nodes are pixel-font safe when hovered
    for (const an of nodes) {
      if (an.id.startsWith('bld.') && an.node.tip) {
        const tip = an.node.tip(LIVE_HOVER);
        if (tip) {
          for (const line of tip.lines) {
            if (line.text) assertPixelFontSafe(line.text, `${tag}/${an.id}.tip`);
          }
        }
      }
    }
    return { screen, nodes };
  };

  try {
    // 1. Navigate to 'crew' section and ensure we start in Crew mode
    const vStart = journalView(endgameGame, () => {});
    vStart.onSection('crew');

    const uiNav = makeUi(480, 270);
    let initNodes = collectAbsNodes(journalScreen(journalView(endgameGame, () => {}), uiNav));
    const maybeBackToCrew = initNodes.find((n) => n.id === 'bld.mode.crew');
    if (maybeBackToCrew) activateNode(maybeBackToCrew.node);

    // 2. Verify Crew <-> Build round-trip & Crew header zero-overlap at both 320x240 and 480x270
    for (const [w, h] of [[320, 240], [480, 270]] as const) {
      const ui = makeUi(w, h);
      const crewAudit = auditScreen(endgameGame, ui, w, h, `crew/${w}x${h}`);
      const openBuildBtn = crewAudit.nodes.find((n) => n.id === 'jr.crew.build');
      assert.ok(openBuildBtn, `${w}x${h}: Crew header exposes jr.crew.build pill`);

      // Switch Crew -> Build
      activateNode(openBuildBtn.node);
      const buildAudit = auditScreen(endgameGame, ui, w, h, `build-after-toggle/${w}x${h}`);
      const backToCrewBtn = buildAudit.nodes.find((n) => n.id === 'bld.mode.crew');
      assert.ok(backToCrewBtn, `${w}x${h}: Build header exposes bld.mode.crew pill`);
      assert.equal(
        buildAudit.nodes.some((n) => n.id === 'jr.crew.build'),
        false,
        `${w}x${h}: jr.crew.build absent while in build mode`,
      );

      // Switch Build -> Crew
      activateNode(backToCrewBtn.node);
      const crewBackAudit = auditScreen(endgameGame, ui, w, h, `crew-back/${w}x${h}`);
      assert.ok(
        crewBackAudit.nodes.some((n) => n.id === 'jr.crew.build'),
        `${w}x${h}: clicking bld.mode.crew switches back to crew mode`,
      );
      assert.equal(
        crewBackAudit.nodes.some((n) => n.id === 'bld.mode.crew'),
        false,
        `${w}x${h}: bld.mode.crew absent while in crew mode`,
      );
    }

    // 3. Enter Build mode and thoroughly audit BOTH starter & maxed endgame builds across 320x240 & 480x270
    const openNow = collectAbsNodes(journalScreen(journalView(endgameGame, () => {}), uiNav)).find(
      (n) => n.id === 'jr.crew.build',
    );
    assert.ok(openNow, 'jr.crew.build available to enter build mode');
    activateNode(openNow.node);

    const scenarios: readonly [string, PlayGame][] = [
      ['starter', starterGame],
      ['endgame', endgameGame],
    ];

    for (const [label, game] of scenarios) {
      for (const [w, h] of [[320, 240], [480, 270]] as const) {
        const ui = makeUi(w, h);
        const baseTag = `${label}/${w}x${h}`;
        const base = auditScreen(game, ui, w, h, `${baseTag}/init`);

        // Assert every canonical Build spread node ID exists
        for (const reqId of [
          'bld.mode.crew',
          'bld.weapon',
          'bld.armor',
          'bld.wing',
          'bld.relic.0',
          'bld.relic.1',
          'bld.relic.2',
          'bld.relic.3',
          'bld.relic.4',
          'bld.flask.0',
          'bld.flask.1',
          'bld.flask.2',
          'bld.flask.3',
          'bld.flask.4',
          'bld.flask.5',
          'bld.trial.0',
          'bld.trial.1',
          'bld.trial.2',
          'bld.trial.3',
          'bld.trial.4',
        ]) {
          assert.ok(
            base.nodes.some((n) => n.id === reqId),
            `${baseTag}: required node "${reqId}" present`,
          );
        }

        // Click every relic slot bld.relic.0..4 and audit layout & overlaps
        for (let r = 0; r < 5; r++) {
          const cur = auditScreen(game, ui, w, h, `${baseTag}/pre-relic-${r}`);
          const relicNode = cur.nodes.find((n) => n.id === `bld.relic.${r}`);
          assert.ok(relicNode, `${baseTag}: bld.relic.${r} exists`);
          activateNode(relicNode.node);
          auditScreen(game, ui, w, h, `${baseTag}/relic-${r}`);
        }

        // Click every Crucible trial row bld.trial.0..4 and audit layout & overlaps
        for (let t = 0; t < 5; t++) {
          const cur = auditScreen(game, ui, w, h, `${baseTag}/pre-trial-${t}`);
          const trialNode = cur.nodes.find((n) => n.id === `bld.trial.${t}`);
          assert.ok(trialNode, `${baseTag}: bld.trial.${t} exists`);
          activateNode(trialNode.node);
          auditScreen(game, ui, w, h, `${baseTag}/trial-${t}`);
        }

        // Exercise ArrowUp / ArrowDown keyboard navigation across Build trials/rows
        for (let step = 0; step < 3; step++) {
          const cur = auditScreen(game, ui, w, h, `${baseTag}/key-up-pre-${step}`);
          cur.screen.on?.key?.(keyEv('ArrowUp'));
          auditScreen(game, ui, w, h, `${baseTag}/key-up-${step}`);
        }
        for (let step = 0; step < 3; step++) {
          const cur = auditScreen(game, ui, w, h, `${baseTag}/key-down-pre-${step}`);
          cur.screen.on?.key?.(keyEv('ArrowDown'));
          auditScreen(game, ui, w, h, `${baseTag}/key-down-${step}`);
        }
      }
    }
  } finally {
    // Restore shared journal kept state cleanly to section='guide' and crewMode='crew'
    const uiClean = makeUi(480, 270);
    const vClean = journalView(endgameGame, () => {});
    vClean.onSection('crew');
    const cleanNodes = collectAbsNodes(journalScreen(journalView(endgameGame, () => {}), uiClean));
    const exitBuild = cleanNodes.find((n) => n.id === 'bld.mode.crew');
    if (exitBuild) activateNode(exitBuild.node);
    journalView(endgameGame, () => {}).onSection('guide');
  }

  assert.deepEqual(
    violations,
    [],
    `Loadout & Build Inspector page layout violations found:\n${violations.join('\n')}`,
  );
});
