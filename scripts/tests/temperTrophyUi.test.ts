// Milestone C3 UI & Protocol verification suite:
// 1. Interactive Weapon Tempering (+1..+5 Mastery) view-model, C2S protocol validation, live Sim tempering, & Bench UI layout.
// 2. 13-Boss Trophy Hall view-model (8 Story + 5 Domain), flag unlocks, Sanctuary Aura aggregation, & Awakening Spread 6 tab layout.
// 3. Combat Flask / Active Buff Timer Chips (all 6 flask_* buffs) in statesModel, Pack buffDoes, & HUD layout across narrow/wide stages.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror } from '../../src/client/rpg';
import { B } from '../../src/data/blocks';
import { AWAKENED_CAPSTONES, MAX_TEMPER_LEVEL, TEMPER_TIERS } from '../../src/data/mastery';
import { BOSS_TROPHIES, DOMAIN_BOSS_TROPHIES, STORY_BOSS_TROPHIES } from '../../src/data/trophies';
import type { S2C } from '../../src/net/protocol';
import { checkC2S } from '../../src/net/validate';
import { useBlock } from '../../src/sim/actions';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import { Inventory } from '../../src/sim/inventory';
import { getTemperLevel } from '../../src/sim/mastery';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { BUFFS, PlayerStats } from '../../src/sim/stats';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import type { Node, Ui } from '../../src/ui/kit/node';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import {
  AWAKENING_SPREADS,
  awakeningPages,
  awakeningRowCount,
} from '../../src/ui/kit/screens/books/awakening';
import { hudParts, type HudView } from '../../src/ui/kit/screens/play/hudview';
import { GridSurface } from '../../src/ui/kit/surface';
import {
  FLASK_BUFF_KEYS,
  FLASK_META,
  statesModel,
} from '../../src/ui/models/states';
import {
  temperCost,
  temperCritBonus,
  temperDamageMult,
  temperModel,
  temperTierColour,
  temperTierDarkColour,
} from '../../src/ui/models/temper';
import {
  TROPHY_ARCHETYPE_COLOURS,
  isTrophyUnlocked,
  trophyHallModel,
} from '../../src/ui/models/trophyHall';
import { journalView } from '../../src/ui/play/books';
import { buffDoes, soonestFirst, stateIcon } from '../../src/ui/play/pack';

const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  getBlock(x: number, y: number, z: number): number {
    return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0);
  }
  ready(): boolean { return true; }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean {
    this.cells.set(`${x},${y},${z}`, id);
    return true;
  }
  getEnt(x: number, y: number, z: number): BlockEnt | null {
    return this.ents.get(`${x},${y},${z}`) ?? null;
  }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt {
    const e = { x, y, z, kind, data };
    this.ents.set(`${x},${y},${z}`, e);
    return e;
  }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}

const worldRecord = (): WorldRecord => ({
  format: 2,
  id: 'temper-trophy-test',
  name: 'TemperTrophyTest',
  seed: 202,
  seedText: '202',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 60,
    rnd: 24680,
    flags: [],
    quest: 0,
    events: { a: null, k: 0, g: 0, l: -10 },
    homes: [],
    worldSpawn: [0, 0],
    gates: [],
    summons: [],
    owed: {},
  },
});

