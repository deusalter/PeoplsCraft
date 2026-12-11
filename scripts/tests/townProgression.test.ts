// Living Town Progression, Expanded NPC Stocks, Hearth Aura, Repeatable Bounties, and Daily Waystone Charges tests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AWAKENING_ACTS } from '../../src/data/awakening';
import { B } from '../../src/data/blocks';
import { BOUNTIES, type BountyRegion, bountiesForRank, bountyOf } from '../../src/data/bounties';
import { ITEMS } from '../../src/data/items';
import { MOBS } from '../../src/data/mobs';
import { NPCS } from '../../src/data/npcs';
import { RECIPES } from '../../src/data/recipes';
import { STORE_SPECS } from '../../src/data/stores';
import type { S2C } from '../../src/net/protocol';
import { importAwakening } from '../../src/sim/awakening';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import { Inventory, type Slot, takeCraft } from '../../src/sim/inventory';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { goods } from '../../src/sim/rules';
import { Sim } from '../../src/sim/sim';
import { PlayerStats } from '../../src/sim/stats';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import {
  BOUNTY_ACTIVE_MAX,
  BOUNTY_BOARD_MAX,
  TOWN_AURA_R,
  TOWN_RANKS,
  bountyMsg,
  computeTownRank,
  consumeWaystoneCharge,
  countClearedActs,
  countDefeatedBosses,
  ensureBountyBoard,
  freeChargesLeft,
  recordBountyKill,
  recordBountyLandmark,
  recordBountyStore,
  tickTownProgression,
  townHubOf,
  townWireFor,
} from '../../src/sim/townProgression';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { LANDMARK_KINDS } from '../../src/world/gen/landmarks';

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
  id: 'town',
  name: 'TownProgressionTest',
  seed: 101,
  seedText: '101',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.25,
    tick: 60,
    rnd: 24681,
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

interface Rig {
  sim: Sim;
  store: Flat;
  p: SimPlayer;
  ev: [Scope, Fx][];
  sent: [number, S2C][];
  saves: () => number;
}

function rig(): Rig {
  const store = new Flat();
  const ev: [Scope, Fx][] = [];
  const sent: [number, S2C][] = [];
  let saveCount = 0;
  const sink: Sink = {
    emit: (to, e) => { ev.push([to, e]); },
    send: (slot, m) => { sent.push([slot, m]); },
    broadcast: () => {},
  };
  const sim = new Sim(
    worldRecord(),
    { cheats: true, maxPlayers: 4, solo: true, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log: () => {},
      requestSave: () => { saveCount++; },
    },
  );
  const p = sim.join('hero', 'Hero', null, true);
  p.loading = false;
  p.arriving = -1;
  p.stalled = false;
  p.body.teleport(0.5, GROUND, 0.5);
  p.stats.recompute(p.inv);
  return { sim, store, p, ev, sent, saves: () => saveCount };
}

const RESIDENT_KEYS = ['wayfinder', 'provisioner', 'smith', 'apothecary', 'tinker', 'runescribe', 'beastcaller', 'deserter'] as const;

function houseNpcs(sim: Sim, count: number, x = 0, y = GROUND, z = 0): void {
  sim.shared.homes = [];
  for (let i = 0; i < count; i++) {
    sim.shared.homes.push({ x: x + i * 2, y, z, npc: RESIDENT_KEYS[i % RESIDENT_KEYS.length] });
  }
}

function defeatBosses(sim: Sim, count: number): void {
  for (let i = 1; i <= 8; i++) sim.delFlag('boss:' + i);
  for (let i = 1; i <= Math.min(8, count); i++) sim.addFlag('boss:' + i);
}

function setTownRank(sim: Sim, targetRank: 1 | 2 | 3 | 4 | 5): void {
  const def = TOWN_RANKS[targetRank - 1];
  houseNpcs(sim, def.minHoused);
  defeatBosses(sim, def.minBosses);
  tickTownProgression(sim);
}

function npcByKey(key: string) {
  const found = NPCS.find((n) => n.key === key);
  assert.ok(found, `missing NPC definition: ${key}`);
  return found;
}

function soldKeys(npcKey: string, flags: ReadonlySet<string>): Set<string> {
  return new Set(goods(npcByKey(npcKey), flags).map((g) => g[0]));
}

// =================================================================================================
// 1. Town Rank progression (Ranks 1..5)
// =================================================================================================

