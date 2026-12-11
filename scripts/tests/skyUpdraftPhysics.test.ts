// Wind-Updraft Thermal Gliding Physics for Floating Sky-Island Shrines (Overworld dim 0, gen >= 3):
// - Winged thermal lift (+9.5..11.5 blocks/s), smooth wingFuel & Arm stamina replenishment, fall-distance cancellation
// - Unwinged buoyant air-lift (~+6.5 blocks/s) and softened landing fall distance
// - Strict negative scoping: outside updraft radius, dim !== 0 (Hollow/Rift), and gen < 3 obey normal gravity unchanged
// - Authoritative server movement (handleMove) anti-cheat allowance, wingFuel/fallPeak sync, and tickUpdraft Arm refill
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { wingOf } from '../../src/data/mobility';
import { MV_GLIDE, MV_GROUND, type S2C } from '../../src/net/protocol';
import { encodeMove } from '../../src/net/snapshot';
import { GRAVITY, type InputState, PlayerBody } from '../../src/sim/body';
import { STEP } from '../../src/sim/clock';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { handleMove, tickUpdraft } from '../../src/sim/movement';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps, type VoxelRead } from '../../src/sim/voxels';
import { isInsideWindUpdraft, nearestSkyIsland } from '../../src/world/gen/skyIslands';

function makeInput(held: Set<string> = new Set(), hits: Set<string> = new Set()): InputState {
  return {
    down: (c) => held.has(c),
    hit: (c) => {
      if (hits.has(c)) {
        hits.delete(c);
        return true;
      }
      return false;
    },
  };
}

