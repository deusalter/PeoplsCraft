// An event's player count survives a restart even when a 1.5x dusk pack scaled its goal,
// while older saves without the saved count still fall back to inferring it from ev.g.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { BIOMES } from '../../src/data/biomes';
import type { ChunkSource } from '../../src/sim/chunksource';
import { type SharedState, Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { EditMaps } from '../../src/sim/voxels';
import { Ground, play, put, rig } from './codexlib';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
const ALL_BOSSES = Array.from({ length: 8 }, (_, i) => `boss:${i + 1}`);

function reload(state: SharedState, seed = 7) {
  const bio = BIOMES.findIndex((b) => b.key === 'plains');
  const stores = [0, 1, 2].map((d) => new Ground(SEA + 10, () => (d === 1 ? BIOMES.findIndex((b) => b.key === 'hollows') : d === 2 ? BIOMES.findIndex((b) => b.key === 'rift') : bio)));
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, owner: null, palettes: [], names: {}, gen: GEN,
    state: JSON.parse(JSON.stringify(state)) as SharedState,
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true },
    { sink: { emit: () => {}, send: () => {}, broadcast: () => {} }, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: (d) => stores[d], log: () => {}, requestSave: () => {} });
  return { sim, realm: sim.realms[0], store: stores[0], ev: [], world };
}

/** Measure the event-mob cap enforced by EventSim.tick() for a freshly reloaded sim. */
function measureCap(state: SharedState, expectedCap: number): { spawnsBelowCap: boolean; spawnsAtCap: boolean } {
  const below = reload(state);
  play(below, 'p1', 0.5, below.store.top, 0.5);
  for (let i = 0; i < expectedCap - 1; i++) {
    const m = put(below, 'gloomshade', 10.5 + (i % 5), below.store.top, 10.5 + Math.floor(i / 5));
    m.event = true;
  }
  for (let i = 0; i < 6; i++) below.sim.events.tick(1);
  const spawnsBelowCap = below.realm.mobs.count((m) => m.event) > expectedCap - 1;

  const atCap = reload(state);
  play(atCap, 'p1', 0.5, atCap.store.top, 0.5);
  for (let i = 0; i < expectedCap; i++) {
    const m = put(atCap, 'gloomshade', 10.5 + (i % 5), atCap.store.top, 10.5 + Math.floor(i / 5));
    m.event = true;
  }
  for (let i = 0; i < 6; i++) atCap.sim.events.tick(1);
  const spawnsAtCap = atCap.realm.mobs.count((m) => m.event) > expectedCap;
  return { spawnsBelowCap, spawnsAtCap };
}

test('1-player 1.5x dusk pack (g = 51) restores n = 1 across restart', () => {
  const r = rig({ clock: 1.49, flags: ALL_BOSSES });
  play(r, 'a', 0.5, r.store.top, 0.5);
  // a spent stone left from day 0 makes day 1's dusk pack 1.5x
  r.sim.shared.spent = [{ n: 1, x: 0, y: r.store.top, z: 0, day: 0 }];
  r.sim.events.tick(0.01);
  r.sim.shared.clock = 1.51;
  r.sim.events.tick(0.01);
  assert.equal(r.sim.shared.events.a, 'raid');
  assert.equal(r.sim.shared.events.g, 51, 'baseGoal(raid, 8) = 34, times 1.5 = 51');

  const saved = r.sim.exportShared();
  // diff 8, n = 1 => cap = 8 + 8 + 3 * (1 - 1) = 16 (not 19 from misreading n = 2)
  const cap = measureCap(saved, 16);
  assert.equal(cap.spawnsBelowCap, true, 'spawns below cap 16');
  assert.equal(cap.spawnsAtCap, false, 'does not spawn at cap 16 (n = 1 restored, not n = 2)');
});

test('4-player ashen march restores n = 4 across restart', () => {
  const r = rig({ clock: 0.2, flags: ['boss:1', 'boss:2'] });
  for (let i = 0; i < 4; i++) play(r, 'p' + i, 0.5 + i * 2, r.store.top, 0.5);
  r.sim.events.start('ashen');
  assert.equal(r.sim.shared.events.a, 'ashen');

  const saved = r.sim.exportShared();
  // diff 2, n = 4 => cap = 8 + 2 + 3 * (4 - 1) = 19
  const cap = measureCap(saved, 19);
  assert.equal(cap.spawnsBelowCap, true, 'spawns below cap 19');
  assert.equal(cap.spawnsAtCap, false, 'stops at cap 19 for n = 4');
});

test('older save without saved event count falls back to ev.g / baseGoal', () => {
  const r = rig({ clock: 1.6, flags: ALL_BOSSES });
  const saved = r.sim.exportShared();
  saved.events = { a: 'raid', k: 3, g: 51, l: -10 };
  // without saved n, g = 51 / baseGoal(raid, 8) = 1.5 => inferred n = 2 => cap = 8 + 8 + 3 = 19
  const cap = measureCap(saved, 19);
  assert.equal(cap.spawnsBelowCap, true, 'falls back to n = 2 (spawns at 18)');
  assert.equal(cap.spawnsAtCap, false, 'stops at cap 19');
});