test('computeTownRank climbs cleanly across Ranks 1..5 and respects housed/boss/score thresholds', () => {
  assert.equal(TOWN_RANKS.length, 5);

  const r1 = computeTownRank(0, 0, 0);
  assert.equal(r1.rank, 1);
  assert.equal(r1.def.key, 'outpost');
  assert.equal(r1.score, 0);

  // High score without minHoused or minBosses stays gated at the lower rank
  assert.equal(computeTownRank(1, 8, 4).rank, 1); // score 18, but housed < 2
  assert.equal(computeTownRank(7, 0, 0).rank, 1); // score 14, but bosses < 1
  assert.equal(computeTownRank(3, 5, 3).rank, 2); // score 17, but housed < 4

  // Exact climb through Outpost (1) -> Hamlet (2) -> Settlement (3) -> Stronghold (4) -> Citadel (5)
  const r2 = computeTownRank(2, 1, 0); // score 2*2 + 1 + 0 = 5 >= 4
  assert.equal(r2.rank, 2);
  assert.equal(r2.def.key, 'hamlet');
  assert.equal(r2.score, 5);

  const r3 = computeTownRank(4, 3, 1); // score 8 + 3 + 2 = 13 >= 9
  assert.equal(r3.rank, 3);
  assert.equal(r3.def.key, 'settlement');
  assert.equal(r3.score, 13);

  const r4 = computeTownRank(6, 5, 2); // score 12 + 5 + 4 = 21 >= 15
  assert.equal(r4.rank, 4);
  assert.equal(r4.def.key, 'stronghold');
  assert.equal(r4.score, 21);

  const r5 = computeTownRank(7, 8, 4); // score 14 + 8 + 8 = 30 >= 22
  assert.equal(r5.rank, 5);
  assert.equal(r5.def.key, 'citadel');
  assert.equal(r5.score, 30);

  // Awakening acts can push score over the bar when housed & bosses already meet minimums
  const base5 = computeTownRank(7, 8, 0); // score 14 + 8 + 0 = 22 >= 22
  assert.equal(base5.rank, 5);
  assert.equal(computeTownRank(2, 1, 0).score, 5);
  assert.equal(computeTownRank(2, 1, 2).score, 9);

  // Negative & out-of-range inputs are safely clamped
  const neg = computeTownRank(-3, -2, -5);
  assert.equal(neg.rank, 1);
  assert.equal(neg.score, 0);
  const clampedActs = computeTownRank(0, 0, 99);
  assert.equal(clampedActs.score, 8); // max 4 acts * 2
});

test('tickTownProgression updates town:rank.2..5 flags, counts bosses & Awakening Acts, emits rank-up feedback, and syncs wire', () => {
  const { sim, p, ev, sent } = rig();

  // Initially Rank 1: no hub, no rank flags
  assert.equal(townHubOf(sim), null);
  tickTownProgression(sim);
  assert.equal(sim.shared.townRank ?? 1, 1);
  for (let r = 2; r <= 5; r++) assert.equal(sim.flags.has('town:rank.' + r), false);

  // Unoccupied home does not establish a hub or count as housed
  sim.shared.homes.push({ x: 10, y: GROUND, z: -4, npc: null });
  assert.equal(townHubOf(sim), null);

  // Climb to Rank 2 (Hamlet): 2 housed NPCs + 1 boss
  ev.length = 0;
  sent.length = 0;
  houseNpcs(sim, 2, 10, GROUND, -4);
  defeatBosses(sim, 1);
  tickTownProgression(sim);
  assert.deepEqual(townHubOf(sim), [10, GROUND, -4]);
  assert.equal(sim.shared.townRank, 2);
  assert.equal(sim.flags.has('town:rank.2'), true);
  assert.equal(sim.flags.has('town:rank.3'), false);
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'quest'));
  const townMsg = sent.find(([, m]) => m.t === 'town');
  assert.ok(townMsg, 'expected town sync wire packet on rank change');
  if (townMsg && townMsg[1].t === 'town') {
    assert.equal(townMsg[1].rank, 2);
    assert.equal(townMsg[1].housed, 2);
    assert.equal(townMsg[1].bosses, 1);
  }

  // Climb to Rank 3 (Settlement): 4 housed + 3 bosses + Act I cleared via Awakening state
  importAwakening(p, { completed: [...AWAKENING_ACTS[0].milestoneKeys] });
  assert.equal(countClearedActs(sim), 1);
  houseNpcs(sim, 4);
  defeatBosses(sim, 3);
  tickTownProgression(sim);
  assert.equal(sim.shared.townRank, 3);
  assert.equal(sim.flags.has('town:rank.2'), true);
  assert.equal(sim.flags.has('town:rank.3'), true);
  assert.equal(sim.flags.has('town:rank.4'), false);

  // Climb to Rank 4 (Stronghold): 6 housed + 5 bosses
  houseNpcs(sim, 6);
  defeatBosses(sim, 5);
  tickTownProgression(sim);
  assert.equal(sim.shared.townRank, 4);
  assert.equal(sim.flags.has('town:rank.4'), true);
  assert.equal(sim.flags.has('town:rank.5'), false);

  // Climb to Rank 5 (Citadel): 7 housed + 8 bosses + domain bosses counted in countDefeatedBosses
  houseNpcs(sim, 7);
  defeatBosses(sim, 8);
  sim.addFlag('domain:moonsword');
  assert.equal(countDefeatedBosses(sim.flags), 9);
  tickTownProgression(sim);
  assert.equal(sim.shared.townRank, 5);
  for (let r = 2; r <= 5; r++) assert.equal(sim.flags.has('town:rank.' + r), true);

  // World-flag fallback for countClearedActs works when player Awakening completed list is empty
  importAwakening(p, { completed: [] });
  sim.addFlag('domain:tempest');
  sim.addFlag('domain:solar');
  assert.equal(countClearedActs(sim), 4);

  // Losing housed residents clears higher rank flags cleanly
  houseNpcs(sim, 2);
  tickTownProgression(sim);
  assert.equal(sim.shared.townRank, 2);
  assert.equal(sim.flags.has('town:rank.2'), true);
  assert.equal(sim.flags.has('town:rank.3'), false);
  assert.equal(sim.flags.has('town:rank.4'), false);
  assert.equal(sim.flags.has('town:rank.5'), false);
});

