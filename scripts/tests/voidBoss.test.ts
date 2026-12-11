// Unit & integration tests for Kāla-Nāśa, Void-Rift Sovereign (`src/sim/voidBoss.ts`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import {
  VOID_BOSS_ID,
  VOID_BOSS_NAME,
  VOID_CASCADE_PARRY_POSTURE_GAIN,
  VOID_DOMAIN_ID,
  VOID_DOMAIN_NAME,
  VOID_FX_TAG,
  VOID_GRAVITY_SAFE_JUMP_H,
  VOID_HP,
  VOID_MAX_POSTURE,
  VOID_PHASE2_CD_MUL,
  VOID_PHASE2_RATIO,
  VOID_POSTURE_DECAY_DELAY,
  VOID_STAGGER_SEC,
  VOID_TELEGRAPHS,
  VOID_TRANSITION_SEC,
  applyVoidBossPostureDamage,
  registerVoidBossParry,
  snapshotVoidBoss,
  startVoidBoss,
  tickVoidBoss,
  triggerVoidCutscene,
  type VoidBossState,
} from '../../src/sim/voidBoss';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

type VdbFx = [typeof VOID_FX_TAG, number, number, number, number, number, number, number, number, number];

function vdbEventsOf(fx: Fx[]): VdbFx[] {
  return fx.filter((e) => (e[0] as string) === VOID_FX_TAG) as unknown as VdbFx[];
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

const worldRecord = (rnd = 5055): WorldRecord => ({
  format: 2,
  id: 'w-vdb',
  name: 'VoidBossTest',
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

function setupSim(rnd = 5055) {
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
  const p = sim.join('p1', 'RiftDuelist', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.stats.hp = 1200;
  p.stats.maxHp = 1200;
  return { sim, p, realm: sim.realms[0], fx };
}

test('startVoidBoss spawns Kāla-Nāśa (b_void_sovereign, domainId 5, 9,200 HP) with clean snapshot and no Phase-1 dm=5', () => {
  const { sim, p, realm, fx } = setupSim();
  const st = startVoidBoss(sim, p, 5, 11, 5, 1337);
  assert.ok(st, 'VoidBossState created');
  assert.equal(st.id, VOID_BOSS_ID);
  assert.equal(VOID_BOSS_ID, 'b_void_sovereign');
  assert.equal(st.domainId, VOID_DOMAIN_ID);
  assert.equal(VOID_DOMAIN_ID, 5);
  assert.equal(st.phase, 1);
  assert.equal(st.domainActive, false);
  assert.equal(st.maxHp, VOID_HP);
  assert.equal(VOID_HP, 9200);
  assert.equal(VOID_PHASE2_RATIO, 0.55);
  assert.equal(VOID_TRANSITION_SEC, 5.4);
  assert.equal(st.posture, 0);
  assert.equal(st.maxPosture, VOID_MAX_POSTURE);

  const m = realm.mobs.byId(st.mobId);
  assert.ok(m, 'backing hostile mob spawned');
  assert.equal(m.hp, VOID_HP);
  assert.equal(m.maxHp, VOID_HP);
  assert.equal(m.h, 3.9);

  const snap = snapshotVoidBoss(sim, st);
  assert.ok(snap, 'snapshot created');
  assert.equal(snap.id, 'b_void_sovereign');
  assert.equal(snap.name, VOID_BOSS_NAME);
  assert.equal(snap.domainId, 5);
  assert.equal(snap.domainName, VOID_DOMAIN_NAME);
  assert.equal(snap.phase, 1);
  assert.equal(snap.hp, VOID_HP);
  assert.equal(snap.posture, 0);
  assert.equal(snap.staggered, false);
  assert.equal(snap.parryWindowOpen, false);
  assert.equal(snap.laser.active, false);

  const vdbEvents = vdbEventsOf(fx);
  assert.ok(vdbEvents.length >= 1, 'initial vdb FX emitted');
  assert.equal(vdbEvents[0][1], m.id);
  assert.equal(vdbEvents[0][2], 1, 'initial phase is 1');
  assert.equal(vdbEvents[0][3], 0, 'initial atkState is 0');
  assert.equal(vdbEvents[0][8], VOID_HP);
  assert.equal(vdbEvents[0][9], VOID_HP);

  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 5).length, 0, 'Phase 1 must NOT trigger dm=5');
});

test('Phase 1 cycles all 4 signature attacks (atkState 1..4) with telegraphs, laser arc, cascade parries, and ZERO minions', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, 4242);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  const seenStates = new Set<number>();
  let maxCrossCleaveBlades = 0;
  let sawGravityHazard = false;
  let sawLaserActive = false;
  let maxLaserProgress = 0;
  let sawLaserPbm = false;
  let maxCascadeStrike = 0;
  let sawParryWindow = false;
  let teleportsSeen = 0;

  for (let i = 0; i < 320; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevTpn = m.tpn;
    realm.proj.clear();
    fx.length = 0;

    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st, 'encounter stays active in Phase 1');
    seenStates.add(st.atkState);

    if (m.tpn > prevTpn) teleportsSeen += m.tpn - prevTpn;
    if (st.parryWindowT > 0) sawParryWindow = true;

    if (st.atkState === 1) {
      const blades = realm.proj.list.filter((q) => q.active && q.key === 'moonblade' && q.el === 'rift').length;
      if (blades > maxCrossCleaveBlades) maxCrossCleaveBlades = blades;
    }

    if (st.hazards.some((h) => h.kind === 'gravity_implosion')) {
      sawGravityHazard = true;
    }

    if (st.atkState === 3 && st.laser.active) {
      sawLaserActive = true;
      if (st.laser.progress > maxLaserProgress) maxLaserProgress = st.laser.progress;
      if (fx.some((e) => e[0] === 'pbm')) sawLaserPbm = true;
    }

    if (st.atkState === 4 && st.cascadeStrike > maxCascadeStrike) {
      maxCascadeStrike = st.cascadeStrike;
    }

    // Strict zero-minion invariant every tick
    assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'Kāla-Nāśa must NEVER spawn minions');
    if (st.atkSeq >= 4 && st.activeAtk === -1 && st.hazards.length === 0) break;
  }

  assert.equal(st!.phase, 1, 'still Phase 1 above 55% HP');
  assert.ok(st!.atkSeq >= 4, `expected >= 4 attacks cycled, got ${st!.atkSeq}`);
  assert.ok(seenStates.has(1), 'executed Rift-Step Cross-Cleave (atkState 1)');
  assert.ok(seenStates.has(2), 'executed Gravity Well Implosion (atkState 2)');
  assert.ok(seenStates.has(3), 'executed Dimension Severance (atkState 3)');
  assert.ok(seenStates.has(4), 'executed Shattered Horizon Cascade (atkState 4)');
  assert.ok(!seenStates.has(5), 'Phase 1 must NOT trigger Phase-2 Domain Shift (atkState 5)');

  assert.equal(maxCrossCleaveBlades, 4, 'Rift-Step Cross-Cleave unleashed 4 crossing X-cleave rift blades');
  assert.ok(sawGravityHazard, 'Gravity Well Implosion queued delayed gravity_implosion hazard');
  assert.ok(sawLaserActive && sawLaserPbm && maxLaserProgress >= 0.85, 'Dimension Severance swept full crimson-violet laser arc');
  assert.equal(maxCascadeStrike, 3, 'Shattered Horizon Cascade executed all 3 sequential teleport strikes');
  assert.ok(sawParryWindow, 'exposed crisp parry telegraph windows');
  assert.ok(teleportsSeen >= 4, `expected >= 4 blink teleports across Cross-Cleave + Cascade (got ${teleportsSeen})`);
});

