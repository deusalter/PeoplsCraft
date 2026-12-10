// Unit tests for Phase 4: Diegetic 3D Arena-Craft Structures (Hearth Brazier, Resonance Pylon,
// Whetstone Post, Spore-Wind Launch Pad + server anti-cheat verification).
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, BLOCKS } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { wingOf } from '../../src/data/mobility';
import { RECIPES } from '../../src/data/recipes';
import { MV_LAUNCH } from '../../src/net/protocol';
import { encodeMove } from '../../src/net/snapshot';
import { useBlock } from '../../src/sim/actions';
import { arenaTick } from '../../src/sim/arena';
import { type InputState, PlayerBody } from '../../src/sim/body';
import { STEP } from '../../src/sim/clock';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { handleMove } from '../../src/sim/movement';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps, type VoxelRead } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
function mapStore(blocks: Map<string, number>, floorY = 10): RealmStore {
  return {
    onChange: null,
    getBlock: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? (y >= 0 && y <= floorY ? B.stone : 0),
    ready: () => true,
    topY: () => floorY,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => { blocks.set(`${x},${y},${z}`, id); return true; },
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
const worldRecord = (): WorldRecord => ({
  format: 2, id: 'w', name: 'Test', seed: 19, seedText: '19', created: 0, played: 0, owner: 'local', palettes: [], names: {},
  state: { clock: 0.2, tick: 1000, rnd: 8888, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});
function makeInput(held: Set<string> = new Set()): InputState {
  return { down: (c) => held.has(c), hit: () => false };
}

function setupSim(blocks: Map<string, number>) {
  const fx: Fx[] = [];
  const store = mapStore(blocks, 10);
  const sink: Sink = { emit(_to, e) { fx.push(e); }, send() {}, broadcast() {} };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: 8, solo: false, manual: true }, {
    sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {},
  });
  const p = sim.join('p1', 'Builder', null, false);
  p.loading = false; p.clientReady = true; p.arriving = -1;
  p.body.teleport(0.5, 11, 0.5);
  sendTp(sim, p, false);
  p.grounded = true; p.fallPeak = 11; p.riseY = 11; p.riseTick = sim.tick;
  return { sim, p, fx };
}

test('all 4 diegetic arena-craft blocks exist with items and recipes', () => {
  for (const key of ['hearth_brazier', 'resonance_pylon', 'whetstone_post', 'updraft_pad']) {
    const id = B[key];
    assert.ok(BLOCKS[id], `${key} block exists`);
    assert.equal(item(key).block, id, `${key} item maps to block`);
    assert.ok(RECIPES.some((r) => r.out === key), `${key} has a crafting recipe`);
  }
});

test('Hearth Brazier and Resonance Pylon grant proximity arena buffs within range', () => {
  const blocks = new Map<string, number>();
  const { sim, p } = setupSim(blocks);

  // No structures nearby -> no buffs
  arenaTick(sim);
  assert.equal(p.stats.buffs.has('hearth'), false);
  assert.equal(p.stats.buffs.has('resonance'), false);

  // Place Hearth Brazier 5 blocks away and Resonance Pylon 8 blocks away
  blocks.set('5,11,0', B.hearth_brazier);
  blocks.set('0,12,8', B.resonance_pylon);
  arenaTick(sim);
  assert.equal(p.stats.buffs.has('hearth'), true, 'should gain hearth buff near brazier');
  assert.equal(p.stats.buffs.has('resonance'), true, 'should gain resonance buff near pylon');
  assert.ok(p.stats.d.regen >= 1.2 && p.stats.d.def >= 3, 'hearth buff applies regen + def');
  assert.ok(p.stats.d.manaRegen >= 3.5 && p.stats.d.magic >= 0.1, 'resonance buff applies manaRegen + magic');
});

test('Whetstone Post right-click grants honed melee/ranged/crit buff', () => {
  const blocks = new Map<string, number>();
  blocks.set('1,11,0', B.whetstone_post);
  const { sim, p } = setupSim(blocks);
  const ok = useBlock(sim, p, { x: 1, y: 11, z: 0, nx: 0, ny: 1, nz: 0, id: B.whetstone_post }, 'whetstone');
  assert.equal(ok, true);
  assert.equal(p.stats.buffs.has('honed'), true);
  assert.ok(p.stats.d.melee >= 0.12 && p.stats.d.ranged >= 0.12 && p.stats.d.crit >= 0.1, 'honed boosts melee, ranged, and crit');
});

test('Spore-Wind Launch Pad launches PlayerBody skyward, refills wing fuel, and passes server validation only over real pads', () => {
  // Body physics
  const w: VoxelRead = {
    ready: () => true, topY: () => 10, biomeAt: () => 0,
    getBlock: (x, y, z) => (x === 0 && y === 11 && z === 0 ? B.updraft_pad : y <= 10 ? B.stone : 0),
  };
  const b = new PlayerBody();
  b.wing = wingOf('dune_wings');
  b.wingFuel = 0;
  b.teleport(0.5, 11.3, 0.5);
  b.onGround = true;
  b.tick(STEP, makeInput(), w, 0);
  assert.equal(b.launched, true, 'standing on updraft_pad must trigger launch');
  assert.ok(b.vy >= 16, `updraft launch vy should be ~16.5 (got ${b.vy.toFixed(1)})`);
  assert.equal(b.wingFuel, b.wing!.time, 'updraft launch must refresh wing fuel');

  // Server anti-cheat: spoofing MV_LAUNCH with NO pad underfoot fails rise check
  const blocks = new Map<string, number>();
  const { sim, p } = setupSim(blocks);
  sim.tick += 12;
  const fakeLaunch = encodeMove({ seq: 1, tp: p.tp, x: 0.5, y: 23, z: 0.5, vx: 0, vy: 16, vz: 0, yaw: 0, pitch: 0, flags: MV_LAUNCH });
  assert.equal(handleMove(sim, p, fakeLaunch), 'rise', 'spoofed MV_LAUNCH without pad must fail rise check');

  // With a real updraft_pad underfoot, the high vertical rise arc is accepted!
  blocks.set('0,11,0', B.updraft_pad);
  p.body.teleport(0.5, 11.3, 0.5); sendTp(sim, p, false);
  let y = 11.3;
  for (let i = 1; i <= 8; i++) {
    sim.tick += 3;
    y += 0.8; // 16 blocks/sec climb
    const mv = encodeMove({ seq: i + 1, tp: p.tp, x: 0.5, y, z: 0.5, vx: 0, vy: 16, vz: 0, yaw: 0, pitch: 0, flags: i === 1 ? MV_LAUNCH : 0 });
    assert.equal(handleMove(sim, p, mv), 'ok', `legitimate launch pad arc step ${i} must pass`);
  }
});