// =================================================================================================
// 2. Expanded NPC shop stocks across town:rank.2..5
// =================================================================================================

test('goods(npc, flags) unlocks tiered scrolls, materials, waystone_charge, town_pylon, and boss baits across Town Ranks 2..5', () => {
  const rankFlags = (rank: 1 | 2 | 3 | 4 | 5): Set<string> => {
    const f = new Set<string>();
    for (let r = 2; r <= rank; r++) f.add('town:rank.' + r);
    return f;
  };

  const expectedByNpc: Record<string, Record<2 | 3 | 4 | 5, readonly string[]>> = {
    wayfinder: {
      2: ['waystone_charge', 'scroll_gale_vault'],
      3: ['town_pylon', 'scroll_sand_step'],
      4: ['scroll_thunder_step'],
      5: [],
    },
    runescribe: {
      2: ['scroll_ember_brand', 'scroll_frost_ring'],
      3: ['scroll_tidal_surge'],
      4: ['scroll_prism_clone'],
      5: ['scroll_astral_well'],
    },
    smith: {
      2: ['lumenite', 'prism_crystal'],
      3: ['noctrium_bar'],
      4: ['aether_bar'],
      5: ['prism_bar', 'eclipse_bar'],
    },
    beastcaller: {
      2: ['verdant_idol', 'sunken_lure'],
      3: ['warden_bell', 'spore_censer'],
      4: ['storm_kite'],
      5: ['prism_lens'],
    },
    apothecary: {
      2: ['waystone_charge'],
      3: ['scroll_aurora_shroud'],
      4: ['seam_elixir'],
      5: [],
    },
    tinker: {
      2: ['waystone_charge', 'zipline_post'],
      3: ['town_pylon', 'scroll_iron_meteor'],
      4: ['scroll_gravity_well'],
      5: [],
    },
  };

  for (const [npcKey, tiers] of Object.entries(expectedByNpc)) {
    const baseStock = soldKeys(npcKey, rankFlags(1));
    // Verify none of the rank-gated items leak into Rank 1 stock
    for (const rank of [2, 3, 4, 5] as const) {
      for (const itemKey of tiers[rank]) {
        assert.ok(ITEMS.has(itemKey), `${npcKey} rank ${rank} item missing from ITEMS: ${itemKey}`);
        assert.equal(baseStock.has(itemKey), false, `${npcKey} should NOT sell ${itemKey} at Rank 1`);
      }
    }

    // Verify exact unlock rank for every gated item across Ranks 2..5
    for (const rank of [2, 3, 4, 5] as const) {
      const stock = soldKeys(npcKey, rankFlags(rank));
      for (const r of [2, 3, 4, 5] as const) {
        for (const itemKey of tiers[r]) {
          if (r <= rank) {
            assert.equal(stock.has(itemKey), true, `${npcKey} should sell ${itemKey} at Rank ${rank}`);
          } else {
            assert.equal(stock.has(itemKey), false, `${npcKey} should NOT sell ${itemKey} before Rank ${r} (at Rank ${rank})`);
          }
        }
      }
    }
  }
});

// =================================================================================================
// 3. Passive Town Aura buffs (regen, stamina/exhaustion, mana regen, craft bonus, range/dim clear)
// =================================================================================================

