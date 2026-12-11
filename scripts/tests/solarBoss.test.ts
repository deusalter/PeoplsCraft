// Unit & integration tests for Sūrya-Kund, The Solar Crucible Juggernaut:
// `src/sim/solarBoss.ts`, `src/render/solarView.ts`, and `DomainShift` (`domainId = 3`).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { B } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { DomainShift, type DomainAudio } from '../../src/render/domainShift';
import { SolarView } from '../../src/render/solarView';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import {
  SOLAR_HP,
  SOLAR_PHASE2_RATIO,
  SOLAR_TRANSITION_SEC,
  startSolarBoss,
  tickSolarBoss,
  type SolarBossState,
} from '../../src/sim/solarBoss';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

type SolFx = ['sol', number, number, number, number, number, number, number, number, number];

function solEventsOf(fx: Fx[]): SolFx[] {
  return fx.filter((e) => (e[0] as string) === 'sol') as unknown as SolFx[];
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

const worldRecord = (rnd = 5151): WorldRecord => ({
  format: 2,
  id: 'w-sol',
  name: 'SolarBossTest',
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

function setupSim(rnd = 5151) {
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
  const p = sim.join('p1', 'Sunbreaker', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  p.fallPeak = 11;
  p.riseY = 11;
  p.riseTick = sim.tick;
  p.stats.hp = 800;
  p.stats.maxHp = 800;
  return { sim, p, realm: sim.realms[0], fx };
}

function mockAudio(): { audio: DomainAudio; played: string[] } {
  const played: string[] = [];
  return {
    played,
    audio: {
      play(name: string) {
        played.push(name);
      },
    },
  };
}

test('startSolarBoss spawns 7,400 HP juggernaut and emits sol packet without triggering dm=3 in Phase 1', () => {
  const { sim, p, realm, fx } = setupSim();
  const st = startSolarBoss(sim, p, 5, 11, 5);
  assert.ok(st, 'SolarBossState created');
  assert.equal(st.phase, 1);
  assert.equal(st.maxHp, SOLAR_HP);
  assert.equal(SOLAR_HP, 7400);
  assert.equal(SOLAR_PHASE2_RATIO, 0.55);
  assert.equal(SOLAR_TRANSITION_SEC, 5.4);

  const m = realm.mobs.byId(st.mobId);
  assert.ok(m, 'backing hostile mob spawned');
  assert.equal(m.hp, SOLAR_HP);
  assert.equal(m.maxHp, SOLAR_HP);
  assert.equal(m.h, 4.0);

  const solEvents = solEventsOf(fx);
  assert.ok(solEvents.length >= 1, 'initial sol FX emitted');
  assert.equal(solEvents[0][1], m.id);
  assert.equal(solEvents[0][2], 1, 'initial phase is 1');
  assert.equal(solEvents[0][3], 0, 'initial atkState is 0');
  assert.equal(solEvents[0][8], SOLAR_HP);
  assert.equal(solEvents[0][9], SOLAR_HP);

  const dmEvents = fx.filter((e) => e[0] === 'dm' && e[1] === 3);
  assert.equal(dmEvents.length, 0, 'Phase 1 must NOT trigger Solar Crucible Dimension dm=3');
});

test('Phase 1 executes Hammer Sweep + 4 Fissures, Leap-Slam (8-block + 2 expanding rings), and Anvil Barrage (5 boulders + 6 bolts) with ZERO minions', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: SolarBossState | null = startSolarBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const startGroundY = m.y;

  const seenStates = new Set<number>();
  let maxFissuresQueued = 0;
  let fissuresDetonated = 0;
  let maxFissureSpreadDist = 0;
  let peakLeapY = m.y;
  let sawInnerRing = false;
  let sawOuterRingQueued = false;
  let outerRingDetonated = false;
  let maxBouldersQueued = 0;
  let bouldersDetonated = 0;
  let maxAnvilBolts = 0;

  for (let i = 0; i < 240; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevFissures = st.hazards.filter((h) => h.kind === 'fissure').length;
    const prevOuter = st.hazards.filter((h) => h.kind === 'outer_ring').length;
    const prevBoulders = st.hazards.filter((h) => h.kind === 'boulder').length;
    const fxBefore = fx.length;
    realm.proj.clear();

    st = tickSolarBoss(sim, st, 0.05);
    assert.ok(st, 'encounter stays active in Phase 1');
    seenStates.add(st.atkState);

    const curFissures = st.hazards.filter((h) => h.kind === 'fissure');
    if (curFissures.length > maxFissuresQueued) {
      maxFissuresQueued = curFissures.length;
      for (const f of curFissures) {
        const d = Math.hypot(f.x - m.x, f.z - m.z);
        if (d > maxFissureSpreadDist) maxFissureSpreadDist = d;
      }
    }
    if (curFissures.length < prevFissures) fissuresDetonated += prevFissures - curFissures.length;

    if (st.atkState === 2 && m.y > peakLeapY) peakLeapY = m.y;

    const curOuter = st.hazards.filter((h) => h.kind === 'outer_ring');
    if (curOuter.length > 0) {
      sawOuterRingQueued = true;
      assert.equal(curOuter[0].innerRadius, 7.5);
      assert.equal(curOuter[0].radius, 11.0);
    }
    if (curOuter.length < prevOuter) outerRingDetonated = true;

    const curBoulders = st.hazards.filter((h) => h.kind === 'boulder').length;
    if (curBoulders > maxBouldersQueued) maxBouldersQueued = curBoulders;
    if (curBoulders < prevBoulders) bouldersDetonated += prevBoulders - curBoulders;

    const spawnedEmbers = realm.proj.list.filter((q) => q.active && q.key === 'ember').length;
    if (st.atkState === 3 && spawnedEmbers > maxAnvilBolts) {
      maxAnvilBolts = spawnedEmbers;
    }

    for (let j = fxBefore; j < fx.length; j++) {
      const ev = fx[j];
      if (st.atkState === 2 && ev[0] === 'p' && ev[1] === BURST.slamRing && ev[5] === 5) {
        sawInnerRing = true;
      }
    }

    // Strict zero-minion invariant every tick
    const activeMobs = realm.mobs.list.filter((q) => q.active);
    assert.equal(activeMobs.length, 1, 'Solar boss must NEVER spawn minions');
  }

  assert.equal(st!.phase, 1, 'still Phase 1 above 55% HP');
  assert.ok(st!.atkSeq >= 3, `expected >= 3 Phase 1 attacks cycled, got ${st!.atkSeq}`);
  assert.ok(seenStates.has(1), 'executed Molten Hammer Sweep & Fissure Line (atkState 1)');
  assert.ok(seenStates.has(2), 'executed Crucible Chain Leap-Slam (atkState 2)');
  assert.ok(seenStates.has(3), 'executed Forge Anvil Barrage (atkState 3)');
  assert.ok(!seenStates.has(5), 'Phase 1 must NOT use Phase 2 Shattered Corona Judgement (atkState 5)');

  assert.equal(maxFissuresQueued, 4, `expected 4 staggered magma fissures, got ${maxFissuresQueued}`);
  assert.ok(fissuresDetonated >= 4, `expected all 4 fissures to detonate, got ${fissuresDetonated}`);
  assert.ok(maxFissureSpreadDist >= 15.5 && maxFissureSpreadDist <= 16.5, `expected 16-block fissure line, got ${maxFissureSpreadDist.toFixed(2)}`);
  assert.ok(peakLeapY >= startGroundY + 7.5, `expected ~8-block leap height (peak ${(peakLeapY - startGroundY).toFixed(2)})`);
  assert.ok(sawInnerRing, 'Leap-Slam unleashed inner fire-shockwave ring');
  assert.ok(sawOuterRingQueued && outerRingDetonated, 'Leap-Slam unleashed delayed outer expanding fire-shockwave ring (7.5-11 blocks)');
  assert.equal(maxBouldersQueued, 5, `expected 5 telegraphed molten boulders, got ${maxBouldersQueued}`);
  assert.ok(bouldersDetonated >= 5, `expected all 5 boulders to detonate, got ${bouldersDetonated}`);
  assert.equal(maxAnvilBolts, 6, `expected 6-bolt fiery radial spread, got ${maxAnvilBolts}`);
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 3).length, 0, 'no dm=3 while HP > 55%');
});

test('Phase 2 transition triggers dm=3 ONCE, holds 5.4s invulnerable, spawns ZERO minions, accelerates cadence 35%, and executes Shattered Corona Judgement', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: SolarBossState | null = startSolarBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;
  const phase2Floor = Math.floor(SOLAR_HP * SOLAR_PHASE2_RATIO);
  assert.equal(phase2Floor, 4070);

  // Measure Phase 1 post-Attack-0 cooldown for cadence comparison
  let p1CdAfterSweep = 0;
  for (let i = 0; i < 65; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    st = tickSolarBoss(sim, st, 0.05);
    assert.ok(st);
    if (prevAtk === 0 && st.activeAtk === -1) {
      p1CdAfterSweep = st.atkCd;
      break;
    }
  }
  assert.ok(p1CdAfterSweep > 1.3, `expected Phase 1 cooldown > 1.3s, got ${p1CdAfterSweep}`);

  // Drop boss below 55% HP -> trigger Phase 2 Shattered Sun transition
  m.hp = phase2Floor - 400;
  st = tickSolarBoss(sim, st, 0.05);
  assert.ok(st);
  assert.equal(st.phase, 2, 'transitioned to Phase 2');
  assert.equal(st.atkState, 4, 'in Phase 2 transition state (4)');
  assert.ok(st.transitionT > 5.2 && st.transitionT <= 5.4, `5.4s transition hold active (got ${st.transitionT})`);
  assert.equal(m.hp, phase2Floor, 'HP clamped to 55% floor on transition');

  const dmStarts = fx.filter((e) => e[0] === 'dm' && e[1] === 3);
  assert.equal(dmStarts.length, 1, 'Solar Crucible Dimension dm=3 emitted exactly ONCE');
  assert.equal(dmStarts[0][6], 240, 'dm=3 includes 240s domain duration');

  // Tick 5.2s through cutscene while attempting to deal damage — must stay invulnerable!
  for (let i = 0; i < 52; i++) {
    m.hp = 200;
    st = tickSolarBoss(sim, st, 0.1);
    assert.ok(st);
    assert.ok(m.hp >= phase2Floor, 'boss remains invulnerable during 5.4s transition');
  }
  assert.ok(st!.transitionT > 0 && st!.transitionT < 0.3, 'still finishing 5.4s hold at 5.2s');

  // Complete remaining transition time
  for (let i = 0; i < 4; i++) {
    st = tickSolarBoss(sim, st, 0.1);
    assert.ok(st);
  }
  assert.equal(st!.transitionT, 0, '5.4s transition hold completed');
  assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions spawned on Phase 2 entry');

  // Cycle Phase 2 combat: verify 35% faster cadence + Attack 3 Shattered Corona Judgement
  fx.length = 0;
  let p2CdAfterSweep = 0;
  let sawCorona = false;
  let coronaCairnstarWaves = 0;
  let maxPillarsQueued = 0;
  let pillarsDetonated = 0;

  for (let i = 0; i < 280; i++) {
    p.stats.hp = p.stats.maxHp;
    const prevAtk = st!.activeAtk;
    const prevPillars = st!.hazards.filter((h) => h.kind === 'magma_pillar').length;
    realm.proj.clear();

    st = tickSolarBoss(sim, st, 0.05);
    assert.ok(st);

    if (prevAtk === 0 && st.activeAtk === -1 && p2CdAfterSweep === 0) {
      p2CdAfterSweep = st.atkCd;
    }
    if (st.atkState === 5) {
      sawCorona = true;
      const spawned = realm.proj.list.filter((q) => q.active && q.key === 'cairnstar').length;
      if (spawned === 10) coronaCairnstarWaves++;
    }

    const curPillars = st.hazards.filter((h) => h.kind === 'magma_pillar').length;
    if (curPillars > maxPillarsQueued) maxPillarsQueued = curPillars;
    if (curPillars < prevPillars) pillarsDetonated += prevPillars - curPillars;

    assert.equal(realm.mobs.list.filter((q) => q.active).length, 1, 'ZERO minions throughout Phase 2');
    if (sawCorona && coronaCairnstarWaves >= 3 && pillarsDetonated >= 4 && p2CdAfterSweep > 0) break;
  }

  assert.ok(p2CdAfterSweep > 0, 'observed Phase 2 post-Sweep cooldown');
  assert.ok(
    Math.abs(p2CdAfterSweep / p1CdAfterSweep - 0.65) < 0.02,
    `expected Phase 2 cadence 35% faster (cd ratio ~0.65, got ${(p2CdAfterSweep / p1CdAfterSweep).toFixed(3)})`,
  );
  assert.ok(sawCorona, 'Phase 2 executed Shattered Corona Judgement (atkState 5)');
  assert.ok(coronaCairnstarWaves >= 3, `expected 3 waves of 10 cairnstar projectiles, got ${coronaCairnstarWaves}`);
  assert.equal(maxPillarsQueued, 4, `expected 4 telegraphed magma pillar strikes, got ${maxPillarsQueued}`);
  assert.ok(pillarsDetonated >= 4, `expected all 4 magma pillars to detonate, got ${pillarsDetonated}`);
  assert.equal(fx.filter((e) => e[0] === 'dm' && e[1] === 3).length, 0, 'dm=3 NEVER re-triggers during Phase 2');
});