/** Open-sky VoxelRead with optional solid floor at `floorY` and world metadata (`seed`, `dim`, `gen`). */
function skyWorld(seed: number, dim: number, gen: number, floorY = 100): VoxelRead {
  return {
    seed,
    dim,
    gen,
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    getBlock: (_x, y) => (y <= floorY ? B.stone : 0),
  };
}

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function setupSim(seed: number, gen: number, floorY: number) {
  const sent: S2C[] = [];
  const store: RealmStore = {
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
  const sink: Sink = {
    emit(_to, _e: Fx) {},
    send(_slot, m) { sent.push(m); },
    broadcast() {},
  };
  const record: WorldRecord = {
    format: 4,
    id: 'updraft-test',
    name: 'UpdraftTest',
    seed,
    seedText: String(seed),
    gen,
    created: 0,
    played: 0,
    owner: 'local',
    palettes: [],
    names: {},
    state: {
      clock: 0.2,
      tick: 1000,
      rnd: 4242,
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
  const sim = new Sim(
    record,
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
  const p = sim.join('p1', 'SkyGlider', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  return { sim, p, sent };
}

test('winged gliding inside an Overworld Wind-Shrine updraft lifts vy to ~9.5..11.5, gains altitude, refills wingFuel, and clears fall distance', () => {
  const seed = 42;
  const shrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN);
  assert.ok(shrine && shrine.updrafts.length >= 1, 'located Overworld wind_shrine with updraft');
  const u = shrine.updrafts[0];
  assert.ok(isInsideWindUpdraft(seed, u.x, u.y + 2, u.z, GEN), 'test point lies inside wind_shrine updraft');

  const w = skyWorld(seed, 0, GEN, shrine.y);
  const b = new PlayerBody();
  b.wing = wingOf('leaf_glider'); // Tier 1 maxVy = 5.2, time = 1.2 — thermal should lift well past 5.2 up to ~10.5!
  b.teleport(u.x, u.y + 2.5, u.z);
  b.onGround = false;
  b.vy = -6.0;
  b.wingFuel = 0.05; // nearly empty wing stamina
  b.fallPeak = u.y + 24; // large accumulated fall height (21.5 blocks)

  const inp = makeInput(new Set(['Space']));
  const startY = b.y;
  let peakVy = -Infinity;
  const vySamples: number[] = [];

  for (let i = 0; i < 60; i++) {
    b.tick(STEP, inp, w, i * STEP);
    vySamples.push(b.vy);
    if (b.vy > peakVy) peakVy = b.vy;
  }

  assert.equal(b.inUpdraft, true, 'body remains flagged inUpdraft inside column');
  assert.ok(b.gliding >= 1, 'wings spread into active thermal gliding');
  assert.ok(vySamples[0] > -6.0 && vySamples[0] < 0, `vy lifts smoothly rather than teleporting on tick 1 (got ${vySamples[0].toFixed(2)})`);
  assert.ok(peakVy >= 9.5 && peakVy <= 11.6, `winged thermal peak vy should reach ~9.5..11.5 (got ${peakVy.toFixed(2)})`);
  assert.ok(b.y > startY + 4.5, `player gains substantial altitude across 1s in updraft (from ${startY.toFixed(2)} to ${b.y.toFixed(2)})`);
  assert.ok(b.wingFuel >= b.wing!.time - 1e-6, `wingFuel smoothly refills to full (got ${b.wingFuel.toFixed(3)} / ${b.wing!.time})`);
  assert.equal(b.fallPeak, b.y, 'accumulated fall distance is completely cleared inside winged updraft');
});

test('standing inside Wind-Shrine updraft with wings passively spreads wings and climbs even without holding Space', () => {
  const seed = 42;
  const shrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN)!;
  const u = shrine.updrafts[0];
  // Solid floor at u.y - 1 so standing at y = u.y rests on ground initially
  const w = skyWorld(seed, 0, GEN, u.y - 1);
  const b = new PlayerBody();
  b.wing = wingOf('stormplume_wings');
  b.teleport(u.x, u.y, u.z);
  b.onGround = true;
  b.wingFuel = 0.5;

  const inp = makeInput(); // no keys held
  const startY = b.y;
  for (let i = 0; i < 50; i++) b.tick(STEP, inp, w, i * STEP);

  assert.equal(b.inUpdraft, true);
  assert.equal(b.onGround, false, 'thermal updraft lifts standing winged player cleanly off the ground');
  assert.ok(b.vy >= 9.5 && b.vy <= 11.6, `passive winged thermal vy reaches ~9.5..11.5 (got ${b.vy.toFixed(2)})`);
  assert.ok(b.y > startY + 4.0, `player climbs smoothly from standing start (gained ${(b.y - startY).toFixed(2)} blocks)`);
  assert.ok(b.wingFuel >= b.wing!.time - 1e-6, 'passive winged updraft refills wingFuel to full');
});

test('without wings, Wind-Shrine updraft gives gentle buoyant lift up to ~6.5 blocks/s and softens fall distance', () => {
  const seed = 42;
  const shrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN)!;
  const u = shrine.updrafts[0];
  const w = skyWorld(seed, 0, GEN, u.y - 1);

  // 1. Standing / jumping into wind ring without wings
  const b = new PlayerBody();
  b.wing = null;
  b.teleport(u.x, u.y + 0.5, u.z);
  b.onGround = false;
  const inp = makeInput();
  const startY = b.y;
  let peakVy = -Infinity;
  for (let i = 0; i < 50; i++) {
    b.tick(STEP, inp, w, i * STEP);
    if (b.vy > peakVy) peakVy = b.vy;
  }
  assert.equal(b.inUpdraft, true);
  assert.ok(peakVy >= 5.8 && peakVy <= 6.6, `unwinged thermal peak vy should cap near ~6.5 (got ${peakVy.toFixed(2)})`);
  assert.ok(b.y > startY + 3.0, `unwinged player rises buoyantly inside updraft (gained ${(b.y - startY).toFixed(2)} blocks)`);
  assert.equal(b.fallPeak, b.y, 'buoyant unwinged lift clears fallPeak once rising');

  // 2. Dropping rapidly near the floor without wings: fall distance is softened compared to outside the updraft
  const inDrop = new PlayerBody();
  inDrop.teleport(u.x, u.y + 2.0, u.z);
  inDrop.onGround = false;
  inDrop.vy = -16;
  inDrop.fallPeak = u.y + 18; // 16-block drop

  const outDrop = new PlayerBody();
  outDrop.teleport(u.x + u.radius + 10, u.y + 2.0, u.z);
  outDrop.onGround = false;
  outDrop.vy = -16;
  outDrop.fallPeak = u.y + 18;

  for (let i = 0; i < 20; i++) {
    if (!inDrop.onGround) inDrop.tick(STEP, inp, w, i * STEP);
    if (!outDrop.onGround) outDrop.tick(STEP, inp, w, i * STEP);
  }
  assert.equal(outDrop.onGround, true, 'control drop outside updraft hits the floor hard');
  assert.ok(outDrop.landed >= 15, `outside drop records full ~18 block fall (got ${outDrop.landed.toFixed(2)})`);
  const inDropFall = inDrop.onGround ? inDrop.landed : Math.max(0, inDrop.fallPeak - inDrop.y);
  assert.ok(
    inDropFall < outDrop.landed * 0.55,
    `updraft softens unwinged fall distance dramatically (inside=${inDropFall.toFixed(2)} vs outside=${outDrop.landed.toFixed(2)})`,
  );
});

test('outside updraft radius, in dim !== 0 (Hollow/Rift), or in gen < 3, normal gravity applies unchanged', () => {
  const seed = 42;
  const shrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN)!;
  const u = shrine.updrafts[0];
  const inp = makeInput();

  const negativeCases: Array<{ label: string; world: VoxelRead; x: number; y: number; z: number }> = [
    { label: 'outside horizontal radius', world: skyWorld(seed, 0, GEN, 50), x: u.x + u.radius + 4, y: u.y + 4, z: u.z },
    { label: 'above updraft column', world: skyWorld(seed, 0, GEN, 50), x: u.x, y: u.y + u.height + 3, z: u.z },
    { label: 'below updraft pad', world: skyWorld(seed, 0, GEN, 50), x: u.x, y: u.y - 3, z: u.z },
    { label: 'Hollow dimension (dim=1)', world: skyWorld(seed, 1, GEN, 50), x: u.x, y: u.y + 4, z: u.z },
    { label: 'Rift dimension (dim=2)', world: skyWorld(seed, 2, GEN, 50), x: u.x, y: u.y + 4, z: u.z },
    { label: 'legacy gen=2', world: skyWorld(seed, 0, 2, 50), x: u.x, y: u.y + 4, z: u.z },
    { label: 'legacy gen=1', world: skyWorld(seed, 0, 1, 50), x: u.x, y: u.y + 4, z: u.z },
  ];

  for (const tc of negativeCases) {
    const b = new PlayerBody();
    b.wing = wingOf('stormplume_wings');
    b.teleport(tc.x, tc.y, tc.z);
    b.onGround = false;
    b.wingFuel = 0.5;
    const startY = b.y;
    const startFallPeak = b.fallPeak;

    const ticks = 15;
    for (let i = 0; i < ticks; i++) b.tick(STEP, inp, tc.world, i * STEP);

    const expectedVy = -GRAVITY * STEP * ticks;
    assert.equal(b.inUpdraft, false, `${tc.label}: inUpdraft must stay false`);
    assert.ok(Math.abs(b.vy - expectedVy) < 1e-6, `${tc.label}: normal gravity vy=${b.vy.toFixed(4)} matches expected ${expectedVy.toFixed(4)}`);
    assert.ok(b.y < startY - 0.5, `${tc.label}: player falls under gravity`);
    assert.equal(b.wingFuel, 0.5, `${tc.label}: wingFuel does not refill outside valid updraft`);
    assert.equal(b.fallPeak, startFallPeak, `${tc.label}: fallPeak remains unchanged during normal fall`);
  }
});

test('server handleMove, Realm VoxelRead, and tickUpdraft authorize updraft climb, refill wingFuel & Arm, and prevent fall damage', () => {
  const seed = 42;
  const shrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN)!;
  const u = shrine.updrafts[0];
  const floorY = u.y - 1;
  const { sim, p, sent } = setupSim(seed, GEN, floorY);

  // Equip wings and drain wingFuel + Arm (mana)
  p.inv.acc[0] = { k: 'leaf_glider', n: 1 };
  p.stats.recompute(p.inv);
  p.wingFuel = 0.1;
  p.stats.mana = 5;
  p.body.teleport(u.x, u.y + 2, u.z);
  sendTp(sim, p, false);
  p.grounded = false;
  p.fallPeak = u.y + 25; // simulated high fall before entering updraft
  sent.length = 0;

  // 1. Authoritative handleMove accepts a 14-block thermal climb (exceeding normal jump rise limit AND leaf_glider maxVy 5.2!)
  let y = u.y + 2;
  for (let i = 1; i <= 28; i++) {
    sim.tick += 3; // 0.05s per packet (20 Hz)
    y += 0.5; // 10 blocks/s climb
    const mv = encodeMove({ seq: i, tp: p.tp, x: u.x, y, z: u.z, vx: 0, vy: 10, vz: 0, yaw: 0, pitch: 0, flags: MV_GLIDE });
    assert.equal(handleMove(sim, p, mv), 'ok', `thermal climb move ${i} at y=${y.toFixed(1)} must be accepted`);
  }
  assert.equal(p.body.inUpdraft, true, 'server marks body inUpdraft inside column');
  assert.ok(p.wingFuel >= p.stats.wing!.time, `server refills p.wingFuel in updraft (got ${p.wingFuel.toFixed(2)})`);
  assert.equal(p.fallPeak, y, 'server clears p.fallPeak inside winged updraft');

  // 2. Landing on the shrine floor from inside the updraft deals zero fall damage
  sim.tick += 3;
  const landMv = encodeMove({ seq: 30, tp: p.tp, x: u.x, y: u.y, z: u.z, vx: 0, vy: -1, vz: 0, yaw: 0, pitch: 0, flags: MV_GROUND });
  assert.equal(handleMove(sim, p, landMv), 'ok');
  const hurts = sent.filter((m) => m.t === 'hurt');
  assert.equal(hurts.length, 0, 'no fall damage when landing inside wind-shrine updraft');

  // 3. tickUpdraft smoothly replenishes Arm (st.mana) and wingFuel inside the Overworld updraft, and does nothing outside
  const { sim: simOut, p: pOut } = setupSim(seed, GEN, floorY);
  pOut.inv.acc[0] = { k: 'leaf_glider', n: 1 };
  pOut.stats.recompute(pOut.inv);
  pOut.body.teleport(u.x + u.radius + 12, u.y + 4, u.z);
  sendTp(simOut, pOut, false);
  pOut.stats.mana = 5;
  pOut.wingFuel = 0.1;

  p.body.teleport(u.x, u.y + 4, u.z);
  p.stats.mana = 5;
  p.wingFuel = 0.1;
  for (let i = 0; i < 30; i++) {
    tickUpdraft(sim, p, STEP);
    tickUpdraft(simOut, pOut, STEP);
  }
  assert.ok(p.stats.mana > pOut.stats.mana + 2.0, `tickUpdraft replenishes Arm inside updraft (${p.stats.mana.toFixed(2)} vs ${pOut.stats.mana.toFixed(2)})`);
  assert.ok(p.wingFuel > pOut.wingFuel + 0.5, `tickUpdraft replenishes wingFuel inside updraft (${p.wingFuel.toFixed(2)} vs ${pOut.wingFuel.toFixed(2)})`);
  assert.equal(pOut.stats.mana, 5, 'outside updraft, tickUpdraft adds zero extra Arm');
  assert.equal(pOut.wingFuel, 0.1, 'outside updraft, tickUpdraft adds zero extra wingFuel');

  // 4. Realm itself implements VoxelRead with seed/dim/gen so PlayerBody.tick lifts directly against sim.realms[0]
  const realmBody = new PlayerBody();
  realmBody.wing = wingOf('stormplume_wings');
  realmBody.teleport(u.x, u.y + 2, u.z);
  realmBody.onGround = false;
  const realmInp = makeInput(new Set(['Space']));
  for (let i = 0; i < 40; i++) realmBody.tick(STEP, realmInp, sim.realms[0], i * STEP);
  assert.equal(realmBody.inUpdraft, true);
  assert.ok(realmBody.vy >= 9.5 && realmBody.y > u.y + 5, `PlayerBody lifts cleanly against sim.realms[0] (vy=${realmBody.vy.toFixed(2)}, y=${realmBody.y.toFixed(2)})`);

  // 5. Server anti-cheat still rejects unwinged skyward climb OUTSIDE the updraft or in Hollow (dim=1)
  pOut.inv.acc[0] = null;
  pOut.stats.recompute(pOut.inv);
  pOut.body.teleport(u.x + u.radius + 12, u.y + 2, u.z);
  sendTp(simOut, pOut, false);
  simOut.tick += 6;
  const badOutside = encodeMove({ seq: 1, tp: pOut.tp, x: u.x + u.radius + 12, y: u.y + 16, z: u.z, vx: 0, vy: 10, vz: 0, yaw: 0, pitch: 0, flags: 0 });
  assert.equal(handleMove(simOut, pOut, badOutside), 'rise', 'outside updraft, illegitimate rise is still rejected');

  // Even at the exact same (x,y,z) coordinates, dim=1 (Hollow) has no Overworld sky-island updraft
  pOut.dim = 1;
  pOut.body.teleport(u.x, u.y + 2, u.z);
  sendTp(simOut, pOut, false);
  simOut.tick += 6;
  const badHollow = encodeMove({ seq: 2, tp: pOut.tp, x: u.x, y: u.y + 16, z: u.z, vx: 0, vy: 10, vz: 0, yaw: 0, pitch: 0, flags: 0 });
  assert.equal(handleMove(simOut, pOut, badHollow), 'rise', 'in dim=1 (Hollow), updraft does not exist and rise is rejected');
});