test('Hearth Aura applies rank-scaled bonuses near housed NPCs in Overworld and clears when far away or in another dimension', () => {
  const { sim, p } = rig();

  // No housed NPCs -> no aura even at origin
  tickTownProgression(sim);
  assert.deepEqual(p.stats.townAura, { rank: 0, regen: 0, stamina: 0, craft: 0 });
  assert.equal(p.stats.buffs.has('town_aura'), false);

  // Unoccupied home nearby -> still no aura
  sim.shared.homes = [{ x: 0, y: GROUND, z: 0, npc: null }];
  tickTownProgression(sim);
  assert.equal(p.stats.townAura.rank, 0);
  assert.equal(p.stats.buffs.has('town_aura'), false);

  // Rank 1 housed NPC within TOWN_AURA_R -> Outpost aura active
  houseNpcs(sim, 1, 0, GROUND, 0);
  p.body.teleport(TOWN_AURA_R - 1, GROUND, 0);
  tickTownProgression(sim);
  assert.deepEqual(p.stats.townAura, {
    rank: TOWN_RANKS[0].rank,
    regen: TOWN_RANKS[0].regen,
    stamina: TOWN_RANKS[0].stamina,
    craft: TOWN_RANKS[0].craft,
  });
  assert.equal(p.stats.buffs.has('town_aura'), true);
  assert.equal(townWireFor(sim, p).aura, 1);

  // Climb to Rank 4 Stronghold -> aura scales up to Rank 4 values
  setTownRank(sim, 4);
  assert.deepEqual(p.stats.townAura, {
    rank: TOWN_RANKS[3].rank,
    regen: TOWN_RANKS[3].regen,
    stamina: TOWN_RANKS[3].stamina,
    craft: TOWN_RANKS[3].craft,
  });
  assert.equal(p.stats.buffs.has('town_aura'), true);
  assert.ok(p.stats.d.regen >= TOWN_RANKS[3].regen);
  assert.ok(p.stats.d.manaRegen >= TOWN_RANKS[3].stamina * 4);

  // Move outside TOWN_AURA_R -> aura clears completely
  p.body.teleport(TOWN_AURA_R + 40, GROUND, 0);
  tickTownProgression(sim);
  assert.deepEqual(p.stats.townAura, { rank: 0, regen: 0, stamina: 0, craft: 0 });
  assert.equal(p.stats.buffs.has('town_aura'), false);
  assert.equal(townWireFor(sim, p).aura, 0);

  // Return close to town -> aura re-applies
  p.body.teleport(2, GROUND, 2);
  tickTownProgression(sim);
  assert.equal(p.stats.townAura.rank, 4);
  assert.equal(p.stats.buffs.has('town_aura'), true);

  // Move to another dimension (dim = 1 Hollow) at exact same coordinates -> aura clears
  p.dim = 1;
  tickTownProgression(sim);
  assert.deepEqual(p.stats.townAura, { rank: 0, regen: 0, stamina: 0, craft: 0 });
  assert.equal(p.stats.buffs.has('town_aura'), false);

  // Move to Sky Islands (dim = 2) -> stays cleared
  p.dim = 2;
  tickTownProgression(sim);
  assert.equal(p.stats.townAura.rank, 0);

  // Return to Overworld but dead -> aura stays cleared
  p.dim = 0;
  p.stats.dead = true;
  tickTownProgression(sim);
  assert.equal(p.stats.townAura.rank, 0);
});

test('PlayerStats.tick slows stamina/exhaustion drain and accelerates arm mana & HP regen under Town Aura', () => {
  const baseInv = new Inventory();
  const auraInv = new Inventory();
  const base = new PlayerStats();
  const aura = new PlayerStats();

  const rank5 = TOWN_RANKS[4];
  aura.townAura = { rank: rank5.rank, regen: rank5.regen, stamina: rank5.stamina, craft: rank5.craft };
  aura.buffs.set('town_aura', 10);

  base.recompute(baseInv);
  aura.recompute(auraInv);

  assert.ok(aura.d.manaRegen > base.d.manaRegen, 'Town Aura should boost manaRegen stat');
  assert.ok(aura.d.regen > base.d.regen, 'Town Aura should boost HP regen stat');

  // Start both at low mana and damaged HP so we can measure regeneration directly
  base.mana = 5;
  aura.mana = 5;
  base.hp = 60;
  aura.hp = 60;
  base.exhaustion = 0;
  aura.exhaustion = 0;

  // Tick 10 seconds sprinting in 0.5s increments (refreshing town_aura buff as tickTownProgression does)
  for (let i = 0; i < 20; i++) {
    aura.buffs.set('town_aura', 6);
    base.tick(0.5, baseInv, true, true); // noHeal=true isolates exhaustion & mana regen cleanly
    aura.tick(0.5, auraInv, true, true);
  }

  assert.ok(
    aura.exhaustion < base.exhaustion,
    `expected slower exhaustion drain under Town Aura (${aura.exhaustion} < ${base.exhaustion})`,
  );
  // Rank 5 stamina = 0.50 -> exact 50% exhaustion rate reduction
  assert.ok(Math.abs(aura.exhaustion - base.exhaustion * 0.5) < 1e-6);

  assert.ok(
    aura.mana > base.mana,
    `expected faster arm mana regen under Town Aura (${aura.mana} > ${base.mana})`,
  );

  // Now verify HP regeneration triggers faster with Town Aura
  base.hp = 50;
  aura.hp = 50;
  for (let i = 0; i < 10; i++) {
    aura.buffs.set('town_aura', 6);
    base.tick(0.5, baseInv, false, false);
    aura.tick(0.5, auraInv, false, false);
  }
  assert.ok(aura.hp > base.hp, `expected faster HP regen under Town Aura (${aura.hp} > ${base.hp})`);
});

