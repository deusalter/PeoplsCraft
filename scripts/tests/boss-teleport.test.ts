// A walking boss that teleports (Kuranga) must land on reachable dry ground with headroom near its target,
// never on a deep sea floor, down a 40-block chasm, or wedged under a low roof.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, T_LIQUID, T_SOLID } from '../../src/data/blocks';
import { bossTick, roofY } from '../../src/sim/boss';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
const SINK: Sink = { emit() {}, send() {}, broadcast() {} };

class CustomStore implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  blockAt: (x: number, y: number, z: number) => number;
  constructor(blockAt: (x: number, y: number, z: number) => number) { this.blockAt = blockAt; }
  getBlock(x: number, y: number, z: number): number { return this.blockAt(x, y, z); }
  ready(): boolean { return true; }
  topY(): number { return 97; }
  biomeAt(): number { return 0; }
  setBlock(): boolean { return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { return { x, y, z, kind, data }; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}

function makeRig(blockAt: (x: number, y: number, z: number) => number) {
  const store = new CustomStore(blockAt);
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: 7, seedText: '7', created: 0, played: 0, owner: null, palettes: [], names: {},
    state: { clock: 0.7, tick: 0, rnd: 42, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink: SINK, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  const realm = sim.realms[0];
  const p = sim.join('a', 'Ada', null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true;
  p.body.teleport(0.5, 98, 0.5); p.body.onGround = true; p.safe = [0.5, 98, 0.5];
  const m = realm.mobs.spawn('b_hart', 2.5, 98, 0.5)!;
  m.hp = Math.floor(m.maxHp * 0.5);
  m.boss!.altar = [0, 98, 0];
  m.boss!.phase = 1;
  return { sim, realm, store, p, m };
}

function triggerTeleport(rig: ReturnType<typeof makeRig>): void {
  const b = rig.m.boss!;
  b.atk = { t: 'teleport' };
  b.t = 0.44;
  b.step = 0;
  b.cd = 0;
  bossTick(rig.realm, rig.m, 0.02);
  assert.equal(b.step, 1, 'teleport should execute its jump');
}

test('b_hart teleport stays on dry shoreline instead of jumping to a deep ocean floor', () => {
  // Dry land at y = 98 only for x >= -1 and z >= -1; everywhere else is ocean (sea floor at y = 55, water 56..96).
  const rig = makeRig((x, y, z) => {
    if (x >= -1 && z >= -1) return y < 98 ? B.stone : 0;
    if (y < 56) return B.stone;
    if (y <= 96) return B.water;
    return 0;
  });
  for (let i = 0; i < 40; i++) {
    rig.m.x = 2.5; rig.m.y = 98; rig.m.z = 0.5;
    triggerTeleport(rig);
    const bx = Math.floor(rig.m.x), by = Math.floor(rig.m.y), bz = Math.floor(rig.m.z);
    assert.ok(rig.m.y >= 90, `jump ${i} dropped boss to y=${rig.m.y} at (${rig.m.x.toFixed(1)}, ${rig.m.z.toFixed(1)})`);
    assert.equal(T_LIQUID[rig.store.getBlock(bx, by, bz)], 0, `jump ${i} landed in liquid at (${bx},${by},${bz})`);
    assert.equal(T_SOLID[rig.store.getBlock(bx, by - 1, bz)], 1, `jump ${i} lacks solid footing at (${bx},${by},${bz})`);
  }
});

test('b_hart teleport avoids dropping into a 40-block pit or chasm', () => {
  // Plateau at y = 98 only for x >= -2; x < -2 is a sheer drop to y = 56.
  const rig = makeRig((x, y) => {
    if (x >= -2) return y < 98 ? B.stone : 0;
    return y < 56 ? B.stone : 0;
  });
  for (let i = 0; i < 40; i++) {
    rig.m.x = 2.5; rig.m.y = 98; rig.m.z = 0.5;
    triggerTeleport(rig);
    assert.ok(Math.abs(rig.m.y - 98) <= 8, `jump ${i} fell into pit at y=${rig.m.y}`);
  }
});

test('b_hart teleport falls back to reachable dry ground when the entire ring is deep water', () => {
  // Small dry island of radius 4 around (0, 0), surrounded by ocean (seabed at y = 80, water 80..96) at r > 4.
  const rig = makeRig((x, y, z) => {
    if (x * x + z * z <= 16) return y < 98 ? B.stone : 0;
    if (y < 80) return B.stone;
    if (y <= 96) return B.water;
    return 0;
  });
  for (let i = 0; i < 15; i++) {
    rig.m.x = 2.5; rig.m.y = 98; rig.m.z = 0.5;
    triggerTeleport(rig);
    const bx = Math.floor(rig.m.x), by = Math.floor(rig.m.y), bz = Math.floor(rig.m.z);
    assert.ok(rig.m.y >= 90, `jump ${i} left island to ocean floor y=${rig.m.y}`);
    assert.equal(T_LIQUID[rig.store.getBlock(bx, by, bz)], 0, `jump ${i} landed in ocean`);
    assert.equal(T_SOLID[rig.store.getBlock(bx, by - 1, bz)], 1, `jump ${i} lacks solid footing at (${bx},${by},${bz})`);
  }
});

test('b_hart teleport avoids low overhangs shorter than its height when open dry ground exists', () => {
  // Dry floor at y = 98 everywhere, but x < 0 has a stone ceiling at y = 100 (only 2 blocks tall, boss is 3.9).
  const rig = makeRig((x, y) => {
    if (y < 98) return B.stone;
    if (x < 0 && y >= 100) return B.stone;
    return 0;
  });
  for (let i = 0; i < 40; i++) {
    rig.m.x = 2.5; rig.m.y = 98; rig.m.z = 0.5;
    triggerTeleport(rig);
    const gy = Math.floor(rig.m.y);
    assert.ok(roofY(rig.store, rig.m.x, rig.m.z, gy) - gy >= rig.m.h, `jump ${i} wedged under low roof at (${rig.m.x.toFixed(1)}, ${rig.m.y.toFixed(1)})`);
  }
});

test('walking boss unstuck jump lands on dry ground instead of deep ocean', () => {
  // Dry land at y = 98 only for x >= -1 and z >= -1; everywhere else is ocean (seabed at y = 80, water 80..96).
  const rig = makeRig((x, y, z) => {
    if (x >= -1 && z >= -1) return y < 98 ? B.stone : 0;
    if (y < 80) return B.stone;
    if (y <= 96) return B.water;
    return 0;
  });
  // Put a wall at x = 3 (cells [3..4]) between boss (at x = 5.3, hw = 1.25 -> left edge 4.05) and player (at x = 0.5).
  const orig = rig.store.blockAt;
  rig.store.blockAt = (x, y, z) => (x === 3 && y >= 98 && y <= 106 && Math.abs(z) <= 6 ? B.stone : orig(x, y, z));
  for (let i = 0; i < 20; i++) {
    rig.m.x = 5.3; rig.m.y = 98; rig.m.z = 0.5;
    rig.m.vx = -8; rig.m.stuck = 2.6;
    rig.m.boss!.atk = null;
    rig.m.boss!.cd = 10;
    const tpn0 = rig.m.tpn;
    bossTick(rig.realm, rig.m, 0.05);
    assert.ok(rig.m.tpn > tpn0, `unstuck ${i} should have triggered a jump`);
    const bx = Math.floor(rig.m.x), by = Math.floor(rig.m.y), bz = Math.floor(rig.m.z);
    assert.ok(rig.m.y >= 90, `unstuck ${i} dropped boss to y=${rig.m.y}`);
    assert.equal(T_LIQUID[rig.store.getBlock(bx, by, bz)], 0, `unstuck ${i} landed in liquid at (${bx},${by},${bz})`);
    assert.equal(T_SOLID[rig.store.getBlock(bx, by - 1, bz)], 1, `unstuck ${i} lacks solid footing at (${bx},${by},${bz})`);
  }
});

test('walking boss trapped at the bottom of deep water directly below player recovers to dry ground', () => {
  // Dry shore at x >= 0, y = 98; deep ocean for x < 0 (seabed at y = 55, water 56..96).
  const rig = makeRig((x, y) => {
    if (x >= 0) return y < 98 ? B.stone : 0;
    if (y < 56) return B.stone;
    if (y <= 96) return B.water;
    return 0;
  });
  // Boss fell/charged into deep water at (-2, 56, 0.5) while player stands on the shore at (0.5, 98, 0.5).
  rig.m.x = -2.5; rig.m.y = 56; rig.m.z = 0.5;
  rig.m.boss!.atk = null;
  rig.m.boss!.cd = 10;
  for (let i = 0; i < 80; i++) {
    rig.m.boss!.cd = 10;
    bossTick(rig.realm, rig.m, 0.05);
  }
  const bx = Math.floor(rig.m.x), by = Math.floor(rig.m.y), bz = Math.floor(rig.m.z);
  assert.ok(rig.m.y >= 90, `submerged boss remained trapped at y=${rig.m.y}`);
  assert.equal(T_LIQUID[rig.store.getBlock(bx, by, bz)], 0, `recovered boss landed in liquid at (${bx},${by},${bz})`);
  assert.equal(T_SOLID[rig.store.getBlock(bx, by - 1, bz)], 1, `recovered boss lacks solid footing`);
});
