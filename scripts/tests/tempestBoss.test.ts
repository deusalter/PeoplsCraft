// Unit & integration tests for Vajra-Jīmūt, The Tempest-Spear Sovereign (`src/sim/tempestBoss.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import {
  TEMPEST_HP,
  TEMPEST_PHASE2_RATIO,
  startTempestBoss,
  tickTempestBoss,
  type TempestBossState,
} from '../../src/sim/tempestBoss';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

type TmpFx = ['tmp', number, number, number, number, number, number, number, number, number];

function tmpEventsOf(fx: Fx[]): TmpFx[] {
  return fx.filter((e) => (e[0] as string) === 'tmp') as unknown as TmpFx[];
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

const worldRecord = (rnd = 4242): WorldRecord => ({
  format: 2,
  id: 'w-tmp',
  name: 'TempestBossTest',
  seed: 1337,
  seedText: '1337',
  created: 0,
  played: 0,
  owner: 'local',
  palettes: [],
  names: {},
  state: {
    clock: 0.7,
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

function setupSim(rnd = 4242) {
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
  const p = sim.join('p1', 'Stormblade', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.stats.hp = 600;
  p.stats.maxHp = 600;
  return { sim, p, realm: sim.realms[0], fx };
}

test('startTempestBoss spawns 6,800 HP sovereign and emits tmp packet without triggering dm in Phase 1', () => {
  const { sim, p, realm, fx } = setupSim();
  const st = startTempestBoss(sim, p, 5, 11, 5);
  assert.ok(st, 'TempestBossState created');
  assert.equal(st.phase, 1);
  assert.equal(st.maxHp, TEMPEST_HP);
  assert.equal(TEMPEST_HP, 6800);
  assert.equal(TEMPEST_PHASE2_RATIO, 0.55);

  const m = realm.mobs.byId(st.mobId);
  assert.ok(m, 'backing hostile mob spawned');
  assert.equal(m.hp, TEMPEST_HP);
  assert.equal(m.maxHp, TEMPEST_HP);
  assert.equal(m.hw, 0.8);
  assert.equal(m.h, 3.4);

  const tmpEvents = tmpEventsOf(fx);
  assert.ok(tmpEvents.length >= 1, 'initial tmp FX emitted');
  assert.equal(tmpEvents[0][1], m.id);
  assert.equal(tmpEvents[0][2], 1, 'initial phase is 1');
  assert.equal(tmpEvents[0][3], 0, 'initial atkState is 0');
  assert.equal(tmpEvents[0][8], TEMPEST_HP);
  assert.equal(tmpEvents[0][9], TEMPEST_HP);

  const dmEvents = fx.filter((e) => e[0] === 'dm' && e[1] === 2);
  assert.equal(dmEvents.length, 0, 'Phase 1 must NOT trigger Tempest Eye Dimension dm cutscene');
});

test('Phase 1 executes Joust Dash (14-block + 3 bursts), Halberd Sweep (5-bolt lightning), and Sky-Vault (9-block + 8-block ring) with ZERO minions', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: TempestBossState | null = startTempestBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const startGroundY = m.y;

  const seenStates = new Set<number>();
  let maxJoustBurstsQueued = 0;
  let joustBurstsDetonated = 0;
  let maxSpreadLightning = 0;
  let peakVaultY = m.y;
  let sawVaultStormRing8 = false;
  let joustStartPos: [number, number] | null = null;
  let joustMovedDist = 0;

  for (let i = 0; i < 200; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevJoustHazards = st.hazards.filter((h) => h.kind === 'joust_burst').length;
    const fxBefore = fx.length;
    realm.proj.clear();

    if (st.activeAtk === 0 && st.atkTimer < 0.45) {
      joustStartPos = [m.x, m.z];
    }

    st = tickTempestBoss(sim, st, 0.05);
    assert.ok(st, 'encounter stays active in Phase 1');
    seenStates.add(st.atkState);

    if (st.activeAtk === 0 && joustStartPos) {
      const moved = Math.hypot(m.x - joustStartPos[0], m.z - joustStartPos[1]);
      if (moved > joustMovedDist) joustMovedDist = moved;
    }

    const curJoustHazards = st.hazards.filter((h) => h.kind === 'joust_burst').length;
    if (curJoustHazards > maxJoustBurstsQueued) maxJoustBurstsQueued = curJoustHazards;
    if (curJoustHazards < prevJoustHazards) joustBurstsDetonated += prevJoustHazards - curJoustHazards;

    const spawnedLightning = realm.proj.list.filter((q) => q.active && q.key === 'lightning').length;
    if (st.atkState === 2 && spawnedLightning > maxSpreadLightning) {
      maxSpreadLightning = spawnedLightning;
    }
    if (st.atkState === 3 && m.y > peakVaultY) peakVaultY = m.y;

    for (let j = fxBefore; j < fx.length; j++) {
      const ev = fx[j];
      if (st.atkState === 3 && ev[0] === 'p' && ev[1] === BURST.slamRing && ev[5] === 8) {
        sawVaultStormRing8 = true;
      }
    }

    // Strict zero-minion invariant every tick
    const activeMobs = realm.mobs.list.filter((q) => q.active);
    assert.equal(activeMobs.length, 1, 'Tempest boss must NEVER spawn minions');
  }

  assert.equal(st!.phase, 1, 'still Phase 1 above 55% HP');
  assert.ok(st!.atkSeq >= 3, `expected >= 3 Phase 1 attacks cycled, got ${st!.atkSeq}`);
  assert.ok(seenStates.has(1), 'executed Lightning Joust Dash (atkState 1)');
  assert.ok(seenStates.has(2), 'executed Halberd Sweep & Forked Bolts (atkState 2)');
  assert.ok(seenStates.has(3), 'executed Sky-Vault Spear Drop (atkState 3)');
  assert.ok(!seenStates.has(5), 'Phase 1 must NOT use Phase 2 Eye of the Storm Judgement (atkState 5)');

  assert.ok(joustMovedDist >= 13.5 && joustMovedDist <= 14.5, `expected ~14-block joust dash, got ${joustMovedDist.toFixed(2)}`);
  assert.equal(maxJoustBurstsQueued, 3, `expected 3 delayed joust bursts queued, got ${maxJoustBurstsQueued}`);
  assert.ok(joustBurstsDetonated >= 3, `expected all 3 delayed joust bursts to detonate, got ${joustBurstsDetonated}`);
  assert.equal(maxSpreadLightning, 5, `expected 5-bolt lightning spread in Halberd Sweep, got ${maxSpreadLightning}`);
  assert.ok(peakVaultY >= startGroundY + 8.5, `expected ~9-block sky-vault leap (peak ${peakVaultY - startGroundY})`);
  assert.ok(sawVaultStormRing8, 'Sky-Vault Spear Drop blasted 8-block BURST.slamRing');
  assert.equal(
    fx.filter((e) => e[0] === 'dm' && e[1] === 2).length,
    0,
    'no Tempest Eye domain shift emitted while HP > 55%',
  );
});

test('Phase 2 transition triggers dm=2 ONCE, holds 5.2s invulnerable, spawns ZERO minions, accelerates cadence 35%, and executes Eye of the Storm Judgement', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: TempestBossState | null = startTempestBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const phase2Floor = Math.floor(TEMPEST_HP * TEMPEST_PHASE2_RATIO);
  assert.equal(phase2Floor, 3740);

  // Measure Phase 1 post-Attack-0 cooldown for cadence comparison
  let p1CdAfterJoust = 0;
  for (let i = 0; i < 60; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    st = tickTempestBoss(sim, st, 0.05);
    assert.ok(st);
    if (prevAtk === 0 && st.activeAtk === -1) {
      p1CdAfterJoust = st.atkCd;
      break;
    }
  }
  assert.ok(p1CdAfterJoust > 1.3, `expected Phase 1 cooldown > 1.3s, got ${p1CdAfterJoust}`);

  // Drop boss below 55% HP -> trigger Phase 2 Tempest Eye Dimension transition
  m.hp = phase2Floor - 300;
  st = tickTempestBoss(sim, st, 0.05);
  assert.ok(st);
  assert.equal(st.phase, 2, 'transitioned to Phase 2');
  assert.equal(st.atkState, 4, 'in Phase 2 transition state (4)');
  assert.ok(st.transitionT > 5.0 && st.transitionT <= 5.2, `5.2s transition hold active (got ${st.transitionT})`);
  assert.equal(m.hp, phase2Floor, 'HP clamped to 55% floor on transition');

  const dmStarts = fx.filter((e) => e[0] === 'dm' && e[1] === 2);
  assert.equal(dmStarts.length, 1, 'Tempest Eye Dimension dm=2 emitted exactly ONCE');
  assert.equal(dmStarts[0][6], 240, 'dm=2 includes 240s domain duration');

  // Tick 5.0s through cutscene while trying to deal damage — must stay invulnerable!
  for (let i = 0; i < 50; i++) {
    m.hp = 400;
    st = tickTempestBoss(sim, st, 0.1);
    assert.ok(st);
    assert.ok(m.hp >= phase2Floor, 'boss remains invulnerable during 5.2s transition');
  }
  assert.ok(st!.transitionT > 0 && st!.transitionT < 0.3, 'still finishing 5.2s hold at 5.0s');

  // Complete remaining transition time
  for (let i = 0; i < 4; i++) {
    st = tickTempestBoss(sim, st, 0.1);
    assert.ok(st);
  }
  assert.equal(st!.transitionT, 0, '5.2s transition hold completed');
  assert.equal(
    realm.mobs.list.filter((q) => q.active).length,
    1,
    'ZERO minions spawned on Phase 2 entry',
  );

  // Cycle Phase 2 combat: verify 35% faster cadence + Attack 3 Eye of the Storm Judgement
  fx.length = 0;
  let p2CdAfterJoust = 0;
  let sawJudgement = false;
  let sawBlink12 = false;
  let maxRadialRingLightning = 0;
  let maxStormPillarsQueued = 0;
  let stormPillarsDetonated = 0;

  for (let i = 0; i < 240; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    const prevTpn = m.tpn;
    const prevPillars = st!.hazards.filter((h) => h.kind === 'storm_pillar').length;
    realm.proj.clear();

    st = tickTempestBoss(sim, st, 0.05);
    assert.ok(st);

    if (prevAtk === 0 && st.activeAtk === -1 && p2CdAfterJoust === 0) {
      p2CdAfterJoust = st.atkCd;
    }
    if (st.atkState === 5) {
      sawJudgement = true;
      if (m.tpn > prevTpn) {
        const dFromPlayer = Math.hypot(m.x - p.body.x, m.z - p.body.z);
        if (dFromPlayer >= 11 && dFromPlayer <= 13.5) sawBlink12 = true;
      }
      const spawned = realm.proj.list.filter((q) => q.active && q.key === 'lightning').length;
      if (spawned > maxRadialRingLightning) maxRadialRingLightning = spawned;
    }

    const curPillars = st.hazards.filter((h) => h.kind === 'storm_pillar').length;
    if (curPillars > maxStormPillarsQueued) maxStormPillarsQueued = curPillars;
    if (curPillars < prevPillars) stormPillarsDetonated += prevPillars - curPillars;

    assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions throughout Phase 2');
    if (sawJudgement && maxRadialRingLightning >= 12 && stormPillarsDetonated >= 3 && p2CdAfterJoust > 0) break;
  }

  assert.ok(p2CdAfterJoust > 0, 'observed Phase 2 post-Joust cooldown');
  assert.ok(
    Math.abs(p2CdAfterJoust / p1CdAfterJoust - 0.65) < 0.02,
    `expected Phase 2 cadence 35% faster (cd ratio ~0.65, got ${(p2CdAfterJoust / p1CdAfterJoust).toFixed(3)})`,
  );
  assert.ok(sawJudgement, 'Phase 2 executed Eye of the Storm Judgement (atkState 5)');
  assert.ok(sawBlink12, 'Eye of the Storm Judgement blinked ~12 blocks away from player');
  assert.equal(maxStormPillarsQueued, 3, `expected 3 sequential radial storm-pillar strikes, got ${maxStormPillarsQueued}`);
  assert.ok(stormPillarsDetonated >= 3, `expected all 3 storm-pillar strikes to detonate, got ${stormPillarsDetonated}`);
  assert.equal(
    maxRadialRingLightning,
    12,
    `expected 12-bolt radial lightning ring in Eye of the Storm Judgement, got ${maxRadialRingLightning}`,
  );
  assert.equal(
    fx.filter((e) => e[0] === 'dm' && e[1] === 2).length,
    0,
    'dm=2 cutscene is NEVER re-triggered during Phase 2 combat',
  );
});

test('Defeating Vajra-Jīmūt dissolves Tempest Eye domain, hides tmp view, and drops victory rewards', () => {
  let owlDrops = 0;
  const scrollKeysSeen = new Set<string>();

  for (let run = 0; run < 12; run++) {
    const { sim, p, realm, fx } = setupSim(1000 + run * 7919);
    let st: TempestBossState | null = startTempestBoss(sim, p, 5, 11, 5);
    assert.ok(st);
    const m = realm.mobs.byId(st.mobId)!;

    // Enter Phase 2 and finish the 5.2s transition
    m.hp = Math.floor(TEMPEST_HP * TEMPEST_PHASE2_RATIO);
    st = tickTempestBoss(sim, st, 0.05);
    for (let i = 0; i < 55; i++) st = tickTempestBoss(sim, st, 0.1);
    assert.ok(st && st.phase === 2 && st.transitionT === 0);

    // Defeat the boss
    fx.length = 0;
    m.hp = 0;
    const after = tickTempestBoss(sim, st, 0.05);
    assert.equal(after, null, 'encounter cleared on defeat');

    assert.ok(
      fx.some((e) => e[0] === 'dm' && e[1] === 0),
      'dissolved Tempest Eye Domain with dm=0',
    );
    assert.ok(
      tmpEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0),
      'hid 3D Tempest Boss view with tmp mobId=0',
    );
    assert.ok(
      fx.some((e) => e[0] === 's' && e[1] === 'levelup'),
      'played victory levelup sound',
    );

    const activeDrops = realm.drops.list.filter((d) => d.active);
    const essDrop = activeDrops.find((d) => d.it.k === 'seam_essence');
    assert.ok(essDrop, 'dropped seam_essence');
    assert.ok(essDrop.it.n >= 5 && essDrop.it.n <= 7, `seam_essence count 5-7 (got ${essDrop.it.n})`);

    const scrollDrop = activeDrops.find(
      (d) => d.it.k === 'scroll_sky_breaker' || d.it.k === 'scroll_tempest_spear',
    );
    assert.ok(scrollDrop, 'dropped guaranteed scroll_sky_breaker or scroll_tempest_spear');
    scrollKeysSeen.add(scrollDrop.it.k);

    if (ITEMS.has('vajra_stormspear')) {
      assert.ok(
        activeDrops.some((d) => d.it.k === 'vajra_stormspear'),
        'dropped guaranteed vajra_stormspear signature weapon',
      );
    }
    if (ITEMS.has('tempest_halberd')) {
      assert.ok(
        activeDrops.some((d) => d.it.k === 'tempest_halberd'),
        'dropped guaranteed tempest_halberd',
      );
    }
    if (activeDrops.some((d) => d.it.k === 'storm_owl_echo')) {
      owlDrops++;
    }
  }

  assert.ok(owlDrops > 0 && owlDrops < 12, `expected ~40% storm_owl_echo bonus drop rate across 12 runs (got ${owlDrops}/12)`);
  assert.ok(scrollKeysSeen.size >= 1, 'scroll rewards verified');
});

test('Timeout cleanly withdraws Vajra-Jīmūt, dissolves domain, and hides tmp view without victory loot', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: TempestBossState | null = startTempestBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  // Trigger Phase 2 first
  m.hp = Math.floor(TEMPEST_HP * TEMPEST_PHASE2_RATIO);
  st = tickTempestBoss(sim, st, 0.05);
  assert.ok(st && st.phase === 2);

  fx.length = 0;
  st.timeout = 0.05;
  const after = tickTempestBoss(sim, st, 0.1);
  assert.equal(after, null, 'boss withdrew on timeout');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved domain on withdrawal');
  assert.ok(tmpEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid tmp view on withdrawal');
  assert.equal(
    realm.drops.list.filter((d) => d.active).length,
    0,
    'no victory loot dropped on timeout withdrawal',
  );
});