test('Town Aura craft bonus increases takeCraft modifier odds deterministically', () => {
  const bracerRecipe = RECIPES.find((r) => r.out === 'iron_bracer');
  assert.ok(bracerRecipe, 'iron_bracer recipe must exist');

  const makeGrid = (): Slot[] => [
    { k: 'iron_bar', n: 1 },
    { k: 'iron_bar', n: 1 },
    { k: 'iron_bar', n: 1 },
    { k: 'hide', n: 1 },
    null, null, null, null, null,
  ];

  // Boundary check: roll = 0.50 fails baseline 0.30 chance, but succeeds with Rank 5 craft bonus (0.30 + 0.42 = 0.72)
  const fixedSeq = (vals: number[]): (() => number) => {
    let i = 0;
    return () => vals[i++ % vals.length];
  };
  const noBonusOut = takeCraft(bracerRecipe, makeGrid(), fixedSeq([0.50, 0.25]), 9, 0);
  const rank5Out = takeCraft(bracerRecipe, makeGrid(), fixedSeq([0.50, 0.25]), 9, TOWN_RANKS[4].craft);
  assert.equal(noBonusOut.m, undefined, 'roll 0.50 should miss base 0.30 modifier chance');
  assert.ok(rank5Out.m !== undefined, 'roll 0.50 should hit Rank 5 boosted 0.72 modifier chance');

  // Cap check: modifier chance caps at 0.85 even for huge craftBonus
  const cappedMiss = takeCraft(bracerRecipe, makeGrid(), fixedSeq([0.86, 0.10]), 9, 0.99);
  assert.equal(cappedMiss.m, undefined, 'roll 0.86 should miss 0.85 modifier cap');

  // Seeded multi-trial comparison: craftBonus produces strictly more modified items than baseline
  const seeded = (seed: number): (() => number) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  };
  let baseMods = 0;
  let auraMods = 0;
  const rBase = seeded(777);
  const rAura = seeded(777);
  for (let i = 0; i < 200; i++) {
    if (takeCraft(bracerRecipe, makeGrid(), rBase, 9, 0).m) baseMods++;
    if (takeCraft(bracerRecipe, makeGrid(), rAura, 9, TOWN_RANKS[4].craft).m) auraMods++;
  }
  assert.ok(auraMods > baseMods, `expected more modifiers with Town Aura craft bonus (${auraMods} > ${baseMods})`);
});

// =================================================================================================
// 4. 16 Tiered Repeatable Bounties catalog integrity
// =================================================================================================