test('Defeating Sūrya-Kund dissolves Solar Crucible domain, hides sol view, and drops victory rewards', () => {
  let echoDrops = 0;
  const gearSeen = new Set<string>();
  const scrollsSeen = new Set<string>();

  for (let run = 0; run < 14; run++) {
    const { sim, p, realm, fx } = setupSim(2000 + run * 6133);
    let st: SolarBossState | null = startSolarBoss(sim, p, 5, 11, 5);
    assert.ok(st);
    const m = realm.mobs.byId(st.mobId)!;

    // Enter Phase 2 and finish the 5.4s transition
    m.hp = Math.floor(SOLAR_HP * SOLAR_PHASE2_RATIO);
    st = tickSolarBoss(sim, st, 0.05);
    for (let i = 0; i < 56; i++) st = tickSolarBoss(sim, st, 0.1);
    assert.ok(st && st.phase === 2 && st.transitionT === 0);

    // Defeat the boss
    fx.length = 0;
    m.hp = 0;
    const after = tickSolarBoss(sim, st, 0.05);
    assert.equal(after, null, 'encounter cleared on defeat');

    assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved Solar Crucible Domain with dm=0');
    assert.ok(solEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid 3D Solar Boss view with sol mobId=0');
    assert.ok(fx.some((e) => e[0] === 's' && e[1] === 'levelup'), 'played victory levelup sound');

    const activeDrops = realm.drops.list.filter((d) => d.active);
    assert.ok(
      activeDrops.some((d) => d.it.k === 'crucible_maul'),
      'dropped guaranteed crucible_maul signature weapon',
    );
    const gearDrop = activeDrops.find((d) => d.it.k === 'crucible_1' || d.it.k === 'solstice_lance');
    if (ITEMS.has('crucible_1') || ITEMS.has('solstice_lance')) {
      assert.ok(gearDrop, 'dropped guaranteed crucible_1 or solstice_lance');
      gearSeen.add(gearDrop.it.k);
    }

    const essDrop = activeDrops.find((d) => d.it.k === 'seam_essence');
    assert.ok(essDrop, 'dropped seam_essence');
    assert.ok(essDrop.it.n >= 5 && essDrop.it.n <= 8, `seam_essence count 5-8 (got ${essDrop.it.n})`);

    const scrollDrop = activeDrops.find(
      (d) => d.it.k === 'scroll_solar_aegis' || d.it.k === 'scroll_iron_meteor',
    );
    assert.ok(scrollDrop, 'dropped guaranteed scroll_solar_aegis or scroll_iron_meteor');
    scrollsSeen.add(scrollDrop.it.k);

    if (activeDrops.some((d) => d.it.k === 'cleft_moon_echo' || d.it.k === 'wisp_lantern_echo')) {
      echoDrops++;
    }
  }

  assert.ok(echoDrops > 0 && echoDrops < 14, `expected ~40% echo bonus drop rate across 14 runs (got ${echoDrops}/14)`);
  assert.ok(gearSeen.size >= 1, 'signature crucible/solstice rewards verified');
  assert.ok(scrollsSeen.size >= 1, 'scroll rewards verified');
});

test('Timeout cleanly withdraws Sūrya-Kund, dissolves domain, and hides sol view without victory loot', () => {
  const { sim, p, realm, fx } = setupSim();
  let st: SolarBossState | null = startSolarBoss(sim, p, 5, 11, 5);
  assert.ok(st);
  const m = realm.mobs.byId(st.mobId)!;

  m.hp = Math.floor(SOLAR_HP * SOLAR_PHASE2_RATIO);
  st = tickSolarBoss(sim, st, 0.05);
  assert.ok(st && st.phase === 2);

  fx.length = 0;
  st.timeout = 0.05;
  const after = tickSolarBoss(sim, st, 0.1);
  assert.equal(after, null, 'boss withdrew on timeout');
  assert.ok(fx.some((e) => e[0] === 'dm' && e[1] === 0), 'dissolved domain on withdrawal');
  assert.ok(solEventsOf(fx).some((e) => e[1] === 0 && e[2] === 0), 'hid sol view on withdrawal');
  assert.equal(realm.drops.list.filter((d) => d.active).length, 0, 'no victory loot dropped on timeout');
});

test('SolarView activates on sync, animates atkState 0..5 & Phase-2 solar overdrive, and disposes cleanly', () => {
  const scene = new THREE.Scene();
  const view = new SolarView(scene);

  assert.equal(view.active, false);
  assert.equal(view.mobId, -1);
  assert.equal(view.group.visible, false);
  assert.equal(scene.children.includes(view.group), true);

  view.sync(true, 99, 1, 0, 10, 64, -12, 0.4, SOLAR_HP, SOLAR_HP);
  assert.equal(view.active, true);
  assert.equal(view.mobId, 99);
  assert.equal(view.group.visible, true);

  let time = 0;
  view.update(0.05, (time += 0.05), { x: 12, y: 64, z: -10, yaw: 0.6 });
  assert.ok(view.group.position.x > 10, 'update interpolates toward follow target');

  const rig = view.group.children[0] as THREE.Group;
  const stateY: Record<number, number> = {};
  for (let atk = 0; atk <= 5; atk++) {
    const phase = atk >= 4 ? 2 : 1;
    const hp = phase === 2 ? 3200 : 6200;
    view.sync(true, 99, phase, atk, 12, 64, -10, 0.6, hp, SOLAR_HP);
    for (let step = 0; step < 10; step++) {
      time += 0.05;
      view.update(0.05, time, { x: 12 + step * 0.15, y: 64, z: -10 - step * 0.15, yaw: 0.6 + atk * 0.1 });
    }
    stateY[atk] = rig.position.y;
    assert.ok(Number.isFinite(rig.position.y), `atkState ${atk} rig.position.y finite`);
    assert.ok(Number.isFinite(rig.rotation.y), `atkState ${atk} rig.rotation.y finite`);
  }

  assert.ok(
    stateY[4] > stateY[0] + 0.6,
    `Phase-2 levitation (atkState 4, y=${stateY[4].toFixed(2)}) rises clearly above idle (y=${stateY[0].toFixed(2)})`,
  );

  // Verify Phase-2 blazing solar overdrive HDR intensity (rich emissive clamped <= 2.25 so bloom stays crisp)
  let foundSolarOverdrive = false;
  let maxEmissive = 0;
  view.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.toneMapped === false) {
      const c = obj.material.color;
      maxEmissive = Math.max(maxEmissive, c.r, c.g, c.b);
      if (c.r > 1.5 && c.g > 0.75 && c.r > c.b * 1.6) {
        foundSolarOverdrive = true;
      }
    }
  });
  assert.equal(foundSolarOverdrive, true, 'Phase 2 drives HDR molten-gold materials into blazing solar overdrive');
  assert.ok(maxEmissive <= 2.3, `Phase 2 solar HDR emissives must stay clamped <= 2.3 (got ${maxEmissive.toFixed(2)})`);

  view.sync(false, -1, 1, 0, 0, 0, 0, 0, 0, 1);
  assert.equal(view.active, false);
  assert.equal(view.group.visible, false);

  view.dispose();
  assert.equal(scene.children.includes(view.group), false);
});

