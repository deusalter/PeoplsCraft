// Tests for Dynamic World Events (Blood-Eclipse Surge, Solar-Flare Tempest, Astral Rift Convergence):
// catalog integrity, deterministic loot rolling, live Sim lifecycle & FX, combat effects,
// /worldevent cheat commands, and EventSim/Sim integration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasText, tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { MOBS } from '../../src/data/mobs';
import { MS_BURN } from '../../src/data/states';
import {
  WORLD_EVENTS,
  WORLD_EVENT_IDS,
  WORLD_EVENT_TEXT_KEYS,
  type WorldEventId,
  isWorldEventId,
  rollWorldEventDrops,
  worldEventOf,
} from '../../src/data/worldEvents';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import {
  type WorldEventState,
  activeWorldEventBuffs,
  applyWorldEventHit,
  maybeAutoWorldEvent,
  onWorldEventKill,
  startWorldEvent,
  stopWorldEvent,
  tickWorldEvent,
} from '../../src/sim/worldEvents';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function makePrng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

interface TestStoreHandle {
  store: RealmStore;
  blocks: Map<string, number>;
  ents: Map<string, BlockEnt>;
}

function createTestStore(floorY = 10, allowSetBlock = true): TestStoreHandle {
  const blocks = new Map<string, number>();
  const ents = new Map<string, BlockEnt>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

  const store: RealmStore = {
    onChange: null,
    getBlock: (x, y, z) => {
      const k = key(x, y, z);
      const placed = blocks.get(k);
      if (placed !== undefined) return placed;
      return y >= 0 && y <= floorY ? B.stone : 0;
    },
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => {
      if (!allowSetBlock) return false;
      blocks.set(key(x, y, z), id);
      return true;
    },
    getEnt: (x, y, z) => ents.get(key(x, y, z)) ?? null,
    setEnt: (x, y, z, kind, data) => {
      const ent: BlockEnt = { x, y, z, kind, data };
      ents.set(key(x, y, z), ent);
      return ent;
    },
    removeEnt: (x, y, z) => {
      ents.delete(key(x, y, z));
    },
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
  return { store, blocks, ents };
}

const worldRecord = (clock = 0.2, rnd = 8888): WorldRecord => ({
  format: 2,
  id: 'wev-test',
  name: 'WorldEventTest',
  seed: 42,
  seedText: '42',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock,
    tick: 1000,
    rnd,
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

function setupSim(opts?: { clock?: number; rnd?: number }) {
  const fx: Fx[] = [];
  const storeHandle = createTestStore(10, true);
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    worldRecord(opts?.clock ?? 0.2, opts?.rnd ?? 8888),
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => storeHandle.store,
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'Delver', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(4.5, 11, 4.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.lastMoveTick = sim.tick;
  p.stats.mana = 100;
  p.stats.maxMana = 200;
  p.resCharge = 0;
  p.wingFuel = 0;
  return { sim, p, realm: sim.realms[0], fx, storeHandle };
}

// ----------------------------------------------------------------------------
// 1. Data Integrity (src/data/worldEvents.ts)
// ----------------------------------------------------------------------------

test('World event catalog IDs, lookups, mobs, scrolls, materials, text keys, and combat buffs are valid', () => {
  const expectedIds: WorldEventId[] = ['blood_eclipse', 'solar_flare', 'astral_convergence'];
  assert.deepEqual([...WORLD_EVENT_IDS], expectedIds, 'WORLD_EVENT_IDS must contain all 3 expected IDs in order');
  assert.deepEqual(
    WORLD_EVENTS.map((d) => d.id),
    expectedIds,
    'WORLD_EVENTS must define all 3 world events',
  );

  // isWorldEventId and worldEventOf for valid and invalid inputs
  for (const id of expectedIds) {
    assert.equal(isWorldEventId(id), true, `isWorldEventId("${id}") must be true`);
    const def = worldEventOf(id);
    assert.ok(def, `worldEventOf("${id}") must return a definition`);
    assert.equal(def.id, id);
  }
  for (const bad of ['', 'raid', 'moon', 'ashen', 'unknown_event', undefined]) {
    assert.equal(isWorldEventId(bad), false, `isWorldEventId(${String(bad)}) must be false`);
    assert.equal(worldEventOf(bad), undefined, `worldEventOf(${String(bad)}) must return undefined`);
  }

  // Mob keys, scroll pool, and material drops
  for (const def of WORLD_EVENTS) {
    assert.ok(def.packMobs.length >= 1, `${def.id} must define packMobs`);
    for (const mobKey of def.packMobs) {
      assert.ok(MOBS.has(mobKey), `unknown pack mob "${mobKey}" in "${def.id}"`);
    }
    assert.ok(MOBS.has(def.leaderMob), `unknown leaderMob "${def.leaderMob}" in "${def.id}"`);

    assert.ok(def.scrollPool.length >= 1, `${def.id} must define scrollPool`);
    for (const scrollKey of def.scrollPool) {
      const itemDef = ITEMS.get(scrollKey);
      assert.ok(itemDef, `unknown scroll item "${scrollKey}" in "${def.id}"`);
      assert.equal(itemDef.use, 'skill_scroll', `scroll "${scrollKey}" in "${def.id}" must have use === 'skill_scroll'`);
    }

    assert.ok(def.materialDrops.length >= 1, `${def.id} must define materialDrops`);
    for (const entry of def.materialDrops) {
      assert.ok(ITEMS.has(entry.key), `unknown material item "${entry.key}" in "${def.id}"`);
      assert.ok(entry.min >= 1 && entry.max >= entry.min, `invalid drop range [${entry.min}, ${entry.max}] for "${entry.key}"`);
      assert.ok(entry.chance > 0 && entry.chance <= 1, `invalid drop chance ${entry.chance} for "${entry.key}"`);
    }
  }

  // Every text key in WORLD_EVENT_TEXT_KEYS resolves cleanly via tx(...)
  assert.ok(WORLD_EVENT_TEXT_KEYS.length > 0, 'WORLD_EVENT_TEXT_KEYS must not be empty');
  for (const key of WORLD_EVENT_TEXT_KEYS) {
    assert.equal(hasText(key), true, `missing text entry for "${key}"`);
    const resolved = tx(key, { coins: 100 });
    assert.ok(resolved.length > 0, `tx("${key}") must resolve to a non-empty string`);
    assert.notEqual(resolved, key, `tx("${key}") must not fall back to raw key`);
  }

  // Distinct thematic combat buffs & Turning gate
  const blood = worldEventOf('blood_eclipse')!;
  assert.ok(blood.buffs.critChanceBonus > 0, 'blood_eclipse must boost critChanceBonus');
  assert.ok(blood.buffs.bleedIntensity > 0, 'blood_eclipse must have bleedIntensity > 0');
  assert.equal(blood.requiresTurning, false);

  const solar = worldEventOf('solar_flare')!;
  assert.ok(solar.buffs.emberDmgMult > 1, 'solar_flare must boost emberDmgMult > 1');
  assert.ok(solar.buffs.aerialEnergyRate > 0, 'solar_flare must boost aerialEnergyRate > 0');
  assert.equal(solar.requiresTurning, false);

  const astral = worldEventOf('astral_convergence')!;
  assert.equal(astral.requiresTurning, true, 'astral_convergence must require Turning');
  assert.ok(astral.buffs.resonanceGainMult > 1, 'astral_convergence must boost resonanceGainMult > 1');
  assert.ok(astral.buffs.ambientResPerSec > 0, 'astral_convergence must grant ambientResPerSec > 0');
});

// ----------------------------------------------------------------------------
// 2. Deterministic Loot Rolling (rollWorldEventDrops)
// ----------------------------------------------------------------------------

test('rollWorldEventDrops is deterministic for identical PRNG seeds and guarantees Skill Scroll + valid materials on leader kills', () => {
  for (const def of WORLD_EVENTS) {
    const scrollSet = new Set(def.scrollPool);
    const matSet = new Set(def.materialDrops.map((m) => m.key));

    // Identical seeds yield identical drops for both regular and leader kills
    for (const isLeader of [false, true]) {
      const seed = 4201 + def.id.length * 37 + (isLeader ? 19 : 0);
      const runA = rollWorldEventDrops(def, isLeader, makePrng(seed));
      const runB = rollWorldEventDrops(def, isLeader, makePrng(seed));
      assert.deepEqual(runA, runB, `rollWorldEventDrops(${def.id}, leader=${isLeader}) must be deterministic`);
      for (const it of runA) {
        assert.ok(ITEMS.has(it.k), `rolled item "${it.k}" must exist in ITEMS`);
        assert.ok(it.n >= 1, `rolled item "${it.k}" count must be >= 1`);
      }
    }

    // Leader kills always yield a Skill Scroll from def.scrollPool plus valid materials / shards
    for (let s = 1; s <= 8; s++) {
      const drops = rollWorldEventDrops(def, true, makePrng(9000 + s * 131));
      const scrolls = drops.filter((it) => ITEMS.get(it.k)?.use === 'skill_scroll');
      const mats = drops.filter((it) => matSet.has(it.k));

      assert.ok(scrolls.length >= 1, `${def.id} leader kill (seed #${s}) must always yield a Skill Scroll`);
      for (const sc of scrolls) {
        assert.ok(scrollSet.has(sc.k), `leader scroll "${sc.k}" must come from ${def.id}.scrollPool`);
        assert.equal(sc.n, 1);
      }
      assert.ok(mats.length >= 1, `${def.id} leader kill (seed #${s}) must yield high-tier materials / shards`);
      for (const mat of mats) {
        assert.ok(ITEMS.has(mat.k), `leader material "${mat.k}" must exist in ITEMS`);
        assert.ok(mat.n >= 1, `leader material "${mat.k}" count must be >= 1`);
      }
    }
  }
});

// ----------------------------------------------------------------------------
// 3. Simulation Lifecycle, Combat Effects & FX (src/sim/worldEvents.ts)
// ----------------------------------------------------------------------------

test('startWorldEvent emits banner, sound, and wev FX tuple with progress > 0 and matching colorHex', () => {
  for (const id of WORLD_EVENT_IDS) {
    const { sim, realm, fx } = setupSim();
    const def = worldEventOf(id)!;
    fx.length = 0;

    const st: WorldEventState = startWorldEvent(sim, id);
    sim.worldEvent = st;

    assert.equal(st.id, id);
    assert.equal(st.active, true);
    assert.equal(realm.mobs.pressure, 1);

    const banner = fx.find((e) => e[0] === 'n');
    assert.ok(banner && banner[1].length > 0, `startWorldEvent("${id}") must emit a banner`);

    const sound = fx.find((e) => e[0] === 's');
    assert.ok(sound, `startWorldEvent("${id}") must emit a sound`);

    const wev = fx.find((e) => e[0] === 'wev');
    assert.ok(wev, `startWorldEvent("${id}") must emit a ["wev", ...] FX tuple`);
    assert.equal(wev[1], id);
    assert.ok(wev[2] > 0, `initial wev progress must be > 0 (got ${wev[2]})`);
    assert.equal(wev[6], def.colorHex, `wev colorHex must equal def.colorHex for "${id}"`);

    assert.deepEqual(activeWorldEventBuffs(sim, 0), def.buffs);
    assert.equal(activeWorldEventBuffs(sim, 1), null);
  }
});

test('tickWorldEvent spawns event packs, advances elapsed, emits periodic wev syncs, and spawns mini-boss wave leader', () => {
  const { sim, realm, fx } = setupSim();
  let st: WorldEventState | null = startWorldEvent(sim, 'blood_eclipse');
  sim.worldEvent = st;
  fx.length = 0;

  // Step 8 seconds in 0.5s increments to trigger pack spawns, periodic syncs, and wave 2 leader spawn
  for (let i = 0; i < 16 && st; i++) {
    st = tickWorldEvent(sim, st, 0.5);
    sim.worldEvent = st;
  }

  assert.ok(st && st.active, 'world event must still be active after 8s');
  assert.ok(st.elapsed >= 7.9, `elapsed must advance (got ${st.elapsed})`);

  const eventMobs = realm.mobs.list.filter((m) => m.active && m.event);
  assert.ok(eventMobs.length > 0, 'tickWorldEvent must spawn escalated event mobs with m.event === true');

  const wevSyncs = fx.filter((e) => e[0] === 'wev' && e[1] === 'blood_eclipse');
  assert.ok(wevSyncs.length >= 5, `tickWorldEvent must emit periodic wev syncs (got ${wevSyncs.length})`);

  // Verify mini-boss wave leader spawns when wave/kills threshold is crossed
  for (let i = 0; i < 20 && st && !st.leaderSpawned; i++) {
    st = tickWorldEvent(sim, st, 0.5);
    sim.worldEvent = st;
  }
  assert.ok(st && st.active, 'world event must remain active when leader spawns');
  assert.equal(st.leaderSpawned, true, 'wave leader must spawn once threshold is reached');
  assert.ok(st.leaderId > 0, `st.leaderId must be > 0 (got ${st.leaderId})`);

  const leader = realm.mobs.byId(st.leaderId);
  assert.ok(leader && leader.active, 'spawned wave leader must exist and be active in realm');
  assert.equal(leader.event, true, 'wave leader must be flagged as an event mob');
});

test('applyWorldEventHit applies Blood-Eclipse bleed DoT, Solar-Flare burn + wingFuel refill, and Astral Resonance charge', () => {
  // 1. Blood Eclipse: registers bleed in st.bleeds and tickWorldEvent ticks bleed damage down
  {
    const { sim, p, realm } = setupSim();
    const st = startWorldEvent(sim, 'blood_eclipse');
    sim.worldEvent = st;

    const mob = realm.mobs.spawn('siege_brute', p.body.x + 3, 11.1, p.body.z)!;
    assert.ok(mob);
    mob.hp = mob.maxHp = 400;

    applyWorldEventHit(sim, p, mob, 50, true, false);
    assert.ok(st.bleeds.length > 0, 'blood_eclipse hit must register bleed DoT in st.bleeds');
    assert.ok(st.bleeds.some((b) => b.mobId === mob.id), 'bleed entry must target the struck mob');

    const hpBefore = mob.hp;
    for (let i = 0; i < 4; i++) {
      tickWorldEvent(sim, st, 0.5);
    }
    assert.ok(mob.hp < hpBefore, `tickWorldEvent must tick bleed damage down (before=${hpBefore}, after=${mob.hp})`);
  }

  // 2. Solar Flare: ignites target (MS_BURN) and refills player wingFuel
  {
    const { sim, p, realm } = setupSim();
    const st = startWorldEvent(sim, 'solar_flare');
    sim.worldEvent = st;
    p.wingFuel = 0;

    const mob = realm.mobs.spawn('ashen_raider', p.body.x + 3, 11.1, p.body.z)!;
    assert.ok(mob);
    mob.hp = mob.maxHp = 250;

    applyWorldEventHit(sim, p, mob, 35, false, true);
    assert.ok((mob.st & MS_BURN) !== 0, 'solar_flare hit must ignite target with MS_BURN');
    assert.ok(p.wingFuel > 0, `solar_flare hit must refill player wingFuel (got ${p.wingFuel})`);
  }

  // 3. Astral Convergence: boosts resCharge on hit and via ambient ticking
  {
    const { sim, p, realm, fx } = setupSim();
    const st = startWorldEvent(sim, 'astral_convergence');
    sim.worldEvent = st;
    p.resCharge = 0;

    const mob = realm.mobs.spawn('shardling', p.body.x + 3, 11.1, p.body.z)!;
    assert.ok(mob);
    mob.hp = mob.maxHp = 250;

    applyWorldEventHit(sim, p, mob, 30, false, false);
    const afterHit = p.resCharge;
    assert.ok(afterHit > 0, `astral_convergence hit must boost player resCharge (got ${afterHit})`);

    fx.length = 0;
    for (let i = 0; i < 4; i++) {
      tickWorldEvent(sim, st, 0.5);
    }
    assert.ok(
      p.resCharge > afterHit,
      `astral_convergence ambient ticking must further increase resCharge (afterHit=${afterHit}, afterTick=${p.resCharge})`,
    );
    assert.ok(fx.some((e) => e[0] === 'res'), 'astral_convergence ambient Resonance gain must emit ["res", ...]');
  }
});

test('onWorldEventKill tracks kills, spawns bonus drops, waits for leader defeat, and awards coins/XP/scroll on completion', () => {
  const { sim, p, realm, fx } = setupSim();
  const def = worldEventOf('blood_eclipse')!;
  const st = startWorldEvent(sim, 'blood_eclipse');
  sim.worldEvent = st;
  fx.length = 0;

  const coinsBefore = p.inv.coins;
  const xpBefore = p.stats.xp;
  const levelBefore = p.stats.level;

  // Spawn a leader explicitly and track it so completion requires clearing the leader too
  const leader = realm.mobs.spawn(def.leaderMob, p.body.x + 6, 11.1, p.body.z)!;
  assert.ok(leader);
  leader.event = true;
  leader.hitBy.set(p.id, 120);
  st.leaderSpawned = true;
  st.leaderId = leader.id;
  st.mobIds.push(leader.id);

  // Kill pack mobs up to st.goal while leader is still alive
  for (let i = 0; i < st.goal; i++) {
    const m = realm.mobs.spawn(def.packMobs[i % def.packMobs.length], p.body.x + 4, 11.1, p.body.z)!;
    assert.ok(m);
    m.event = true;
    m.hitBy.set(p.id, 60);
    st.mobIds.push(m.id);

    onWorldEventKill(sim, m, 0);
    realm.mobs.remove(m, 0);
    assert.equal(st.kills, i + 1, 'onWorldEventKill must increment st.kills');
  }

  // Event must stay active while leader is still alive
  assert.ok(sim.worldEvent && sim.worldEvent.active, 'event must wait for living wave leader before completing');

  // Now defeat the wave leader to complete the event
  onWorldEventKill(sim, leader, 0);
  realm.mobs.remove(leader, 0);

  assert.equal(sim.worldEvent, null, 'completing world event must clear sim.worldEvent');
  assert.equal(st.active, false);

  const spawnedDrops = realm.drops.list.filter((d) => d.active);
  assert.ok(spawnedDrops.length > 0, 'onWorldEventKill must spawn bonus drops');

  assert.ok(p.inv.coins > coinsBefore, `completing world event must award coins (before=${coinsBefore}, after=${p.inv.coins})`);
  assert.ok(
    p.stats.xp > xpBefore || p.stats.level > levelBefore,
    'completing world event must award XP',
  );

  const hasScrollInInv = p.inv.slots.some((s) => s !== null && def.scrollPool.includes(s.k));
  const hasScrollDropped = spawnedDrops.some((d) => def.scrollPool.includes(d.it.k));
  assert.ok(hasScrollInInv || hasScrollDropped, 'completing world event must award a Skill Scroll from def.scrollPool');

  assert.ok(
    fx.some((e) => e[0] === 'wev' && e[1] === '' && e[2] === 0),
    'completing world event must emit ["wev", "", 0, ...]',
  );
});

test('stopWorldEvent cleans up event mobs, resets mobs.pressure, and emits wev clear FX', () => {
  const { sim, realm, fx } = setupSim();
  let st: WorldEventState | null = startWorldEvent(sim, 'solar_flare');
  sim.worldEvent = st;

  // Tick enough to spawn tracked event mobs
  for (let i = 0; i < 6 && st; i++) {
    st = tickWorldEvent(sim, st, 0.5);
    sim.worldEvent = st;
  }
  assert.ok(st && st.mobIds.length > 0, 'event should have spawned tracked mobs before stopping');
  assert.equal(realm.mobs.pressure, 1);

  const trackedIds = st.mobIds.slice();
  fx.length = 0;

  const stopped = stopWorldEvent(sim, st, false);
  sim.worldEvent = stopped;

  assert.equal(stopped, null);
  assert.equal(st.active, false);
  assert.equal(realm.mobs.pressure, 0, 'stopWorldEvent must reset realm.mobs.pressure to 0');

  for (const id of trackedIds) {
    assert.equal(realm.mobs.byId(id), null, `stopWorldEvent must remove tracked event mob #${id}`);
  }
  assert.ok(
    fx.some((e) => e[0] === 'wev' && e[1] === '' && e[2] === 0),
    'stopWorldEvent must emit ["wev", "", 0, ...]',
  );
});

// ----------------------------------------------------------------------------
// 4. Cheat Command Integration (/worldevent via cheat(sim, p, ...))
// ----------------------------------------------------------------------------

test('/worldevent cheat command starts, switches, stops events cleanly, and returns usage on invalid args', () => {
  const { sim, p, fx } = setupSim();

  const r1 = cheat(sim, p, 'worldevent blood_eclipse');
  assert.equal(sim.worldEvent?.id, 'blood_eclipse');
  assert.ok(r1.includes('blood_eclipse'));

  const r2 = cheat(sim, p, 'worldevent solar_flare');
  assert.equal(sim.worldEvent?.id, 'solar_flare');
  assert.ok(r2.includes('solar_flare'));

  const r3 = cheat(sim, p, 'worldevent astral_convergence');
  assert.equal(sim.worldEvent?.id, 'astral_convergence');
  assert.ok(r3.includes('astral_convergence'));

  fx.length = 0;
  const rOff = cheat(sim, p, 'worldevent off');
  assert.equal(sim.worldEvent, null, 'worldevent off must stop active world event');
  assert.ok(rOff.includes('off'));
  assert.ok(
    fx.some((e) => e[0] === 'wev' && e[1] === '' && e[2] === 0),
    'worldevent off must emit ["wev", "", 0, ...]',
  );

  const bad1 = cheat(sim, p, 'worldevent invalid_event');
  assert.ok(bad1.includes('blood_eclipse') && bad1.includes('off'), `invalid arg must return usage hint (got "${bad1}")`);

  const bad2 = cheat(sim, p, 'worldevent');
  assert.ok(bad2.includes('blood_eclipse') && bad2.includes('off'), `missing arg must return usage hint (got "${bad2}")`);
});

// ----------------------------------------------------------------------------
// 5. EventSim & Sim Integration
// ----------------------------------------------------------------------------

test('Sim.step runs cleanly over multiple ticks with each world event active', () => {
  for (const id of WORLD_EVENT_IDS) {
    const { sim } = setupSim();
    sim.worldEvent = startWorldEvent(sim, id);

    for (let i = 0; i < 45; i++) {
      sim.step();
    }

    assert.ok(sim.worldEvent && sim.worldEvent.active, `sim.worldEvent ("${id}") must remain active after 45 ticks`);
    assert.ok(sim.worldEvent.elapsed > 0, `sim.step must advance worldEvent.elapsed for "${id}"`);
  }
});

test('maybeAutoWorldEvent respects requiresTurning and never auto-triggers astral_convergence before boss:3', () => {
  // Without boss:3 (even with boss:1 and boss:2 set across day and night), astral_convergence must never trigger
  const preTurn = setupSim({ clock: 0.65 });
  preTurn.sim.addFlag('boss:1');
  preTurn.sim.addFlag('boss:2');
  assert.equal(preTurn.sim.flags.has('boss:3'), false);

  let triggeredCount = 0;
  const preSim = preTurn.sim as unknown as { rnd: () => number };
  const origPreRnd = preSim.rnd;
  try {
    // Deterministically force rolls past AUTO_ROLL_CHANCE across both night and day windows,
    // sweeping the pool-selection draw across [0, 1) to verify astral_convergence is never in the pool.
    for (let i = 0; i < 40; i++) {
      preTurn.sim.shared.clock = i % 2 === 0 ? 0.65 : 0.2;
      let call = 0;
      const pickDraw = (i % 10) / 10;
      preSim.rnd = () => (call++ === 0 ? 0.0005 : pickDraw);
      const ev = maybeAutoWorldEvent(preTurn.sim, null);
      if (ev) {
        triggeredCount++;
        assert.notEqual(
          ev.id,
          'astral_convergence',
          'maybeAutoWorldEvent must never auto-trigger astral_convergence before boss:3 is set',
        );
        stopWorldEvent(preTurn.sim, ev, false, true);
      }
    }
  } finally {
    preSim.rnd = origPreRnd;
  }
  assert.ok(triggeredCount > 0, 'pre-Turning roll must trigger eligible non-Turning events');
  assert.equal(preTurn.sim.flags.has('boss:3'), false);

  // Confirm astral_convergence becomes eligible once boss:3 is set
  const postTurn = setupSim({ clock: 0.2 });
  postTurn.sim.addFlag('boss:3');
  const postSim = postTurn.sim as unknown as { rnd: () => number };
  const origRnd = postSim.rnd;
  let astralTriggered = false;
  try {
    // Force roll to pass AUTO_ROLL_CHANCE (0.002) deterministically
    postSim.rnd = () => 0.0005;
    const ev = maybeAutoWorldEvent(postTurn.sim, null);
    if (ev) {
      astralTriggered = ev.id === 'astral_convergence';
      stopWorldEvent(postTurn.sim, ev, false, true);
    }
  } finally {
    postSim.rnd = origRnd;
  }
  assert.equal(
    astralTriggered,
    true,
    'maybeAutoWorldEvent must allow astral_convergence once boss:3 flag is set (and triggeredCount pre-turn was ' + triggeredCount + ')',
  );
});