test('BOUNTIES catalog has >= 16 unique bounties covering all 4 regions, all 5 tiers, valid rewards, and valid targets', () => {
  assert.ok(BOUNTIES.length >= 16, `expected at least 16 bounties, got ${BOUNTIES.length}`);

  const tokenRe = /^[a-z_][a-z0-9_]*$/;
  const seenIds = new Set<string>();
  const regions = new Set<BountyRegion>();
  const tiers = new Set<number>();
  const landmarkSet = new Set<string>(LANDMARK_KINDS);

  for (const b of BOUNTIES) {
    assert.ok(!seenIds.has(b.id), `duplicate bounty id: ${b.id}`);
    seenIds.add(b.id);
    assert.match(b.id, tokenRe, `bounty id must be pure machine token: ${b.id}`);
    assert.equal(bountyOf(b.id), b);
    assert.ok(b.need >= 1, `bounty ${b.id} must require at least 1`);
    assert.ok(b.minRank >= 1 && b.minRank <= 5);
    assert.ok(b.reward.coins > 0, `bounty ${b.id} must award coins`);
    assert.ok(b.reward.xp > 0, `bounty ${b.id} must award xp`);

    regions.add(b.region);
    tiers.add(b.tier);

    // Every reward item must exist in ITEMS
    if (b.reward.items) {
      for (const [itemKey, qty] of b.reward.items) {
        assert.ok(ITEMS.has(itemKey), `bounty ${b.id} reward item missing from ITEMS: ${itemKey}`);
        assert.ok(qty >= 1, `bounty ${b.id} reward qty for ${itemKey} must be >= 1`);
      }
    }

    // Every target (primary + secondary targets list) must exist in its corresponding catalog
    const allTargets = [b.target, ...(b.targets ?? [])];
    for (const targetKey of allTargets) {
      if (b.kind === 'kill') {
        assert.ok(MOBS.has(targetKey), `bounty ${b.id} kill target missing from MOBS: ${targetKey}`);
      } else if (b.kind === 'landmark') {
        assert.ok(landmarkSet.has(targetKey), `bounty ${b.id} landmark target missing from LANDMARK_KINDS: ${targetKey}`);
      } else if (b.kind === 'store') {
        assert.ok(
          Object.prototype.hasOwnProperty.call(STORE_SPECS, targetKey),
          `bounty ${b.id} store target missing from STORE_SPECS: ${targetKey}`,
        );
      } else {
        assert.fail(`unexpected bounty kind: ${String(b.kind)}`);
      }
    }
  }

  assert.equal(bountyOf('nonexistent_bounty'), undefined);

  // Full coverage across all 4 regions and all 5 tiers
  for (const r of ['overworld', 'sand', 'hollow', 'islands'] as const) {
    assert.ok(regions.has(r), `missing region coverage: ${r}`);
  }
  for (const t of [1, 2, 3, 4, 5] as const) {
    assert.ok(tiers.has(t), `missing tier coverage: ${t}`);
  }

  // bountiesForRank monotonically expands from Rank 1 to Rank 5
  let prevLen = 0;
  for (let r = 1; r <= 5; r++) {
    const list = bountiesForRank(r);
    assert.ok(list.length >= prevLen);
    assert.ok(list.every((b) => b.minRank <= r));
    prevLen = list.length;
  }
  assert.equal(bountiesForRank(5).length, BOUNTIES.length);
});

// =================================================================================================
// 5. Bounty Board lifecycle & repeatability
// =================================================================================================