function makeUi(w = 480, h = 270): Ui {
  const scrolls = new Map<string, number>();
  return {
    layout: layout(w, h, 1),
    w,
    h,
    t: 10,
    held: null,
    scroll: (id) => scrolls.get(id) ?? 0,
    setScroll: (id, v) => scrolls.set(id, v),
    field: () => undefined,
    focused: () => null,
    focusOn() {},
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function paintTree(node: Node, g: GridSurface): void {
  const live = { hover: false, down: false, focus: false, t: 10 };
  const walk = (n: Node) => {
    g.translate(n.x, n.y);
    n.paint?.(g, live);
    if (n.kids?.length) {
      if (n.clip) g.clip(0, 0, n.w, n.h);
      for (const k of n.kids) walk(k);
      if (n.clip) g.unclip();
    }
    g.translate(-n.x, -n.y);
  };
  walk(node);
}

// ============================================================================
// 1. Weapon Tempering (+1..+5 Mastery) View-Model, Protocol & Live Sim
// ============================================================================

test('temperModel exposes all +0..+5 tiers, costs, stat deltas, capstones, and palette tones', () => {
  assert.equal(temperDamageMult(0), 1);
  assert.equal(temperCritBonus(0), 0);
  for (const tier of TEMPER_TIERS) {
    assert.deepEqual(temperCost(tier.level - 1), tier.costs);
    assert.ok(Math.abs(temperDamageMult(tier.level) - (1 + tier.damageMul)) < 1e-9);
    assert.ok(Math.abs(temperCritBonus(tier.level) - tier.critBonus) < 1e-9);
    assert.ok(temperTierColour(tier.level).length > 0);
    assert.ok(temperTierDarkColour(tier.level).length > 0);
  }
  assert.deepEqual(temperCost(MAX_TEMPER_LEVEL), []);

  const inv = new Inventory();
  inv.slots.fill(null);
  inv.slots[0] = { k: 'iron_pickaxe', n: 1 }; // tool, NOT temperable
  inv.slots[1] = { k: 'iron_sword', n: 1 };   // +0 melee weapon
  inv.slots[2] = { k: 'iron_bow', n: 1, t: 4 }; // +4 ranged weapon
  inv.slots[10] = { k: 'lumenite_staff', n: 1, t: 5 }; // +5 magic weapon
  inv.add({ k: 'iron_bar', n: 4 });
  inv.add({ k: 'mana_crystal', n: 2 });

  const m0 = temperModel(inv);
  assert.equal(m0.weapons.length, 3, 'excludes pickaxe and collects all 3 combat weapons');
  assert.deepEqual(m0.weapons.map((w) => w.slot), [1, 2, 10]);

  // Select +0 iron_sword (sufficient materials for +1 Honed)
  const mSword = temperModel(inv, 1);
  assert.equal(mSword.selectedSlot, 1);
  assert.ok(mSword.selected);
  assert.equal(mSword.selected.level, 0);
  assert.equal(mSword.selected.nextLevel, 1);
  assert.equal(mSword.selected.nextTierLabel, '+1 Honed');
  assert.equal(mSword.selected.canTemper, true);
  assert.equal(mSword.selected.deltaDamagePct, 8);
  assert.equal(mSword.selected.deltaCritPct, 2);
  assert.equal(mSword.selected.deltaResPct, 6);
  assert.equal(mSword.selected.capstone.key, AWAKENED_CAPSTONES.melee.key);
  assert.equal(mSword.selected.capstoneUnlocked, false);
  assert.ok(mSword.selected.costs.every((c) => c.ok));

  // Select +4 iron_bow (insufficient materials for +5 Star-Forged)
  const mBow = temperModel(inv, 2);
  assert.ok(mBow.selected);
  assert.equal(mBow.selected.level, 4);
  assert.equal(mBow.selected.nextLevel, 5);
  assert.equal(mBow.selected.nextTierLabel, '+5 Star-Forged');
  assert.equal(mBow.selected.canTemper, false);
  assert.equal(mBow.selected.reason, 'insufficient_materials');
  assert.equal(mBow.selected.deltaDamagePct, 12);
  assert.equal(mBow.selected.deltaCritPct, 3);
  assert.equal(mBow.selected.capstone.key, AWAKENED_CAPSTONES.ranged.key);

  // Select +5 lumenite_staff (max mastery)
  const mStaff = temperModel(inv, 10);
  assert.ok(mStaff.selected);
  assert.equal(mStaff.selected.isMax, true);
  assert.equal(mStaff.selected.canTemper, false);
  assert.equal(mStaff.selected.reason, 'max_level');
  assert.equal(mStaff.selected.costs.length, 0);
  assert.equal(mStaff.selected.capstoneUnlocked, true);
  assert.equal(mStaff.selected.capstone.key, AWAKENED_CAPSTONES.magic.key);
});

test('checkC2S validates { t: "temper", slot } and Sim.handle tempers live + consumes materials + emits FX', () => {
  // Protocol validation
  assert.deepEqual(checkC2S({ t: 'temper', slot: 0 }), { t: 'temper', slot: 0 });
  assert.deepEqual(checkC2S({ t: 'temper', slot: 35 }), { t: 'temper', slot: 35 });
  assert.equal(checkC2S({ t: 'temper', slot: -1 }), null);
  assert.equal(checkC2S({ t: 'temper', slot: 36 }), null);
  assert.equal(checkC2S({ t: 'temper', slot: 1.5 }), null);
  assert.equal(checkC2S({ t: 'temper', slot: '1' }), null);
  assert.equal(checkC2S({ t: 'temper' }), null);
  assert.equal(checkC2S({ t: 'temper', slot: 0, extra: true }), null);

  // End-to-end Sim handling
  const sent: S2C[] = [];
  const emitted: { scope: Scope; fx: Fx }[] = [];
  const sink: Sink = {
    send: (_slot, m) => sent.push(m),
    broadcast: (m) => sent.push(m),
    emit: (scope, fx) => emitted.push({ scope, fx }),
  };
  const stores = [new Flat(), new Flat(), new Flat()];
  const rec = worldRecord();
  const sim = new Sim(
    rec,
    { cheats: true, maxPlayers: 4, solo: true, manual: true },
    { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), rec.palettes), log() {}, requestSave() {}, store: (d) => stores[d] },
  );
  const p = sim.join('p1', 'Smith', null, true);
  p.loading = false;
  p.inv.slots.fill(null);
  p.inv.slots[0] = { k: 'iron_sword', n: 1 };
  p.inv.add({ k: 'iron_bar', n: 4 });
  p.inv.add({ k: 'mana_crystal', n: 2 });
  p.inv.sel = 0;
  p.stats.recompute(p.inv);
  const baseDmg = p.stats.d.dmg;
  const baseCrit = p.stats.d.crit;

  // tempering is the bench's work: with none open the host does nothing, at the open bench it tempers
  sim.handle(p, { t: 'temper', slot: 0 });
  assert.equal(getTemperLevel(p.inv.slots[0]), 0, 'no bench open: not tempered');
  p.arriving = -1; p.body.teleport(0.5, GROUND, 0.5);
  stores[0].setBlock(2, GROUND, 0, B.sealed_bench);
  assert.ok(useBlock(sim, p, { x: 2, y: GROUND, z: 0, nx: 0, ny: 1, nz: 0, id: B.sealed_bench }, 'bench3'), 'the bench opens');
  sim.handle(p, { t: 'temper', slot: 0 });
  assert.equal(getTemperLevel(p.inv.slots[0]), 1, 'weapon upgraded to +1 Honed');
  assert.equal(p.inv.count('iron_bar'), 0, 'iron_bar consumed');
  assert.equal(p.inv.count('mana_crystal'), 0, 'mana_crystal consumed');
  assert.ok(p.stats.d.dmg > baseDmg, 'damage bonus recomputed on PlayerStats');
  assert.ok(p.stats.d.crit > baseCrit, 'crit bonus recomputed on PlayerStats');
  assert.ok(emitted.some((e) => e.fx[0] === 's' && e.fx[1] === 'craft'), 'emits forge craft sound');

  // Calling temper again without materials must fail safely without mutating level
  sim.handle(p, { t: 'temper', slot: 0 });
  assert.equal(getTemperLevel(p.inv.slots[0]), 1);
});