test('Gravity Well Implosion pulls grounded players inward and is cleanly dodgeable by jump or wings', () => {
  const { sim, p, realm } = setupSim();
  let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, 101);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  // Force Gravity Well Implosion (atkState 2) directly
  st.atkBag = [1];
  st.atkCd = 0.01;
  p.body.teleport(m.x + 8.0, 11.0, m.z);
  const startDist = Math.hypot(p.body.x - m.x, p.body.z - m.z);

  // Tick through pull phase
  for (let i = 0; i < 16; i++) {
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
  }
  const pulledDist = Math.hypot(p.body.x - st!.wellX, p.body.z - st!.wellZ);
  assert.ok(pulledDist < startDist - 0.5, `expected inward gravity pull (${startDist.toFixed(2)} -> ${pulledDist.toFixed(2)})`);
  assert.ok(p.body.kbx < 0, 'inward knockback impulse applied toward gravity well');

  // Test 1: Jumping player above VOID_GRAVITY_SAFE_JUMP_H cleanly dodges detonation
  st!.atkCd = 99;
  st!.activeAtk = -1;
  st!.hazards.length = 0;
  p.body.teleport(st!.wellX + 3.0, 11.0 + VOID_GRAVITY_SAFE_JUMP_H + 0.35, st!.wellZ);
  p.gliding = false;
  p.stats.hurtT = 0;
  const hpJumpBefore = p.stats.hp;
  st!.hazards.push({
    x: st!.wellX,
    y: 11.0,
    z: st!.wellZ,
    timer: 0.04,
    radius: 8.5,
    innerRadius: 0,
    maxHeight: VOID_GRAVITY_SAFE_JUMP_H,
    dmg: 74,
    airborneDodgeable: true,
    kind: 'gravity_implosion',
  });
  st = tickVoidBoss(sim, st, 0.08);
  assert.ok(st);
  assert.equal(p.stats.hp, hpJumpBefore, 'jumping player cleanly dodged Gravity Well detonation');

  // Test 2: Wing-gliding player cleanly dodges detonation even at low altitude
  p.body.teleport(st.wellX + 3.0, 11.5, st.wellZ);
  p.gliding = true;
  p.stats.hurtT = 0;
  const hpWingsBefore = p.stats.hp;
  st.hazards.push({
    x: st.wellX,
    y: 11.0,
    z: st.wellZ,
    timer: 0.04,
    radius: 8.5,
    innerRadius: 0,
    maxHeight: VOID_GRAVITY_SAFE_JUMP_H,
    dmg: 74,
    airborneDodgeable: true,
    kind: 'gravity_implosion',
  });
  st = tickVoidBoss(sim, st, 0.08);
  assert.ok(st);
  assert.equal(p.stats.hp, hpWingsBefore, 'wing-gliding player cleanly dodged Gravity Well detonation');

  // Test 3: Grounded non-gliding player takes lethal void detonation damage
  p.body.teleport(st.wellX + 3.0, 11.0, st.wellZ);
  p.gliding = false;
  p.body.gliding = 0;
  p.stats.hurtT = 0;
  const hpGroundBefore = p.stats.hp;
  st.hazards.push({
    x: st.wellX,
    y: 11.0,
    z: st.wellZ,
    timer: 0.04,
    radius: 8.5,
    innerRadius: 0,
    maxHeight: VOID_GRAVITY_SAFE_JUMP_H,
    dmg: 74,
    airborneDodgeable: true,
    kind: 'gravity_implosion',
  });
  st = tickVoidBoss(sim, st, 0.08);
  assert.ok(st);
  assert.ok(p.stats.hp < hpGroundBefore, 'grounded player inside gravity well took void detonation damage');
});