test('Bounty Board populates, enforces BOUNTY_ACTIVE_MAX=3, tracks kill/landmark/store progress, claims rewards, rotates fresh bounties, and refreshes', () => {
  const { sim, p, ev, saves } = rig();

  // Rank 1 populates eligible Overworld/Sand rank-1 bounties (4 exist at Rank 1)
  assert.equal(ensureBountyBoard(sim), true);
  const rank1Board = sim.shared.bounties ?? [];
  assert.equal(rank1Board.length, 4);
  for (const e of rank1Board) {
    const def = bountyOf(e.id)!;
    assert.equal(e.state, 0);
    assert.equal(def.minRank, 1);
    assert.ok(def.region === 'overworld' || def.region === 'sand');
  }

  // Upgrade to Rank 5 with all realms unlocked so full 6-slot board is active across all regions
  sim.addFlag('dim:1');
  sim.addFlag('dim:2');
  setTownRank(sim, 5);
  ensureBountyBoard(sim, true);
  assert.equal(sim.shared.bounties!.length, BOUNTY_BOARD_MAX);

  // Seed deterministic board containing one kill, one landmark, one store, and three more offered bounties
  sim.shared.bounties = [
    { id: 'ow_woodland_cull', state: 0, prog: 0, day: 0 },     // kill (need 6, targets: thornling/gelcap/gloomshade)
    { id: 'ow_briar_relic', state: 0, prog: 0, day: 0 },       // landmark (need 1, targets: briar_shrine/whispering_barrows)
    { id: 'sand_store_raid', state: 0, prog: 0, day: 0 },      // store (need 1, targets: sand_store/quarry_store)
    { id: 'hollow_spore_purge', state: 0, prog: 0, day: 0 },   // kill (extra 4th for cap test)
    { id: 'islands_air_vault', state: 0, prog: 0, day: 0 },
    { id: 'ow_tide_delve', state: 0, prog: 0, day: 0 },
  ];
  sim.shared.bountyDay = Math.floor(sim.shared.clock);

  // Progress before accepting must be ignored
  assert.equal(recordBountyKill(sim, 'thornling', 0), false);
  assert.equal(recordBountyLandmark(sim, 'briar_shrine'), false);
  assert.equal(recordBountyStore(sim, 'sand_store'), false);

  // Accept 3 bounties (up to BOUNTY_ACTIVE_MAX = 3)
  assert.equal(BOUNTY_ACTIVE_MAX, 3);
  assert.equal(bountyMsg(sim, p, { act: 'accept', id: 'ow_woodland_cull' }), true);
  assert.equal(bountyMsg(sim, p, { act: 'accept', id: 'ow_briar_relic' }), true);
  assert.equal(bountyMsg(sim, p, { act: 'accept', id: 'sand_store_raid' }), true);

  // 4th accept must be rejected by BOUNTY_ACTIVE_MAX cap
  ev.length = 0;
  assert.equal(bountyMsg(sim, p, { act: 'accept', id: 'hollow_spore_purge' }), false);
  assert.equal(sim.shared.bounties!.find((e) => e.id === 'hollow_spore_purge')?.state, 0);
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'error'));

  // Reject invalid accept/claim calls
  assert.equal(bountyMsg(sim, p, { act: 'accept', id: 'ow_woodland_cull' }), false); // already accepted
  assert.equal(bountyMsg(sim, p, { act: 'accept', id: 'unknown_id' }), false);
  assert.equal(bountyMsg(sim, p, { act: 'claim', id: 'ow_woodland_cull' }), false); // not ready yet

  // Advance kill bounty using both primary target ('thornling') and secondary targets ('gelcap', 'gloomshade')
  assert.equal(recordBountyKill(sim, 'bog_lurker', 0), false); // unrelated mob does not progress
  assert.equal(recordBountyKill(sim, 'thornling', 0), true);
  assert.equal(recordBountyKill(sim, 'gelcap', 0), true);
  assert.equal(recordBountyKill(sim, 'gloomshade', 0), true);
  const killEntry = sim.shared.bounties!.find((e) => e.id === 'ow_woodland_cull')!;
  assert.equal(killEntry.prog, 3);
  assert.equal(killEntry.state, 1);

  ev.length = 0;
  for (let i = 0; i < 3; i++) assert.equal(recordBountyKill(sim, 'thornling', 0), true);
  assert.equal(killEntry.prog, 6);
  assert.equal(killEntry.state, 2, 'kill bounty should transition to ready (state=2)');
  assert.ok(ev.some(([, e]) => e[0] === 's' && e[1] === 'quest'));

  // Further kills do not over-increment a ready bounty
  assert.equal(recordBountyKill(sim, 'thornling', 0), false);

  // Advance landmark bounty via secondary target ('whispering_barrows') -> ready
  assert.equal(recordBountyLandmark(sim, 'sun_obelisk'), false);
  assert.equal(recordBountyLandmark(sim, 'whispering_barrows'), true);
  const landmarkEntry = sim.shared.bounties!.find((e) => e.id === 'ow_briar_relic')!;
  assert.equal(landmarkEntry.prog, 1);
  assert.equal(landmarkEntry.state, 2);

  // Advance store bounty via secondary target ('quarry_store') -> ready
  assert.equal(recordBountyStore(sim, 'air_store'), false);
  assert.equal(recordBountyStore(sim, 'quarry_store'), true);
  const storeEntry = sim.shared.bounties!.find((e) => e.id === 'sand_store_raid')!;
  assert.equal(storeEntry.prog, 1);
  assert.equal(storeEntry.state, 2);

  // Claim kill bounty -> grants exact coins, XP, reward items, saves, and rotates a fresh repeatable bounty in
  const killDef = bountyOf('ow_woodland_cull')!;
  const coinsBefore = p.inv.coins;
  const levelBefore = p.stats.level;
  const xpBefore = p.stats.xp;
  const savesBefore = saves();

  assert.equal(bountyMsg(sim, p, { act: 'claim', id: 'ow_woodland_cull' }), true);
  assert.equal(p.inv.coins, coinsBefore + killDef.reward.coins);
  assert.ok(p.stats.level > levelBefore || p.stats.xp > xpBefore, 'claiming bounty must award XP');
  for (const [k, qty] of killDef.reward.items ?? []) {
    assert.equal(p.inv.count(k), qty, `expected ${qty}x ${k} from bounty claim`);
  }
  assert.ok(saves() > savesBefore, 'claiming bounty must request save');

  // Claimed slot was replaced with a fresh offered bounty avoiding the just-claimed ID
  assert.equal(sim.shared.bounties!.length, BOUNTY_BOARD_MAX);
  assert.equal(sim.shared.bounties!.some((e) => e.id === 'ow_woodland_cull'), false);
  assert.equal(sim.shared.bounties!.filter((e) => e.state === 2).length, 2);
  assert.equal(sim.shared.bounties!.filter((e) => e.state === 0).length, 4);

  // Refresh rotates offered slots (state=0) while preserving accepted/ready bounties (state=1 or 2)
  const offeredBefore = new Set(sim.shared.bounties!.filter((e) => e.state === 0).map((e) => e.id));
  assert.equal(bountyMsg(sim, p, { act: 'refresh' }), true);
  assert.equal(sim.shared.bounties!.length, BOUNTY_BOARD_MAX);
  assert.ok(sim.shared.bounties!.some((e) => e.id === 'ow_briar_relic' && e.state === 2));
  assert.ok(sim.shared.bounties!.some((e) => e.id === 'sand_store_raid' && e.state === 2));
  const offeredAfter = sim.shared.bounties!.filter((e) => e.state === 0).map((e) => e.id);
  assert.equal(offeredAfter.length, 4);
  assert.ok(
    offeredAfter.some((id) => !offeredBefore.has(id)),
    'refresh should rotate fresh offered bounties into the board',
  );

  // Full inventory routes bounty reward items cleanly to player mail without losing them
  for (let i = 0; i < p.inv.slots.length; i++) p.inv.slots[i] = { k: 'cobble', n: 99 };
  const storeDef = bountyOf('sand_store_raid')!;
  assert.equal(bountyMsg(sim, p, { act: 'claim', id: 'sand_store_raid' }), true);
  for (const [k, qty] of storeDef.reward.items ?? []) {
    const mailed = p.mail.filter((it) => it.k === k).reduce((s, it) => s + it.n, 0);
    assert.equal(mailed, qty, `expected ${qty}x ${k} overflow delivered to player mail`);
  }

  // Day rollover preserves remaining ready bounty ('ow_briar_relic') while rotating offered slots
  sim.shared.clock += 1;
  assert.equal(ensureBountyBoard(sim), true);
  assert.ok(sim.shared.bounties!.some((e) => e.id === 'ow_briar_relic' && e.state === 2));
  assert.equal(sim.shared.bounties!.length, BOUNTY_BOARD_MAX);
});