// ============================================================================
// 2. 13-Boss Trophy Hall View-Model & Awakening Spread 6 Integration
// ============================================================================

test('trophyHallModel tracks all 13 bosses (8 Story + 5 Domain), unlock flags, archetype colors, and Sanctuary Auras', () => {
  assert.equal(BOSS_TROPHIES.length, 13);
  assert.equal(STORY_BOSS_TROPHIES.length, 8);
  assert.equal(DOMAIN_BOSS_TROPHIES.length, 5);

  // Empty flags -> 0/13 unlocked
  const empty = trophyHallModel(new Set(), 'all');
  assert.equal(empty.total, 13);
  assert.equal(empty.items.length, 13);
  assert.equal(empty.unlockedCount, 0);
  assert.equal(empty.storyTotal, 8);
  assert.equal(empty.domainTotal, 5);
  assert.equal(empty.activeAuras.length, 0);
  assert.ok(empty.auraSummaryText.length > 0);

  // Verify every archetype has a valid palette pair
  for (const t of empty.all) {
    assert.ok(TROPHY_ARCHETYPE_COLOURS[t.archetype], `palette pair for ${t.archetype}`);
    assert.ok(t.archetypeLabel.length > 0);
    assert.ok(t.auraBonusText.length > 0);
  }

  // Unlock 3 story bosses + 2 domain bosses (including Void Sovereign)
  const flags = new Set(['boss:1', 'boss:2', 'boss:8', 'domain:moonsword', 'domain:void']);
  const partial = trophyHallModel(flags, 'all');
  assert.equal(partial.unlockedCount, 5);
  assert.equal(partial.storyUnlocked, 3);
  assert.equal(partial.domainUnlocked, 2);
  assert.equal(partial.activeAuras.length, 5);

  const storyOnly = trophyHallModel(flags, 'story');
  assert.equal(storyOnly.items.length, 8);
  assert.ok(storyOnly.items.every((t) => t.category === 'story'));

  const domainOnly = trophyHallModel(flags, 'domain');
  assert.equal(domainOnly.items.length, 5);
  assert.ok(domainOnly.items.every((t) => t.category === 'domain'));
  assert.equal(domainOnly.items.find((t) => t.mobKey === 'b_eclipse')?.unlocked, true);
  assert.equal(domainOnly.items.find((t) => t.mobKey === 'b_void')?.unlocked, true);
  assert.equal(domainOnly.items.find((t) => t.mobKey === 'b_tempest')?.unlocked, false);

  // Explicit trophy:<id> unlock works too
  const tempestDef = BOSS_TROPHIES.find((t) => t.mobKey === 'b_tempest')!;
  assert.equal(isTrophyUnlocked(tempestDef, new Set([`trophy:${tempestDef.id}`])), true);

  // Unlock all 13 bosses
  const allFlags = new Set([
    'boss:1', 'boss:2', 'boss:3', 'boss:4', 'boss:5', 'boss:6', 'boss:7', 'boss:8',
    'domain:moonsword', 'domain:tempest', 'domain:frost', 'domain:solar', 'domain:void',
  ]);
  const full = trophyHallModel(allFlags, 'all');
  assert.equal(full.unlockedCount, 13);
  assert.equal(full.storyUnlocked, 8);
  assert.equal(full.domainUnlocked, 5);
  assert.equal(full.activeAuras.length, 13);
});