test('Dimension Severance sweeping laser hits grounded player once per sweep and is evadable by wings/high jump', () => {
  const { sim, p, realm } = setupSim();
  let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, 202);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  // Grounded player directly in front of boss during sweep
  p.body.teleport(m.x, 11.0, m.z + 6.0);
  p.gliding = false;
  p.stats.hurtT = 0;
  st.atkBag = [2];
  st.atkCd = 0.01;
  const hpBefore = p.stats.hp;
  let hits = 0;

  for (let i = 0; i < 40; i++) {
    const prevHp = p.stats.hp;
    p.stats.hurtT = 0;
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
    if (p.stats.hp < prevHp) hits++;
    if (st.atkSeq >= 1 && st.activeAtk === -1) break;
  }
  assert.ok(p.stats.hp < hpBefore, 'grounded player in laser arc took Dimension Severance damage');
  assert.equal(hits, 1, 'Dimension Severance hits each target at most ONCE per sweep (no multi-tick shred)');

  // Gliding player evades the next Dimension Severance cleanly
  p.body.teleport(m.x, 11.5, m.z + 6.0);
  p.gliding = true;
  p.stats.hurtT = 0;
  const hpGlideBefore = p.stats.hp;
  st!.atkBag = [2];
  st!.atkCd = 0.01;
  for (let i = 0; i < 40; i++) {
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
    if (st.atkSeq >= 2 && st.activeAtk === -1) break;
  }
  assert.equal(p.stats.hp, hpGlideBefore, 'wing-gliding player cleanly evaded Dimension Severance laser');
});

