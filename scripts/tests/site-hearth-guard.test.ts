// Plan A.3 `burned_hearths` and A.5 `hearth`, D.4: the two open only in a house built with its hearthstone and still
// holding it, and `burned_hearths` only in a burned village, on the host and on a client that shows the line.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { tickSites } from '../../src/sim/sites';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { Climate } from '../../src/world/gen/climate';
import { type House, type Village, standsAt, villageHouses } from '../../src/world/gen/structures';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y < SEA ? B.stone : 0); }
  ready(): boolean { return true; }
  topY(): number { return SEA - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { return { x, y, z, kind, data }; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): BlockEnt[] | null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
function host(seed: number, gen: number): { sim: Sim; store: Flat } {
  const store = new Flat(), sink: Sink = { emit() {}, send() {}, broadcast() {} };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, gen, owner: null, palettes: [], names: {},
    state: { clock: 0.2, tick: 0, rnd: 1, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
  return { sim, store };
}
function stand(sim: Sim, id: string, x: number, y: number, z: number): SimPlayer {
  const p = sim.players.get(id) ?? sim.join(id, id, null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, y, z);
  return p;
}
/** A village of each kind, burned and not, from the seeds tried in turn. */
function villages(want: (v: Village) => boolean): { seed: number; v: Village } {
  for (let seed = 1; seed < 400; seed++) {
    const cl = new Climate(seed);
    for (let rz = -3; rz <= 3; rz++) for (let rx = -3; rx <= 3; rx++) { const v = villageHouses(rx, rz, seed, cl, GEN); if (v && want(v)) return { seed, v }; }
  }
  throw new Error('no village found');
}
/** Feet in the house, off the hearthstone. */
const inside = (h: House): [number, number, number] => [h.hx + 0.5, h.hy + 1, h.hz + 0.5];

test('a client shows the burned floor only in a burned village, and either line only over a hearthstone', () => {
  const { seed: s1, v: whole } = villages((v) => !v.burned), { seed: s2, v: burned } = villages((v) => v.burned);
  const stone = (h: House) => (x: number, y: number, z: number): number => (x === h.hearth[0] && y === h.hearth[1] && z === h.hearth[2] ? B.wardstone : B.oak_planks);
  const plank = (): number => B.oak_planks;
  const h1 = whole.houses[0], h2 = burned.houses[0], c1 = new Climate(s1), c2 = new Climate(s2);
  assert.ok(!standsAt('burned_hearths', 0, ...inside(h1), s1, c1, GEN, 8, stone(h1)), 'a house of a village that is not burned');
  assert.ok(standsAt('hearth', 0, ...inside(h1), s1, c1, GEN, 8, stone(h1)), 'its hearthstone is there all the same');
  assert.ok(standsAt('burned_hearths', 0, ...inside(h2), s2, c2, GEN, 8, stone(h2)), 'a house of a burned village');
  assert.ok(!standsAt('burned_hearths', 0, ...inside(h2), s2, c2, GEN, 8, plank), 'with its hearthstone gone');
  assert.ok(!standsAt('hearth', 0, ...inside(h1), s1, c1, GEN, 8, plank), 'no stone in the hearth cell');
  assert.ok(!standsAt('hearth', 0, ...inside(h1), s1, c1, 1, 8, stone(h1)), 'a stone laid in a house of version 1');
});

test('a dressed stone laid in the hearth cell of a version 1 house opens neither site, on foot or broken', () => {
  const { seed, v } = villages((q) => q.burned), { sim, store } = host(seed, 1);
  const old = villageHouses(Math.floor(v.x / 320), Math.floor(v.z / 320), seed, sim.climate, 1);
  assert.ok(old && !old.burned && !old.hearths, 'the same village in version 1 is not burned and has no hearthstones');
  const h = old!.houses[0], [hx, hy, hz] = h.hearth;
  store.cells.set(`${hx},${hy},${hz}`, B.wardstone);
  const p = stand(sim, 'a', hx + 0.5, hy + 1, hz + 0.5);
  tickSites(sim);
  stand(sim, 'b', ...inside(h));
  tickSites(sim);
  assert.ok(!sim.flags.has('cx:site:hearth.seen'), 'stood on');
  assert.ok(!sim.flags.has('cx:site:burned_hearths.seen'), 'stood in');
  sim.codex.broke(p, hx, hy, hz, B.wardstone, ['wardstone']);
  assert.ok(!sim.codex.has('site:hearth', 'seen'), 'broken');
});

test('in a world of version 2 the same village opens both on its own hearthstone', () => {
  const { seed, v } = villages((q) => q.burned), { sim, store } = host(seed, GEN);
  const h = v.houses[0], [hx, hy, hz] = h.hearth;
  store.cells.set(`${hx},${hy},${hz}`, B.wardstone);
  stand(sim, 'a', hx + 0.5, hy + 1, hz + 0.5);
  tickSites(sim);
  assert.ok(sim.flags.has('cx:site:hearth.seen'));
  assert.ok(sim.flags.has('cx:site:burned_hearths.seen'));
});