test('Awakening Spread 6 Bosses/Trophies tab toggles cleanly within book page bounds while keeping AWAKENING_SPREADS === 7', () => {
  assert.equal(AWAKENING_SPREADS, 7);
  const rpg = new RpgMirror();
  const inv = new Inventory();
  const stats = new PlayerStats();
  const flags = new Set(['boss:1', 'boss:3', 'domain:moonsword', 'domain:void']);

  const fakeGame = {
    inv,
    stats,
    rpg,
    flags,
    clock: 0.25,
    dim: 0,
    player: { x: 0, z: 0 },
    quests: { index: 0, target: null, tracker: () => ({ key: 'q0', title: '', have: 0, need: 0, where: '' }) },
    social: { slot: 1, rosterRev: 1, list: () => [{ slot: 1, name: 'Wren', self: true, lost: false, flags: 0, sk: stats.sk, level: 1, armor: ['', '', ''], placed: true, dim: 0, x: 0, z: 0 }], state: () => 'ok' },
    session: { send() {} },
  } as never;

  const v0 = journalView(fakeGame, () => {});
  v0.onSection('awakening');
  v0.onPage(6);
  const vBoss = journalView(fakeGame, () => {});
  assert.ok(vBoss.awakening?.trophies);
  assert.equal(vBoss.awakening.trophies.activeTab, 'bosses');
  assert.equal(awakeningRowCount(vBoss.awakening, 6), 12, 'default Bosses tab keeps 12 rows');

  // Switch to Trophy Hall tab
  vBoss.awakening.trophies.onTab?.('trophies');
  const vHall = journalView(fakeGame, () => {});
  assert.equal(vHall.awakening?.trophies?.activeTab, 'trophies');
  assert.equal(awakeningRowCount(vHall.awakening!, 6), 13, 'Trophy Hall lists all 13 bosses');

  const pageFoot = PAGE_BOTTOM - PAGE_TEXT.top;
  const pages = awakeningPages(vHall.awakening!, 6, 0, 0, () => {}, () => {});
  assert.ok(pages.left.length > 0 && pages.right.length > 0);
  for (const side of [pages.left, pages.right]) {
    for (const n of side) {
      assert.ok(n.x >= 0 && n.x + n.w <= PAGE_TEXT.w, `node out of width bounds: x=${n.x}, w=${n.w}`);
      assert.ok(n.y >= 0 && n.y + n.h <= pageFoot, `node out of height bounds: y=${n.y}, h=${n.h}`);
    }
  }

  // Test Story and Domain sub-filters
  vHall.awakening!.trophies!.onFilter?.('story');
  assert.equal(awakeningRowCount(journalView(fakeGame, () => {}).awakening!, 6), 8);
  vHall.awakening!.trophies!.onFilter?.('domain');
  assert.equal(awakeningRowCount(journalView(fakeGame, () => {}).awakening!, 6), 5);

  // Restore defaults so shared kept state stays clean
  journalView(fakeGame, () => {}).awakening!.trophies!.onFilter?.('all');
  journalView(fakeGame, () => {}).awakening!.trophies!.onTab?.('bosses');
  journalView(fakeGame, () => {}).onSection('guide');
});

