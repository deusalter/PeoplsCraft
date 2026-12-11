// Unit & integration tests for Nāga-Śīta, The Frost-Reign Sovereign (`src/sim/frostBoss.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import {
  FROST_CHILL_DUR,
  FROST_CHILL_MOVE_MUL,
  FROST_HP,
  FROST_PHASE2_RATIO,
  FROST_TRANSITION_SEC,
  startFrostBoss,
  tickFrostBoss,
  triggerFrostCutscene,
  type FrostBossState,
} from '../../src/sim/frostBoss';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

type FrsFx = ['frs', number, number, number, number, number, number, number, number, number];

function frsEventsOf(fx: Fx[]): FrsFx[] {
  return fx.filter((e) => (e[0] as string) === 'frs') as unknown as FrsFx[];
}

function testStore(floorY = 10): RealmStore {
  return {
    onChange: null,
    getBlock: (_x, y) => (y >= 0 && y <= floorY ? B.stone : 0),
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: () => true,
    getEnt: (): BlockEnt | null => null,
    setEnt: (): BlockEnt | null => null,
    removeEnt() {},
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
}

const worldRecord = (rnd = 6262): WorldRecord => ({
  format: 2,
  id: 'w-frs',
  name: 'FrostBossTest',
  seed: 2026,
  seedText: '2026',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.5,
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

function setupSim(rnd = 6262) {
  const fx: Fx[] = [];
  const store = testStore(10);
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    worldRecord(rnd),
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'Rimewalker', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.stats.hp = 900;
  p.stats.maxHp = 900;
  return { sim, p, realm: sim.realms[0], fx };
}

test('startFrostBoss spawns 7,800 HP Frost-Reign Sovereign and emits frs packet without triggering dm=4 in Phase 1', () => {
  const { sim, p, realm, fx } = setupSim();
  const st = startFrostBoss(sim, p, 5, 11, 5);
  assert.ok(st, 'FrostBossState created');
  assert.equal(st.phase, 1);
  assert.equal(st.maxHp, FROST_HP);
  assert.equal(FROST_HP, 7800);
  assert.equal(FROST_PHASE2_RATIO, 0.52);
  assert.equal(FROST_TRANSITION_SEC, 5.4);

  const m = realm.mobs.byId(st.mobId);
  assert.ok(m, 'backing hostile mob spawned');
  assert.equal(m.hp, FROST_HP);
  assert.equal(m.maxHp, FROST_HP);
  assert.equal(m.h, 3.8);

  const frsEvents = frsEventsOf(fx);
  assert.ok(frsEvents.length >= 1, 'initial frs FX emitted');
  assert.equal(frsEvents[0][1], m.id);
  assert.equal(frsEvents[0][2], 1, 'initial phase is 1');
  assert.equal(frsEvents[0][3], 0, 'initial atkState is 0');
  assert.equal(frsEvents[0][8], FROST_HP);
  assert.equal(frsEvents[0][9], FROST_HP);

  const dmEvents = fx.filter((e) => e[0] === 'dm' && e[1] === 4);
  assert.equal(dmEvents.length, 0, 'Phase 1 must NOT trigger Glacial Abyssal Spire dm=4');
});

test('Phase 1 executes Glacial Thrust Dash (15-block + 4 wake bursts), Permafrost Sweep (6 blades + 7.5-block ring), and Hail-Spears (7 spears, 0.65s telegraph) with ZERO minions', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: FrostBossState | null = startFrostBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const startGroundY = m.y;

  const seenStates = new Set<number>();
  let dashStartX = m.x;
  let dashStartZ = m.z;
  let trackingDash = false;
  let maxDashTravel = 0;
  let maxWakeQueued = 0;
  let wakeDetonated = 0;
  let maxSweepBlades = 0;
  let sawFrostRingQueued = false;
  let frostRingDetonated = false;
  let peakHailHoverY = m.y;
  let maxSpearsQueued = 0;
  let spearsDetonated = 0;
  let minSpearTelegraph = Infinity;
  let maxHailAetherbolts = 0;

  for (let i = 0; i < 240; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevWake = st.hazards.filter((h) => h.kind === 'frost_wake').length;
    const prevRing = st.hazards.filter((h) => h.kind === 'frost_ring').length;
    const prevSpears = st.hazards.filter((h) => h.kind === 'glacier_spear').length;
    realm.proj.clear();

    if (st.atkState === 1 && !trackingDash) {
      trackingDash = true;
      dashStartX = m.x;
      dashStartZ = m.z;
    }

    st = tickFrostBoss(sim, st, 0.05);
    assert.ok(st, 'encounter stays active in Phase 1');
    seenStates.add(st.atkState);

    if (trackingDash) {
      const traveled = Math.hypot(m.x - dashStartX, m.z - dashStartZ);
      if (traveled > maxDashTravel) maxDashTravel = traveled;
      if (st.atkState !== 1) trackingDash = false;
    }

    const curWake = st.hazards.filter((h) => h.kind === 'frost_wake').length;
    if (curWake > maxWakeQueued) maxWakeQueued = curWake;
    if (curWake < prevWake) wakeDetonated += prevWake - curWake;

    const spawnedPrism = realm.proj.list.filter((q) => q.active && q.key === 'prismray').length;
    if (st.atkState === 2 && spawnedPrism > maxSweepBlades) {
      maxSweepBlades = spawnedPrism;
    }

    const curRing = st.hazards.filter((h) => h.kind === 'frost_ring');
    if (curRing.length > 0) {
      sawFrostRingQueued = true;
      assert.equal(curRing[0].radius, 7.5, 'Permafrost expanding frost ring radius is 7.5 blocks');
    }
    if (curRing.length < prevRing) frostRingDetonated = true;

    if (st.atkState === 3 && m.y > peakHailHoverY) peakHailHoverY = m.y;
    const curSpears = st.hazards.filter((h) => h.kind === 'glacier_spear');
    if (curSpears.length > maxSpearsQueued) {
      maxSpearsQueued = curSpears.length;
      for (const sp of curSpears) {
        if (sp.timer < minSpearTelegraph) minSpearTelegraph = sp.timer;
      }
    }
    if (curSpears.length < prevSpears) spearsDetonated += prevSpears - curSpears.length;

    const spawnedBolts = realm.proj.list.filter((q) => q.active && q.key === 'aetherbolt').length;
    if (st.atkState === 3 && spawnedBolts > maxHailAetherbolts) {
      maxHailAetherbolts = spawnedBolts;
    }

    // Strict zero-minion invariant every tick
    const activeMobs = realm.mobs.list.filter((q) => q.active);
    assert.equal(activeMobs.length, 1, 'Nāga-Śīta must NEVER spawn minions');
  }

  assert.equal(st!.phase, 1, 'still Phase 1 above 52% HP');
  assert.ok(st!.atkSeq >= 3, `expected >= 3 Phase 1 attacks cycled, got ${st!.atkSeq}`);
  assert.ok(seenStates.has(1), 'executed Glacial Thrust Dash (atkState 1)');
  assert.ok(seenStates.has(2), 'executed Permafrost Crescent Sweep (atkState 2)');
  assert.ok(seenStates.has(3), 'executed Absolute Zero Hail-Spears (atkState 3)');
  assert.ok(!seenStates.has(5), 'Phase 1 must NOT use Phase 2 Glacial Crown Cataclysm (atkState 5)');

  assert.ok(maxDashTravel >= 14.0 && maxDashTravel <= 16.0, `expected ~15-block Glacial Thrust Dash, got ${maxDashTravel.toFixed(2)}`);
  assert.equal(maxWakeQueued, 4, `expected 4 delayed frost-spike bursts along dash wake, got ${maxWakeQueued}`);
  assert.ok(wakeDetonated >= 4, `expected all 4 frost-wake spikes to detonate, got ${wakeDetonated}`);
  assert.equal(maxSweepBlades, 6, `expected 6 radial frost-blade projectiles, got ${maxSweepBlades}`);
  assert.ok(sawFrostRingQueued && frostRingDetonated, 'Permafrost Sweep unleashed expanding 7.5-block frost ring');
  assert.ok(peakHailHoverY >= startGroundY + 6.5, `expected hover during Hail-Spears (peak ${(peakHailHoverY - startGroundY).toFixed(2)})`);
  assert.equal(maxSpearsQueued, 7, `expected 7 crystalline glacier spears, got ${maxSpearsQueued}`);
  assert.ok(minSpearTelegraph >= 0.64, `expected >= 0.65s landing telegraph on glacier spears (got ${minSpearTelegraph.toFixed(3)})`);
  assert.ok(spearsDetonated >= 7, `expected all 7 glacier spears to detonate, got ${spearsDetonated}`);
  assert.equal(maxHailAetherbolts, 7, `expected 7 descending glacier spear projectiles, got ${maxHailAetherbolts}`);
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 4).length, 0, 'no dm=4 while HP > 52%');
});