test('Parrying all 3 Shattered Horizon Cascade strikes breaks posture, triggers Stagger window + riposte bonus, and decays cleanly', () => {
  const { sim, p, realm } = setupSim();
  let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, 777);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  // Force Shattered Horizon Cascade (atkState 4)
  st.atkBag = [3];
  st.atkCd = 0.01;
  const playerStartHp = p.stats.hp;
  const bossStartHp = m.hp;

  // Whenever parryWindowT opens, player activates server-validated timed parry (`p.parryTick`)
  for (let i = 0; i < 80; i++) {
    sim.tick++;
    if (st.parryWindowT > 0) {
      p.parryTick = sim.tick + 10;
    }
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
    if (st.staggerT > 0) break;
  }

  assert.equal(p.stats.hp, playerStartHp, 'perfectly parrying all 3 cascade strikes took ZERO player damage');
  assert.equal(st!.cascadeParries, 3, 'registered all 3 cascade strike parries');
  assert.equal(st!.parryCount, 3, 'registered 3 total parries');
  assert.ok(m.hp < bossStartHp, 'parry counter-reflected damage onto the boss');
  assert.equal(st!.posture, VOID_MAX_POSTURE, `3 x ${VOID_CASCADE_PARRY_POSTURE_GAIN} filled posture gauge to 100`);
  assert.ok(st!.staggerT > 2.5 && st!.staggerT <= VOID_STAGGER_SEC, 'entered full Stagger window on posture break');
  assert.equal(st!.staggerCount, 1);
  assert.equal(st!.activeAtk, -1, 'posture break interrupted active combo');
  assert.equal(snapshotVoidBoss(sim, st)!.staggered, true, 'snapshot reports staggered = true');

  // Verify bonus riposte damage amplification while staggered
  const hpBeforeRiposte = m.hp;
  st!.lastObservedHp = m.hp;
  m.hp -= 200; // simulate a 200-dmg player strike while boss is staggered
  st = tickVoidBoss(sim, st, 0.05);
  assert.ok(st);
  assert.ok(
    m.hp < hpBeforeRiposte - 200,
    `staggered boss took bonus riposte damage (expected < ${hpBeforeRiposte - 200}, got ${m.hp})`,
  );

  // Advance past stagger recovery and verify posture resets cleanly
  for (let i = 0; i < 60; i++) {
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
    if (st.staggerT === 0) break;
  }
  assert.equal(st!.staggerT, 0, 'stagger window ended cleanly');
  assert.equal(st!.posture, 0, 'posture reset to 0 after stagger recovery');

  // Verify passive posture decay after grace delay
  applyVoidBossPostureDamage(sim, st!, 40, p);
  assert.equal(st!.posture, 40);
  st!.atkCd = 99;
  for (let i = 0; i < Math.ceil((VOID_POSTURE_DECAY_DELAY + 2.0) / 0.1); i++) {
    st = tickVoidBoss(sim, st, 0.1);
    assert.ok(st);
  }
  assert.ok(st!.posture < 40, `posture decayed passively after grace delay (got ${st!.posture.toFixed(1)})`);
});

