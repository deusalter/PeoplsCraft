// Plan A.1: a site row is drawn in its own realm, with that realm's climate, wherever the one who asks stands. So the
// locate command answers the same from the hollow as from the living ground, and a client shows a site's line only to
// a player who stands at it, in its realm.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { tx } from '../../src/core/text';
import { locate, standsAt, structAt, structRow } from '../../src/world/gen/structures';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Empty implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  getBlock(): number { return 0; }
  ready(): boolean { return true; }
  topY(): number { return 0; }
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
function sim(seed: number): Sim {
  const sink: Sink = { emit() {}, send() {}, broadcast() {} };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, gen: GEN, owner: null, palettes: [], names: {},
    state: { clock: 0.3, tick: 0, rnd: 1, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  return new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => new Empty(), log() {}, requestSave() {} });
}

test('locate draws a row with the climate of the row\'s realm, from any realm', () => {
  for (const seed of [1, 2, 3]) {
    const s = sim(seed), p = s.join('a', 'a', null, false);
    p.body.teleport(0, 100, 0);
    for (const key of ['village', 'ruin', 'arena1', 'shaft', 'cache1', 'arena4']) {
      const o = locate(key, 0, 0, seed, key === 'cache1' || key === 'arena4' ? null : s.climate, GEN);
      const want = o ? tx('cmd:located', { key, x: o[0], y: o[1], z: o[2] }) : tx('cmd:none_found');
      for (const dim of [0, 1, 2] as const) { p.dim = dim; assert.equal(cheat(s, p, 'locate ' + key), want, `seed ${seed}, ${key} asked from realm ${dim}`); }
    }
  }
});

// the client's test of whether its player stands at a site the crew has just come on (Game.cameOn), run on the client
// of a player in another realm at the same x and z, and on one in the site's own realm
test('a site is stood at only in its own realm', () => {
  const seed = 12345, cl = sim(seed).climate;
  for (const [key, dim] of [['ruin', 0], ['village', 0], ['cache1', 1], ['arena4', 1]] as const) {
    const t = structRow(key)!;
    let n = 0;
    for (let rz = -4; rz <= 4; rz++) for (let rx = -4; rx <= 4; rx++) {
      const o = structAt(t, rx, rz, seed, dim === 0 ? cl : null, GEN);
      if (!o) continue;
      const pt = t.sight!.point ? t.sight!.point(o, dim === 0 ? cl : null, seed, GEN) : o;
      if (!pt) continue;
      n++;
      assert.ok(standsAt(key, dim, pt[0] + 0.5, pt[1], pt[2] + 0.5, seed, cl, GEN, 8, () => 0), `${key} ${rx},${rz} stood at in its realm`);
      for (const other of [0, 1, 2]) {
        if (other === dim) continue;
        // the same column in the other realm, at the site's height and at the height the climate-free draw gives
        for (const y of [pt[1], 100, o[1]]) assert.ok(!standsAt(key, other, pt[0] + 0.5, y, pt[2] + 0.5, seed, cl, GEN, 8, () => 0), `${key} ${rx},${rz} not stood at from realm ${other}`);
      }
    }
    assert.ok(n > 5, `${key}: ${n} origins`);
  }
});