test('Frost-wake detonation deals frost damage, applies brief chill slow, and cleanly restores moveMult on expiry', () => {
  const { sim, p } = setupSim();
  let st: FrostBossState | null = startFrostBoss(sim, p, 5, 11, 5);
  assert.ok(st);

  // Place player directly on a queued frost_wake hazard and move boss away so only hazard hits
  p.body.teleport(18.5, 11, 18.5);
  p.body.moveMult = 1;
  p.stats.hurtT = 0;
  const hpBefore = p.stats.hp;

  st.hazards.push({
    x: 18.5,
    y: 11,
    z: 18.5,
    timer: 0.05,
    radius: 3.2,
    innerRadius: 0,
    maxHeight: 3.0,
    dmg: 38,
    kind: 'frost_wake',
  });

  // Trigger detonation
  st = tickFrostBoss(sim, st, 0.1);
  assert.ok(st);
  assert.ok(p.stats.hp < hpBefore, 'frost-wake burst damaged grounded player');
  assert.ok(p.stats.looseT > 0, 'frost hit applied brittle loose state');
  assert.equal(p.body.moveMult, FROST_CHILL_MOVE_MUL, 'frost hit applied brief chill slow');

  // Advance past FROST_CHILL_DUR with boss kept out of melee range
  st.atkCd = 99;
  const steps = Math.ceil((FROST_CHILL_DUR + 0.2) / 0.1);
  for (let i = 0; i < steps; i++) {
    st = tickFrostBoss(sim, st, 0.1);
    assert.ok(st);
  }
  assert.equal(p.body.moveMult, 1, 'chill slow cleanly expired and restored moveMult to 1');
});