// =================================================================================================
// 6. Daily Waystone charges & item fallback
// =================================================================================================

test('freeChargesLeft scales with Town Rank, resets on a new day, and consumeWaystoneCharge spends free charges before waystone_charge items', () => {
  const { sim, p } = rig();
  const p2 = sim.join('ally', 'Ally', null, false);
  p2.loading = false;
  p2.arriving = -1;
  p2.stalled = false;

  // Verify scaling across all 5 Town Ranks matches TOWN_RANKS[r-1].freeCharges (0, 1, 2, 3, 5)
  for (const r of [1, 2, 3, 4, 5] as const) {
    setTownRank(sim, r);
    assert.equal(freeChargesLeft(sim, p), TOWN_RANKS[r - 1].freeCharges);
    assert.equal(townWireFor(sim, p).freeCharges, TOWN_RANKS[r - 1].freeCharges);
  }

  // At Rank 1 (0 free charges): fails with no waystone_charge items, succeeds using item fallback
  setTownRank(sim, 1);
  assert.equal(freeChargesLeft(sim, p), 0);
  assert.equal(consumeWaystoneCharge(sim, p), false);

  p.inv.add({ k: 'waystone_charge', n: 2 });
  p.invDirty = false;
  assert.equal(consumeWaystoneCharge(sim, p), true);
  assert.equal(p.inv.count('waystone_charge'), 1);
  assert.equal(p.invDirty, true);

  // At Rank 3 (2 free charges): prefers free daily charges first, preserving waystone_charge items
  setTownRank(sim, 3);
  sim.shared.townFreeCharges = undefined; // clean day state for Rank 3
  assert.equal(freeChargesLeft(sim, p), 2);
  assert.equal(freeChargesLeft(sim, p2), 2);

  assert.equal(consumeWaystoneCharge(sim, p), true);
  assert.equal(freeChargesLeft(sim, p), 1);
  assert.equal(freeChargesLeft(sim, p2), 2, 'spending charges for one player must not affect another player');
  assert.equal(p.inv.count('waystone_charge'), 1, 'free charge should be spent before consuming items');

  assert.equal(consumeWaystoneCharge(sim, p), true);
  assert.equal(freeChargesLeft(sim, p), 0);
  assert.equal(p.inv.count('waystone_charge'), 1);

  // Now free charges are 0 -> falls back to consuming the remaining waystone_charge item
  assert.equal(consumeWaystoneCharge(sim, p), true);
  assert.equal(freeChargesLeft(sim, p), 0);
  assert.equal(p.inv.count('waystone_charge'), 0);

  // Both free charges and items exhausted -> returns false
  assert.equal(consumeWaystoneCharge(sim, p), false);

  // Mid-day rank up from Rank 3 (2 charges) -> Rank 5 (5 charges) grants the +3 incremental bonus immediately
  setTownRank(sim, 5);
  assert.equal(freeChargesLeft(sim, p), 3);
  assert.equal(consumeWaystoneCharge(sim, p), true);
  assert.equal(freeChargesLeft(sim, p), 2);

  // Advancing to a new day restores full Rank 5 daily free charges (5)
  sim.shared.clock += 1;
  assert.equal(freeChargesLeft(sim, p), 5);
  assert.equal(consumeWaystoneCharge(sim, p), true);
  assert.equal(freeChargesLeft(sim, p), 4);
  assert.equal(freeChargesLeft(sim, p2), 5);
});
