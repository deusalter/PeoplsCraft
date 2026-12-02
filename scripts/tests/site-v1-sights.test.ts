// Plan rule 3 and A.1: what a site's lines name stands where the crew comes on it. The old rows (`village`, `ruin`,
// `dungeon`, `cache1`, `cache2`) were rebuilt for step 4 and their lines name the new builds; a world of generator
// version 1 keeps the old builds, so it comes on none of them, on the host or on a client that shows the line.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { hashInt, mulberry32 } from '../../src/core/noise';
import { B } from '../../src/data/blocks';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { tickSites } from '../../src/sim/sites';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { Climate } from '../../src/world/gen/climate';
import { STRUCTS, type StructType, dungeonRooms, sightRows, standsAt, structAt } from '../../src/world/gen/structures';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  getBlock(_x: number, y: number): number { return y < SEA ? B.stone : 0; }
  ready(): boolean { return true; }
  topY(): number { return SEA - 1; }
  biomeAt(): number { return 0; }
  setBlock(): boolean { return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { return { x, y, z, kind, data }; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): BlockEnt[] | null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
function host(seed: number, gen: number): Sim {
  const store = new Flat(), sink: Sink = { emit() {}, send() {}, broadcast() {} };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, gen, owner: null, palettes: [], names: {},
    state: { clock: 0.2, tick: 0, rnd: 1, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  return new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
}
/** Stand one player at (x, y, z) of realm `dim` and take one look of the host. */
function look(sim: Sim, dim: 0 | 1 | 2, x: number, y: number, z: number): void {
  const p = sim.join('a', 'a', null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.dim = dim; p.body.teleport(x, y, z);
  tickSites(sim);
}
/** An origin of `t` for `seed` at version `gen`, near the middle of the world. */
function origin(t: StructType, seed: number, gen: number): { o: [number, number, number]; rx: number; rz: number } {
  const cl = t.dim === 0 ? new Climate(seed) : null;
  for (let rz = -3; rz <= 3; rz++) for (let rx = -3; rx <= 3; rx++) { const o = structAt(t, rx, rz, seed, cl, gen); if (o) return { o: [o[0], o[1], o[2]], rx, rz }; }
  throw new Error(`no ${t.key} for seed ${seed}`);
}
const OLD = ['village', 'ruin', 'cache1', 'cache2'];

test('version 1: the old rows have no sight; version 2: they have', () => {
  for (const k of OLD) {
    const t = STRUCTS.find((q) => q.key === k)!;
    assert.ok(!sightRows(t.dim, 1).includes(t), `${k} at version 1`);
    assert.ok(sightRows(t.dim, 2).includes(t), `${k} at version 2`);
  }
});

test('version 1: standing at an old site opens nothing and shows no line', () => {
  for (const k of OLD) {
    const t = STRUCTS.find((q) => q.key === k)!;
    for (const gen of [1, 2]) {
      const seed = 3, { o } = origin(t, seed, gen), p = t.sight!.point ? t.sight!.point(o, t.dim === 0 ? new Climate(seed) : null, seed, gen) ?? o : o;
      const sim = host(seed, gen);
      look(sim, t.dim as 0 | 1 | 2, p[0] + 0.5, p[1] + 1, p[2] + 0.5);
      assert.equal(sim.flags.has(`cx:site:${k}.seen`), gen >= 2, `${k} at version ${gen}`);
      assert.equal(standsAt(k, t.dim, p[0] + 0.5, p[1] + 1, p[2] + 0.5, seed, new Climate(seed), gen, 8, () => 0), gen >= 2, `the line of ${k} at version ${gen}`);
    }
  }
});

test('version 1: standing in a room of a dungeon opens nothing and shows no line', () => {
  const t = STRUCTS.find((q) => q.key === 'dungeon')!;
  for (const gen of [1, 2]) {
    const seed = 3, cl = new Climate(seed), { o, rx, rz } = origin(t, seed, gen);
    const [mx, mz] = dungeonRooms(o[0], o[2], mulberry32(hashInt(rx, t.salt, rz, seed)))[0];
    const sim = host(seed, gen);
    look(sim, 0, mx + 0.5, o[1] + 1, mz + 0.5);
    assert.equal(sim.flags.has('cx:site:dungeon.seen'), gen >= 2, `version ${gen}`);
    assert.equal(standsAt('dungeon', 0, mx + 0.5, o[1] + 1, mz + 0.5, seed, cl, gen, 8, () => 0), gen >= 2, `the line at version ${gen}`);
  }
});