test('Phase 2 triggers dm=4 ONCE at <=52% HP, holds 5.4s invulnerable, spawns ZERO minions, accelerates cadence 35%, and executes Glacial Crown Cataclysm with safe-jump nova', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: FrostBossState | null = startFrostBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const phase2Floor = Math.floor(FROST_HP * FROST_PHASE2_RATIO);
  assert.equal(phase2Floor, 4056);

  // Measure Phase 1 post-Thrust-Dash cooldown for cadence comparison
  let p1CdAfterThrust = 0;
  for (let i = 0; i < 65; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    st = tickFrostBoss(sim, st, 0.05);
    assert.ok(st);
    if (prevAtk === 0 && st.activeAtk === -1) {
      p1CdAfterThrust = st.atkCd;
      break;
    }
  }
  assert.ok(p1CdAfterThrust > 1.3, `expected Phase 1 cooldown > 1.3s, got ${p1CdAfterThrust}`);

  // Drop boss below 52% HP -> trigger Phase 2 Glacial Abyssal Spire transition
  m.hp = phase2Floor - 500;
  st = tickFrostBoss(sim, st, 0.05);
  assert.ok(st);
  assert.equal(st.phase, 2, 'transitioned to Phase 2');
  assert.equal(st.atkState, 4, 'in Phase 2 Frost Ascension transition state (4)');
  assert.ok(st.transitionT > 5.2 && st.transitionT <= 5.4, `5.4s transition hold active (got ${st.transitionT})`);
  assert.equal(m.hp, phase2Floor, 'HP clamped to 52% floor on transition');

  const dmStarts = fx.filter((e) => e[0] === 'dm' && e[1] === 4);
  assert.equal(dmStarts.length, 1, 'Glacial Abyssal Spire dm=4 emitted exactly ONCE');
  assert.equal(dmStarts[0][6], 240, 'dm=4 includes 240s domain duration');

  // Tick 5.2s through cutscene while attempting to deal damage — must stay invulnerable!
  for (let i = 0; i < 52; i++) {
    m.hp = 100;
    st = tickFrostBoss(sim, st, 0.1);
    assert.ok(st);
    assert.ok(m.hp >= phase2Floor, 'boss remains invulnerable during 5.4s Frost Ascension');
  }
  assert.ok(st!.transitionT > 0 && st!.transitionT < 0.3, 'still finishing 5.4s hold at 5.2s');

  // Complete remaining transition time
  for (let i = 0; i < 4; i++) {
    st = tickFrostBoss(sim, st, 0.1);
    assert.ok(st);
  }
  assert.equal(st!.transitionT, 0, '5.4s transition hold completed');
  assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions spawned on Phase 2 entry');

  // Cycle Phase 2 combat: verify 35% faster cadence + Attack 3 Glacial Crown Cataclysm
  fx.length = 0;
  let p2CdAfterThrust = 0;
  let sawCataclysm = false;
  let maxCataclysmLances = 0;
  let maxNovasQueued = 0;
  let novasDetonated = 0;

  for (let i = 0; i < 280; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    const prevNovas = st!.hazards.filter((h) => h.kind === 'frost_nova').length;
    realm.proj.clear();

    st = tickFrostBoss(sim, st, 0.05);
    assert.ok(st);

    if (prevAtk === 0 && st.activeAtk === -1 && p2CdAfterThrust === 0) {
      p2CdAfterThrust = st.atkCd;
    }
    if (st.atkState === 5) {
      sawCataclysm = true;
      const spawned = realm.proj.list.filter((q) => q.active && q.key === 'prismray').length;
      if (spawned > maxCataclysmLances) maxCataclysmLances = spawned;
    }

    const curNovas = st.hazards.filter((h) => h.kind === 'frost_nova');
    if (curNovas.length > maxNovasQueued) maxNovasQueued = curNovas.length;
    if (curNovas.length < prevNovas) novasDetonated += prevNovas - curNovas.length;

    assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions throughout Phase 2');
    if (sawCataclysm && maxCataclysmLances === 8 && novasDetonated >= 2 && p2CdAfterThrust > 0) break;
  }

  assert.ok(p2CdAfterThrust > 0, 'observed Phase 2 post-Thrust cooldown');
  assert.ok(
    Math.abs(p2CdAfterThrust / p1CdAfterThrust - 0.65) < 0.02,
    `expected Phase 2 cadence 35% faster (cd ratio ~0.65, got ${(p2CdAfterThrust / p1CdAfterThrust).toFixed(3)})`,
  );
  assert.ok(sawCataclysm, 'Phase 2 executed Glacial Crown Cataclysm (atkState 5)');
  assert.equal(maxCataclysmLances, 8, `expected 8 radial frost-blade lances, got ${maxCataclysmLances}`);
  assert.equal(maxNovasQueued, 2, `expected 2-wave frost nova queued, got ${maxNovasQueued}`);
  assert.ok(novasDetonated >= 2, `expected both frost nova waves to detonate, got ${novasDetonated}`);
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 4).length, 0, 'dm=4 NEVER re-triggers during Phase 2');
});