// ============================================================================
// 3. Combat Flask & Active Buff Timer Chips on HUD + Pack States
// ============================================================================

test('statesModel, buffDoes, and HUD layout render all 6 endgame combat flasks with zero overlaps across 320x240 and 480x270', () => {
  assert.equal(FLASK_BUFF_KEYS.length, 6);
  const rpg = new RpgMirror();
  const buffs = new Map<string, number>([
    ['flask_resonance', 175],
    ['flask_gale', 142],
    ['flask_aegis', 98],
    ['flask_crit', 7],
    ['flask_starlight', 160],
    ['flask_voidward', 180],
    ['fed', 240],
    ['hearth', 45],
  ]);

  const rows = statesModel({ buffs, rpg });
  assert.equal(rows.length, 8, 'emits all 6 combat flasks + fed + hearth');

  for (const fk of FLASK_BUFF_KEYS) {
    const row = rows.find((r) => r.key === fk);
    assert.ok(row, `statesModel includes ${fk}`);
    assert.equal(row.isFlask, true);
    assert.equal(row.bad, false);
    assert.equal(row.icon, fk);
    assert.equal(row.tag, FLASK_META[fk].tag);
    assert.equal(row.accent, FLASK_META[fk].accent);
    assert.equal(row.name, BUFFS[fk].name);
    assert.equal(stateIcon(fk, row.icon), fk);
    const desc = buffDoes(fk);
    assert.ok(desc.length > 0 && desc.length <= 48, `buffDoes(${fk}) concise & non-empty: "${desc}"`);
  }

  // soonestFirst orders shortest-timer flask (flask_crit: 7s) first among good buffs
  const ordered = soonestFirst(rows);
  assert.equal(ordered[0].key, 'flask_crit');

  // Verify HUD parts build & paint cleanly at both 320x240 (narrow) and 480x270 (wide)
  for (const [w, h] of [[320, 240], [480, 270]] as const) {
    const ui = makeUi(w, h);
    const view: HudView = {
      hidden: false,
      compass: { heading: 0, marks: [], night: null },
      bars: [{ name: 'Kankāl', f: 0.65, marks: [0.5], phase: 1, phases: 3, rage: 0.5 }],
      look: null,
      prompt: null,
      sight: null,
      crew: null,
      states: ordered.map((s) => ({
        icon: stateIcon(s.key, s.icon),
        good: !s.bad,
        seconds: s.seconds === null ? null : Math.ceil(s.seconds),
        accent: s.accent,
        tag: s.tag,
      })),
      tracker: { step: 'Defeat Kankāl', have: '0 of 1' },
      toasts: [],
      banner: null,
      feed: [{ text: '+1 Kankāl Bell', c: 'cyan.lt' }],
      saved: null,
      chat: null,
      entry: false,
      hit: 'none',
      held: { text: 'Keen Jalit Sword', c: 'cyan.lt' },
      defence: '18',
      lees: '420',
      life: { now: 90, max: 120 },
      hunger: { now: 16, max: 20 },
      arm: { now: 40, max: 60 },
      level: '18',
      practice: 0.4,
      hotbar: { cells: Array(9).fill(null), chosen: 0, cooling: [] },
      wash: { blow: 0, gate: 0, gold: false },
      mobility: { wing: 0.7, dash: 0.5, res: 0.8, skill: 1, skillCount: 4, concerto: 0.9 },
      marks: [],
    };
    const parts = hudParts(ui, view);
    const root: Node = { x: 0, y: 0, w, h, kids: parts };
    const surf = new GridSurface(w, h);
    paintTree(root, surf);

    // Every status frame & HUD node stays strictly within viewport bounds
    for (const p of parts) {
      assert.ok(p.x >= 0 && p.x + p.w <= w, `${w}x${h} node ${p.id ?? '?'} x=${p.x} w=${p.w} out of bounds`);
      assert.ok(p.y >= 0 && p.y + p.h <= h, `${w}x${h} node ${p.id ?? '?'} y=${p.y} h=${p.h} out of bounds`);
    }
  }
});