test('Phase 2 triggers atkState 5 and dm=5 ONCE at <=55% HP, holds 5.4s invulnerable, accelerates cadence, and spawns rift-echo followups with ZERO minions', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, 8080);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const phase2Floor = Math.floor(VOID_HP * VOID_PHASE2_RATIO);
  assert.equal(phase2Floor, 5060);

  // Measure Phase 1 post-Cross-Cleave cooldown
  st.atkBag = [0];
  st.atkCd = 0.01;
  let p1Cd = 0;
  for (let i = 0; i < 40; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
    if (prevAtk === 0 && st.activeAtk === -1) {
      p1Cd = st.atkCd;
      break;
    }
  }
  assert.ok(p1Cd > 1.3, `expected Phase 1 cooldown > 1.3s, got ${p1Cd}`);

  // Drop boss below 55% HP -> trigger Phase-2 Domain Shift (atkState 5, domainId = 5)
  m.hp = phase2Floor - 600;
  st = tickVoidBoss(sim, st, 0.05);
  assert.ok(st);
  assert.equal(st.phase, 2, 'transitioned to Phase 2');
  assert.equal(st.domainActive, true, 'Astral Singularity domain active');
  assert.equal(st.atkState, 5, 'in Phase-2 Domain Shift Trigger state (atkState 5)');
  assert.ok(st.transitionT > 5.2 && st.transitionT <= VOID_TRANSITION_SEC);
  assert.equal(m.hp, phase2Floor, 'HP clamped to 55% floor on Phase-2 transition');

  const dmStarts = fx.filter((e) => e[0] === 'dm' && e[1] === VOID_DOMAIN_ID);
  assert.equal(dmStarts.length, 1, 'Astral Singularity dm=5 emitted exactly ONCE');
  assert.equal(dmStarts[0][6], 260, 'dm=5 includes 260s domain duration');
  assert.ok(
    fx.some((e) => e[0] === 'n' && e[1] === VOID_DOMAIN_NAME),
    'broadcasted The Astral Singularity banner',
  );

  // Tick through 5.4s invulnerable hold while attempting lethal damage
  for (let i = 0; i < 52; i++) {
    m.hp = 10;
    st = tickVoidBoss(sim, st, 0.1);
    assert.ok(st);
    assert.ok(m.hp >= phase2Floor, 'boss remains invulnerable during 5.4s Astral Singularity transition');
  }
  for (let i = 0; i < 4; i++) {
    st = tickVoidBoss(sim, st, 0.1);
    assert.ok(st);
  }
  assert.equal(st!.transitionT, 0, '5.4s transition hold completed');
  assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions spawned on Phase-2 entry');

  // Measure Phase 2 post-Cross-Cleave cooldown + verify rift-echo followups
  fx.length = 0;
  st!.atkBag = [0, 1, 2, 3];
  st!.atkCd = 0.01;
  let p2Cd = 0;
  let sawRiftEcho = false;
  let sawVoidRing = false;

  for (let i = 0; i < 240; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    st = tickVoidBoss(sim, st, 0.05);
    assert.ok(st);
    if (prevAtk === 0 && st.activeAtk === -1 && p2Cd === 0) {
      p2Cd = st.atkCd;
    }
    if (st.hazards.some((h) => h.kind === 'rift_echo')) sawRiftEcho = true;
    if (st.hazards.some((h) => h.kind === 'void_ring')) sawVoidRing = true;
    assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions throughout Phase 2');
    if (p2Cd > 0 && sawRiftEcho && sawVoidRing) break;
  }

  assert.ok(p2Cd > 0, 'observed Phase 2 cooldown');
  assert.ok(
    Math.abs(p2Cd / p1Cd - VOID_PHASE2_CD_MUL) < 0.02,
    `expected Phase 2 cadence multiplier ~${VOID_PHASE2_CD_MUL}, got ${(p2Cd / p1Cd).toFixed(3)}`,
  );
  assert.ok(sawRiftEcho, 'Phase 2 queued delayed rift_echo followups');
  assert.ok(sawVoidRing, 'Phase 2 Gravity Well queued outer void_ring echo followup');
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === VOID_DOMAIN_ID).length, 0, 'dm=5 NEVER re-triggers');
});

test('Deterministic seeded AI reproduces identical attack sequences for identical seeds and avoids consecutive repeats', () => {
  function runSequence(seed: number): number[] {
    const { sim, p } = setupSim(9001);
    let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, seed);
    assert.ok(st);
    const seq: number[] = [];
    let lastSeq = 0;
    for (let i = 0; i < 650; i++) {
      p.stats.hp = p.stats.maxHp;
      st = tickVoidBoss(sim, st, 0.05);
      assert.ok(st);
      if (st.atkSeq > lastSeq) {
        lastSeq = st.atkSeq;
        seq.push(st.atkState);
      }
      if (seq.length >= 8) break;
    }
    return seq;
  }

  const runA = runSequence(123456);
  const runB = runSequence(123456);
  const runC = runSequence(987654);

  assert.equal(runA.length, 8, 'captured 8 attacks in deterministic replay');
  assert.deepEqual(runA, runB, 'identical seeds produce identical attack order');
  assert.notDeepEqual(runA, runC, 'distinct seeds produce distinct attack orderings');

  // Verify no consecutive duplicate attacks across bag refills
  for (let i = 1; i < runA.length; i++) {
    assert.notEqual(runA[i], runA[i - 1], `no consecutive duplicate attacks at index ${i}`);
  }
  // Verify first 4 attacks cover all 4 unique moves {1, 2, 3, 4}
  assert.deepEqual([...new Set(runA.slice(0, 4))].sort(), [1, 2, 3, 4]);
});

