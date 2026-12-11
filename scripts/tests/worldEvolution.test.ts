// Unit tests for Era II World Metamorphosis (The Turning 3D Seam-Vein Eruption)
// and Sand-Country Allied Nomadic Warbands.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { STEP } from '../../src/sim/clock';
import type { ChunkSource } from '../../src/sim/chunksource';
import { BURST, type Fx, type Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import {
  chunkHasPostTurningSeam,
  deepglassBlockId,
  eruptTurningSeamVeins,
  getWarband,
  isWarbandMob,
  maybeSpawnPostTurningSeam,
  maybeTriggerTurningEruption,
  summonWarband,
  tickWarband,
  TURNING_FISSURES,
  TURNING_FLAG,
  WARBAND_DURATION,
  WARBAND_SIZE,
} from '../../src/sim/worldEvolution';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function makeStore(blocks: Map<string, number>, ents: Map<string, BlockEnt> = new Map(), floorY = 20): RealmStore {
  return {
    onChange: null,
    getBlock(x, y, z) {
      const v = blocks.get(`${x},${y},${z}`);
      if (v !== undefined) return v;
      if (y <= 1) return B.bedrock;
      if (y <= floorY) return y === floorY ? B.grass : B.stone;
      return 0;
    },
    ready: () => true,
    topY(x, z) {
      for (let y = floorY + 12; y >= 0; y--) {
        const id = this.getBlock(x, y, z);
        if (id !== 0) return y;
      }
      return floorY;
    },
    biomeAt: () => 0,
    setBlock(x, y, z, id) {
      blocks.set(`${x},${y},${z}`, id);
      return true;
    },
    getEnt: (x, y, z) => ents.get(`${x},${y},${z}`) ?? null,
    setEnt: () => null,
    removeEnt() {},
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
}

function makeWorld(seed = 42): WorldRecord {
  return {
    format: 2,
    id: 'w_evo',
    name: 'EvolutionTest',
    seed,
    seedText: String(seed),
    created: 0,
    played: 0,
    owner: 'local',
    palettes: [],
    names: {},
    state: {
      clock: 0.25,
      tick: 1200,
      rnd: 54321,
      flags: [],
      quest: 0,
      events: { a: null, k: 0, g: 0, l: -10 },
      homes: [],
      worldSpawn: [0, 0],
      gates: [],
      summons: [],
      owed: {},
    },
  };
}

function setupTestSim(seed = 42, floorY = 20) {
  const blocksByDim = [new Map<string, number>(), new Map<string, number>(), new Map<string, number>()];
  const entsByDim = [new Map<string, BlockEnt>(), new Map<string, BlockEnt>(), new Map<string, BlockEnt>()];
  const stores = [
    makeStore(blocksByDim[0], entsByDim[0], floorY),
    makeStore(blocksByDim[1], entsByDim[1], floorY),
    makeStore(blocksByDim[2], entsByDim[2], floorY),
  ];
  const fx: Fx[] = [];
  const sink: Sink = {
    emit(_to, ev) {
      fx.push(ev);
    },
    send() {},
    broadcast() {},
  };
  const sim = new Sim(
    makeWorld(seed),
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: (dim) => stores[dim],
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'Nomad', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  p.body.teleport(0.5, floorY + 1, 0.5);
  sendTp(sim, p, false);
  p.grounded = true;
  return { sim, p, fx, blocks: blocksByDim[0], ents: entsByDim[0], floorY };
}

test('eruptTurningSeamVeins cracks 4 radiating fissures inlaid with lumenite, deepglass, and prism spires', () => {
  const { sim, fx, blocks, floorY } = setupTestSim(77, 20);
  const deepglassId = deepglassBlockId();

  const report = eruptTurningSeamVeins(sim, 0, floorY + 1, 0);

  assert.equal(report.fissures, TURNING_FISSURES);
  assert.ok(report.blocksChanged > 80, `expected substantial 3D terrain mutation, got ${report.blocksChanged}`);
  assert.ok(report.lumenitePlaced >= 8, `expected mineable lumenite_ore inlays, got ${report.lumenitePlaced}`);
  assert.ok(report.deepglassPlaced >= 8, `expected deepglass inlays, got ${report.deepglassPlaced}`);
  assert.ok(report.spiresRaised >= 4, `expected prism_crystal spires along ridges, got ${report.spiresRaised}`);

  let hasDeepstoneOrAsh = false;
  let hasLumenite = false;
  let hasDeepglass = false;
  let hasSurfacePrismSpire = false;
  let maxDist = 0;

  for (const [key, id] of blocks) {
    const [x, y, z] = key.split(',').map(Number);
    const dist = Math.hypot(x, z);
    if (dist > maxDist) maxDist = dist;
    if (id === B.deepstone || id === B.ash_glass) hasDeepstoneOrAsh = true;
    if (id === B.lumenite_ore) hasLumenite = true;
    if (id === deepglassId) hasDeepglass = true;
    if (id === B.prism_crystal && y > floorY) hasSurfacePrismSpire = true;
  }

  assert.equal(hasDeepstoneOrAsh, true, 'should line trenches with deepstone/ash_glass');
  assert.equal(hasLumenite, true, 'should inlay lumenite_ore');
  assert.equal(hasDeepglass, true, 'should inlay deepglass/nightglass');
  assert.equal(hasSurfacePrismSpire, true, 'should raise prism_crystal spires above ground');
  assert.ok(maxDist >= 14 && maxDist <= 26, `fissures should radiate 14-22 blocks (maxDist=${maxDist.toFixed(1)})`);

  // Verify dramatic FX feedback: slamRing, bossPhase, and toast
  const hasSlamRing = fx.some((e) => e[0] === 'p' && e[1] === BURST.slamRing);
  const hasBossPhase = fx.some((e) => e[0] === 'p' && e[1] === BURST.bossPhase);
  const hasToast = fx.some((e) => e[0] === 't' && String(e[1]).includes('Turning'));
  assert.equal(hasSlamRing, true, 'should emit BURST.slamRing');
  assert.equal(hasBossPhase, true, 'should emit BURST.bossPhase');
  assert.equal(hasToast, true, 'should emit Turning toast');
});

test('eruptTurningSeamVeins skips chests, altars, beds, bedrock, and block entities', () => {
  // First run cleanly to discover exact cells the deterministic eruption mutates
  const probe = setupTestSim(101, 20);
  eruptTurningSeamVeins(probe.sim, 0, 21, 0);
  const surfaceTargets: [number, number, number][] = [];
  for (const [k, id] of probe.blocks) {
    if (id === 0) continue;
    const [x, y, z] = k.split(',').map(Number);
    if (y === 20 && Math.hypot(x, z) >= 4 && Math.hypot(x, z) <= 14) {
      surfaceTargets.push([x, y, z]);
      if (surfaceTargets.length >= 5) break;
    }
  }
  assert.ok(surfaceTargets.length >= 5, 'probe should find at least 5 surface cells touched by eruption');

  const { sim, blocks, ents } = setupTestSim(101, 20);
  const [c0, c1, c2, c3, c4] = surfaceTargets;
  blocks.set(`${c0[0]},${c0[1]},${c0[2]}`, B.chest);
  blocks.set(`${c1[0]},${c1[1]},${c1[2]}`, B.altar3);
  blocks.set(`${c2[0]},${c2[1]},${c2[2]}`, B.bedroll);
  blocks.set(`${c3[0]},${c3[1]},${c3[2]}`, B.bedrock);
  blocks.set(`${c4[0]},${c4[1]},${c4[2]}`, B.stone);
  ents.set(`${c4[0]},${c4[1]},${c4[2]}`, { kind: 'chest', x: c4[0], y: c4[1], z: c4[2], data: {} });

  const report = eruptTurningSeamVeins(sim, 0, 21, 0);
  assert.ok(report.skippedProtected >= 5, `expected protected cells to be skipped, got ${report.skippedProtected}`);

  assert.equal(blocks.get(`${c0[0]},${c0[1]},${c0[2]}`), B.chest, 'chest must never be overwritten');
  assert.equal(blocks.get(`${c1[0]},${c1[1]},${c1[2]}`), B.altar3, 'altar must never be overwritten');
  assert.equal(blocks.get(`${c2[0]},${c2[1]},${c2[2]}`), B.bedroll, 'bedroll must never be overwritten');
  assert.equal(blocks.get(`${c3[0]},${c3[1]},${c3[2]}`), B.bedrock, 'bedrock must never be overwritten');
  assert.equal(blocks.get(`${c4[0]},${c4[1]},${c4[2]}`), B.stone, 'block entity cell must never be overwritten');
});

test('maybeTriggerTurningEruption runs once and maybeSpawnPostTurningSeam stamps post-boss:3 chunks deterministically', () => {
  const { sim } = setupTestSim(55, 20);

  // First-time Turning guard
  const first = maybeTriggerTurningEruption(sim, 0, 21, 0);
  assert.ok(first && first.blocksChanged > 0, 'first Turning trigger must erupt seams');
  assert.equal(sim.flags.has(TURNING_FLAG), true, 'must set TURNING_FLAG');
  const second = maybeTriggerTurningEruption(sim, 0, 21, 0);
  assert.equal(second, null, 'second Turning trigger must be a no-op');

  // Locate a deterministic qualifying chunk for seed 55
  let qx = 0;
  let qz = 0;
  let found = false;
  for (let cx = 2; cx < 30 && !found; cx++) {
    for (let cz = 2; cz < 30 && !found; cz++) {
      if (chunkHasPostTurningSeam(sim.seed, cx, cz)) {
        qx = cx;
        qz = cz;
        found = true;
      }
    }
  }
  assert.equal(found, true, 'should find a qualifying post-Turning chunk');

  // Before boss:3 flag: must not stamp
  assert.equal(maybeSpawnPostTurningSeam(sim, qx, qz), null, 'must not stamp before boss:3');

  // After boss:3 flag: stamps once and is idempotent
  sim.addFlag('boss:3');
  const stamped = maybeSpawnPostTurningSeam(sim, qx, qz);
  assert.ok(stamped && stamped.blocksChanged > 0, 'must stamp qualifying chunk after boss:3');
  assert.ok(stamped.lumenitePlaced > 0 || stamped.spiresRaised > 0, 'chunk seam should place ore or prism spires');
  assert.equal(maybeSpawnPostTurningSeam(sim, qx, qz), null, 'same chunk must not double-stamp');
});

test('summonWarband spawns 2 ashen_raider + 1 ashen_hexer, caps at 1 warband per player, and never hurts players', () => {
  const { sim, p, floorY } = setupTestSim(33, 20);

  // Add a second bystander player right next to the summoner
  const p2 = sim.join('p2', 'Ally', null, false);
  p2.loading = false;
  p2.clientReady = true;
  p2.arriving = -1;
  p2.body.teleport(1.2, floorY + 1, 1.2);
  sendTp(sim, p2, false);

  const wb = summonWarband(sim, p);
  assert.ok(wb, 'summonWarband should return WarbandState');
  assert.equal(wb.ownerSlot, p.slot);
  assert.equal(wb.life, WARBAND_DURATION);
  assert.equal(wb.members.length, WARBAND_SIZE);

  const raiders = wb.members.filter((m) => m.kind === 'ashen_raider');
  const hexers = wb.members.filter((m) => m.kind === 'ashen_hexer');
  assert.equal(raiders.length, 2, 'must summon 2 ashen_raider vanguard');
  assert.equal(hexers.length, 1, 'must summon 1 ashen_hexer battle-mage');

  const firstIds = wb.members.map((m) => m.mobId);
  for (const id of firstIds) {
    assert.equal(isWarbandMob(sim, id, 0), true);
    const mob = sim.realms[0].mobs.byId(id);
    assert.ok(mob && mob.active, 'each warband ally should be an active mob in the realm');
  }

  // Tick full realm + warband for 3 seconds: neither player should take any damage!
  const hp1 = p.stats.hp;
  const hp2 = p2.stats.hp;
  for (let i = 0; i < 180; i++) {
    sim.realms[0].tick(STEP);
    tickWarband(sim, STEP);
  }
  assert.equal(p.stats.hp, hp1, 'warband must never hurt summoning player');
  assert.equal(p2.stats.hp, hp2, 'warband must never hurt other players');

  // Re-summoning replaces the prior warband cleanly (cap = 1 active warband / 3 allies per player)
  const wb2 = summonWarband(sim, p);
  assert.ok(wb2);
  assert.equal(wb2.members.length, WARBAND_SIZE);
  assert.equal(wb2.life, WARBAND_DURATION);
  for (const oldId of firstIds) {
    assert.equal(sim.realms[0].mobs.byId(oldId), null, 'prior warband mob must be cleanly despawned on re-summon');
  }
  const activeCount = sim.realms[0].mobs.count((m) => isWarbandMob(sim, m.id, 0));
  assert.equal(activeCount, WARBAND_SIZE, 'active warband allies for player must stay capped at 3');
});

test('tickWarband seeks and strikes nearby hostile mobs and bosses with melee + player-safe hex bolts', () => {
  const { sim, p, fx, floorY } = setupTestSim(88, 20);
  const realm = sim.realms[0];

  const wb = summonWarband(sim, p);
  assert.ok(wb);

  // Spawn a sturdy boss (`b_colossus`) 10 blocks away within the 18-block detection range
  const boss = realm.mobs.spawn('b_colossus', 10.5, floorY + 1, 0.5)!;
  const startHp = boss.hp;

  // Step both realm (projectiles + mobs) and warband for 4 seconds
  let firedHex = false;
  for (let i = 0; i < 240; i++) {
    tickWarband(sim, STEP);
    if (realm.proj.list.some((pr) => pr.active && pr.key === 'hex' && pr.player)) {
      firedHex = true;
    }
    realm.proj.tick(STEP);
    // Keep player topped up so boss contact doesn't kill owner in test
    p.stats.hp = p.stats.maxHp;
  }

  assert.ok(boss.hp < startHp, `warband should deal real damage to boss (hp ${boss.hp} vs start ${startHp})`);
  assert.ok((boss.hitBy.get(p.id) ?? 0) > 0, 'warband damage should credit the summoning player');
  assert.equal(firedHex, true, 'ashen_hexer should fire player-aligned hex bolts');

  // Verify sparks/puff FX were emitted during strikes
  const puffCount = fx.filter((e) => e[0] === 'p' && e[1] === BURST.puff).length;
  assert.ok(puffCount >= 4, `expected combat spark bursts, got ${puffCount}`);

  // Verify warband allies did not damage each other
  for (const mem of wb.members) {
    const ally = realm.mobs.byId(mem.mobId);
    assert.ok(ally && ally.active, 'warband allies should remain alive and unharmed by friendly hex bolts');
    assert.equal(ally.hp, ally.maxHp, 'friendly hex bolts must not hurt fellow warband allies');
  }
});

test('tickWarband follows owner across distance and cleanly despawns on dim change and timer expiry', () => {
  const { sim, p, floorY } = setupTestSim(99, 20);
  const wb = summonWarband(sim, p, 10);
  assert.ok(wb);

  // Move owner 35 blocks away (simulating rushing deeper into a dungeon/arena)
  p.body.teleport(35.5, floorY + 1, 0.5);
  tickWarband(sim, STEP);
  for (const mem of wb.members) {
    const ally = sim.realms[0].mobs.byId(mem.mobId);
    assert.ok(ally, 'ally should remain active after leash catch-up');
    const d = Math.hypot(ally.x - p.body.x, ally.z - p.body.z);
    assert.ok(d < 6, `ally should teleport-follow close to owner, got dist=${d.toFixed(1)}`);
  }

  // Expiry despawn: advance past remaining 10s duration
  for (let i = 0; i < 20; i++) tickWarband(sim, 0.6);
  assert.equal(getWarband(sim, p.id), null, 'warband should clear on timer expiry');
  for (const mem of wb.members) {
    assert.equal(sim.realms[0].mobs.byId(mem.mobId), null, 'expired warband mobs must be removed');
  }

  // Dim change despawn: re-summon in dim 0, then move owner to dim 1
  const wbDim = summonWarband(sim, p);
  assert.ok(wbDim);
  const dimIds = wbDim.members.map((m) => m.mobId);
  p.dim = 1;
  tickWarband(sim, STEP);
  assert.equal(getWarband(sim, p.id), null, 'warband should clear on dim change');
  for (const id of dimIds) {
    assert.equal(sim.realms[0].mobs.byId(id), null, 'all warband mobs must despawn cleanly on dim change');
  }
});