test('DomainShift domainId=3 (Solar Crucible — Shattered Sun) runs 5.4s cutscene, camera, atmosphere, and dissolves cleanly', () => {
  const scene = new THREE.Scene();
  const domain = new DomainShift(scene);
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 1400);
  const { audio, played } = mockAudio();
  const camPos = { x: 8, y: 64, z: -16 };

  const ok = domain.trigger({ x: 8, y: 64, z: -40 }, 0, 'solar_preview', audio, undefined, 3);
  assert.equal(ok, true);
  assert.equal(domain.domainId, 3);
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.root.visible, true);
  assert.deepEqual(played, ['moon_charge']);

  // Advance to pre-impact hoist (t = 1.9s)
  let t = 0;
  for (let i = 0; i < 19; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'cutscene');
  assert.equal(domain.splitAmt, 0, 'sun intact before ~2.25s hammer smash');
  assert.ok(domain.letterbox > 0.1, 'letterbox active during cutscene');
  assert.equal(domain.applyCamera(cam, camPos, 0, 0, 75), true);
  assert.ok(cam.rotation.x > 0.35, `camera tilts skyward toward sun (got ${cam.rotation.x.toFixed(3)})`);

  // Cross impact at ~2.25s (t = 2.4s): hammer smashes sun, flash spikes, impact audio fires once
  for (let i = 0; i < 5; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(played.filter((s) => s === 'moon_cleave').length, 1, 'solar shatter impact audio fires once');
  assert.ok(domain.flash > 0, 'golden-amber flash spikes on impact');
  assert.ok(domain.swordProgress > 0.7, 'warhammer smash progresses past 0.7');
  assert.ok(domain.splitAmt > 0, 'sun cracks into drifting solar fragments');

  // Complete 5.4s cutscene -> persistent Phase 2 Solar Crucible active state
  for (let i = 0; i < 32; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'active');
  assert.equal(domain.intensity, 1);
  assert.equal(domain.splitAmt, 1);
  assert.equal(domain.letterbox, 0);
  assert.equal(domain.applyCamera(cam, camPos, 0, 0, 75), false);

  const atm = domain.getAtmosphere();
  assert.deepEqual(atm.zenith, [0.08, 0.018, 0.012]);
  assert.deepEqual(atm.horizon, [0.34, 0.12, 0.03]);
  assert.ok(Math.abs(atm.bloomBoost - 0.40) < 1e-6, `controlled bloom boost 0.40 (got ${atm.bloomBoost})`);

  // Dissolve cleanly back to idle
  domain.endDomain(audio);
  assert.equal(domain.phase, 'dissolving');
  for (let i = 0; i < 16; i++) {
    t += 0.1;
    domain.update(0.1, t, camPos, null, audio);
  }
  assert.equal(domain.phase, 'idle');
  assert.equal(domain.intensity, 0);
  assert.equal(domain.root.visible, false);

  domain.dispose();
  assert.equal(scene.children.includes(domain.root), false);
});