test('Glacial Crown Cataclysm frost nova rewards safe-jump / airborne dodge while punishing grounded players', () => {
  const { sim, p } = setupSim();
  let st: FrostBossState | null = startFrostBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  st.atkCd = 99;

  // Airborne player jumping 2.2 blocks above ground clears the frost nova cleanly
  p.body.teleport(10.5, 13.2, 10.5);
  p.stats.hurtT = 0;
  const hpAirBefore = p.stats.hp;
  st.hazards.push({
    x: 8.5,
    y: 11,
    z: 10.5,
    timer: 0.04,
    radius: 9.0,
    innerRadius: 0,
    maxHeight: 1.85,
    dmg: 54,
    kind: 'frost_nova',
  });
  st = tickFrostBoss(sim, st, 0.08);
  assert.ok(st);
  assert.equal(p.stats.hp, hpAirBefore, 'airborne/jumping player cleanly dodges low frost nova wave');

  // Grounded player inside the same ring takes frost damage
  p.body.teleport(10.5, 11.0, 10.5);
  p.stats.hurtT = 0;
  const hpGroundBefore = p.stats.hp;
  st.hazards.push({
    x: 8.5,
    y: 11,
    z: 10.5,
    timer: 0.04,
    radius: 9.0,
    innerRadius: 0,
    maxHeight: 1.85,
    dmg: 54,
    kind: 'frost_nova',
  });
  st = tickFrostBoss(sim, st, 0.08);
  assert.ok(st);
  assert.ok(p.stats.hp < hpGroundBefore, 'grounded player takes frost nova damage');
});