test('Defeating Kāla-Nāśa dissolves Astral Singularity (dm=0), hides vdb view, and drops ONLY valid mythic ITEMS', () => {
  let echoDrops = 0;
  for (let run = 0; run < 12; run++) {
    const { sim, p, realm, fx } = setupSim(4000 + run * 6131);
    let st: VoidBossState | null = startVoidBoss(sim, p, 5, 11, 5, 100 + run);
    assert.ok(st);
    const m = realm.mobs.byId(st.mobId)!;

    // Enter Phase 2 and complete the 5.4s Astral Singularity hold
    m.hp = Math.floor(VOID_HP * VOID_PHASE2_RATIO);
    st = tickVoidBoss(sim, st, 0.05);
    for (let i = 0; i < 56; i++) st = tickVoidBoss(sim, st, 0.1);
    assert.ok(st && st.phase === 2 && st.transitionT === 0);

    // Defeat the boss
    fx.length = 0;
    m.hp = 0;
    const after = tickVoidBoss(sim, st, 0.05);
    assert.equal(after, null, 'encounter cleared on defeat');
    assert.ok(sim.flags.has('domain:void'), 'marked domain:void victory flag');
    assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved Astral Singularity with dm=0');
    assert.ok(vdbEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid 3D Void Boss view with vdb mobId=0');
    assert.ok(fx.some((e) => e[0] === 's' && e[1] === 'levelup'), 'played victory levelup sound');

    const activeDrops = realm.drops.list.filter((d) => d.active);
    assert.ok(activeDrops.length >= 6, `expected >= 6 victory drops, got ${activeDrops.length}`);
    for (const d of activeDrops) {
      assert.ok(ITEMS.has(d.it.k), `dropped item key "${d.it.k}" MUST exist in src/data/items.ts`);
    }

    assert.ok(
      activeDrops.some((d) => d.it.k === 'nightlord_greatsword'),
      'dropped guaranteed mythic nightlord_greatsword relic',
    );
    assert.ok(
      activeDrops.some((d) => d.it.k === 'night_tear_orb'),
      'dropped guaranteed mythic night_tear_orb relic',
    );
    assert.ok(
      activeDrops.some((d) => d.it.k === 'abyssal_twinblades' || d.it.k === 'veil_odachi'),
      'dropped guaranteed endgame signature weapon',
    );
    assert.ok(activeDrops.some((d) => d.it.k === 'abyssal_heart'), 'dropped guaranteed abyssal_heart');
    assert.ok(activeDrops.some((d) => d.it.k === 'eclipse_bar'), 'dropped guaranteed eclipse_bar');
    assert.ok(activeDrops.some((d) => d.it.k === 'star_shard'), 'dropped guaranteed star_shard');
    assert.ok(activeDrops.some((d) => d.it.k === 'seam_essence'), 'dropped guaranteed seam_essence');
    assert.ok(
      activeDrops.some(
        (d) =>
          d.it.k === 'scroll_void_rift_cut' ||
          d.it.k === 'scroll_gravity_well' ||
          d.it.k === 'scroll_abyssal_crown',
      ),
      'dropped guaranteed void/astral skill scroll',
    );
    if (activeDrops.some((d) => d.it.k === 'cleft_moon_echo' || d.it.k === 'prism_seraph_echo')) {
      echoDrops++;
    }
  }
  assert.ok(echoDrops > 0 && echoDrops < 12, `expected ~45% bonus echo drop rate (got ${echoDrops}/12)`);
});

test('Timeout cleanly withdraws Kāla-Nāśa, dissolves domain, and drops ZERO loot; triggerVoidCutscene enters dm=5 immediately', () => {
  const { sim, p, realm, fx } = setupSim(7171);
  let st = triggerVoidCutscene(sim, p);
  assert.ok(st, 'cutscene state created');
  assert.equal(st.phase, 2);
  assert.equal(st.atkState, 5);
  assert.ok(st.transitionT > 5.0 && st.transitionT <= VOID_TRANSITION_SEC);
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 5).length, 1, 'emitted dm=5 once');

  // Verify registerVoidBossParry is cleanly ignored during invulnerable cutscene
  const parryDuringCutscene = registerVoidBossParry(sim, st, p);
  assert.equal(parryDuringCutscene.parried, false);

  // Verify timeout withdrawal
  fx.length = 0;
  st.timeout = 0.05;
  const after = tickVoidBoss(sim, st, 0.1);
  assert.equal(after, null, 'boss withdrew on timeout');
  assert.ok(!sim.flags.has('domain:void'), 'victory flag NOT granted on timeout');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved domain on withdrawal');
  assert.ok(vdbEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid vdb view on withdrawal');
  assert.equal(realm.drops.list.filter((d) => d.active).length, 0, 'no victory loot dropped on timeout');

  // Also sanity check VOID_TELEGRAPHS values are strictly positive
  for (const [k, v] of Object.entries(VOID_TELEGRAPHS)) {
    assert.ok(v > 0, `telegraph timing ${k} must be positive`);
  }
});