test('Defeating Nāga-Śīta dissolves Glacial Abyssal Spire domain, hides frs view, and drops ONLY valid mythic ITEMS', () => {
  let echoDrops = 0;
  const gearSeen = new Set<string>();
  const scrollsSeen = new Set<string>();

  for (let run = 0; run < 14; run++) {
    const { sim, p, realm, fx } = setupSim(3000 + run * 7127);
    let st: FrostBossState | null = startFrostBoss(sim, p, 5, 11, 5);
    assert.ok(st);
    const m = realm.mobs.byId(st.mobId)!;

    // Enter Phase 2 and finish the 5.4s Frost Ascension hold
    m.hp = Math.floor(FROST_HP * FROST_PHASE2_RATIO);
    st = tickFrostBoss(sim, st, 0.05);
    for (let i = 0; i < 56; i++) st = tickFrostBoss(sim, st, 0.1);
    assert.ok(st && st.phase === 2 && st.transitionT === 0);

    // Ensure any active chill slow is also cleared cleanly on victory
    st.chilled[p.id] = { timer: 1.5, restoreMult: 1 };
    p.body.moveMult = FROST_CHILL_MOVE_MUL;

    // Defeat the boss
    fx.length = 0;
    m.hp = 0;
    const after = tickFrostBoss(sim, st, 0.05);
    assert.equal(after, null, 'encounter cleared on defeat');
    assert.equal(p.body.moveMult, 1, 'chill slow cleared cleanly on victory');
    assert.ok(sim.flags.has('domain:frost'), 'marked domain:frost victory flag');

    assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved Glacial Abyssal Spire domain with dm=0');
    assert.ok(frsEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid 3D Frost Boss view with frs mobId=0');
    assert.ok(fx.some((e) => e[0] === 's' && e[1] === 'levelup'), 'played victory levelup sound');

    const activeDrops = realm.drops.list.filter((d) => d.active);
    assert.ok(activeDrops.length >= 5, `expected >= 5 victory drops, got ${activeDrops.length}`);
    for (const d of activeDrops) {
      assert.ok(ITEMS.has(d.it.k), `dropped item key "${d.it.k}" MUST exist in src/data/items.ts`);
    }

    assert.ok(
      activeDrops.some((d) => d.it.k === 'glacial_halberd'),
      'dropped guaranteed glacial_halberd signature weapon',
    );
    const gearDrop = activeDrops.find((d) => d.it.k === 'seam_reaper' || d.it.k === 'prism_raillance');
    assert.ok(gearDrop, 'dropped guaranteed seam_reaper or prism_raillance');
    gearSeen.add(gearDrop.it.k);

    const barDrop = activeDrops.find((d) => d.it.k === 'eclipse_bar');
    assert.ok(barDrop, 'dropped guaranteed eclipse_bar');
    assert.ok(barDrop.it.n >= 3 && barDrop.it.n <= 5, `eclipse_bar count 3-5 (got ${barDrop.it.n})`);

    const shardDrop = activeDrops.find((d) => d.it.k === 'star_shard');
    assert.ok(shardDrop, 'dropped guaranteed star_shard');
    assert.ok(shardDrop.it.n >= 4 && shardDrop.it.n <= 7, `star_shard count 4-7 (got ${shardDrop.it.n})`);

    const essDrop = activeDrops.find((d) => d.it.k === 'seam_essence');
    assert.ok(essDrop, 'dropped guaranteed seam_essence');
    assert.ok(essDrop.it.n >= 5 && essDrop.it.n <= 8, `seam_essence count 5-8 (got ${essDrop.it.n})`);

    const scrollDrop = activeDrops.find(
      (d) => d.it.k === 'scroll_frost_ring' || d.it.k === 'scroll_gloom_chains',
    );
    assert.ok(scrollDrop, 'dropped guaranteed scroll_frost_ring or scroll_gloom_chains');
    scrollsSeen.add(scrollDrop.it.k);

    if (activeDrops.some((d) => d.it.k === 'prism_seraph_echo' || d.it.k === 'cleft_moon_echo')) {
      echoDrops++;
    }
  }

  assert.ok(echoDrops > 0 && echoDrops < 14, `expected ~40% echo bonus drop rate across 14 runs (got ${echoDrops}/14)`);
  assert.ok(gearSeen.size >= 1, 'signature glacial weapons verified');
  assert.ok(scrollsSeen.size >= 1, 'frost/warden skill scrolls verified');
});

test('Timeout cleanly withdraws Nāga-Śīta, dissolves domain, restores chill, and hides frs view without victory loot', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: FrostBossState | null = startFrostBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  m.hp = Math.floor(FROST_HP * FROST_PHASE2_RATIO);
  st = tickFrostBoss(sim, st, 0.05);
  assert.ok(st && st.phase === 2);

  st.chilled[p.id] = { timer: 1.2, restoreMult: 1 };
  p.body.moveMult = FROST_CHILL_MOVE_MUL;

  fx.length = 0;
  st.timeout = 0.05;
  const after = tickFrostBoss(sim, st, 0.1);
  assert.equal(after, null, 'boss withdrew on timeout');
  assert.equal(p.body.moveMult, 1, 'chill slow cleared on timeout withdrawal');
  assert.ok(!sim.flags.has('domain:frost'), 'victory flag NOT granted on timeout');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved domain on withdrawal');
  assert.ok(frsEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid frs view on withdrawal');
  assert.equal(realm.drops.list.filter((d) => d.active).length, 0, 'no victory loot dropped on timeout');
});

test('triggerFrostCutscene spawns and immediately triggers Phase 2 dm=4 deterministically', () => {
  const { sim, p, fx } = setupSim(9191);
  const st = triggerFrostCutscene(sim, p);
  assert.ok(st, 'cutscene state returned');
  assert.equal(st.phase, 2);
  assert.equal(st.atkState, 4);
  assert.ok(st.transitionT > 5.0 && st.transitionT <= FROST_TRANSITION_SEC);
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 4).length, 1, 'emitted dm=4 once');
});
