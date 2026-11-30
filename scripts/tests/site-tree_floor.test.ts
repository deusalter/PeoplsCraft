// Plan A.3 `tree_floor` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, BLOCKS } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, treeFloorRise } from '../../src/world/gen/structures';
import { Faults, Ground, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'tree_floor')!;

test('tree floor: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  let logs = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, , z] = q.o, F = g.top(x, z) + treeFloorRise(x, z, q.seed), bare = new Ground(q.seed, 0, 1);
    ok(g.cl.biomeAt(x, z) === BIOME.jungle, 'the origin is jungle');
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const cx = x + dx, cz = z + dz, id = g.get(cx, F, cz), h = g.top(cx, cz);
      if (BLOCKS[id].key.endsWith('_log')) logs++;
      ok(id === B.kapok_planks || BLOCKS[id].key.endsWith('_log'), `the floor at ${dx},${dz} is kapok planks or a trunk, not ${g.key(cx, F, cz)}`);
      ok(F - h >= 5 && F - h <= 12, `the floor stands 5 to 12 over the ground at ${dx},${dz}`);
      // the build sets nothing under the floor: those cells are what the ground and its trees made
      for (let y = h + 1; y < F; y++) ok(g.get(cx, y, cz) === bare.get(cx, y, cz), `nothing set at ${dx},${y - h},${dz} under the floor`);
    }
    ok(g.get(x - 2, F + 1, z - 2) === B.lantern, 'a lamp at the corner');
    ok(g.get(x + 1, F + 1, z) === B.crate && g.ent(x + 1, F + 1, z)?.kind === 'crate', 'a crate with its block entity');
    ok(g.get(x + 1, F + 1, z + 1) === B.bedroll, 'a bedroll beside it');
    for (const [dx, dz] of [[-2, -2], [1, 0], [1, 1]]) ok(g.get(x + dx, F, z + dz) === B.kapok_planks, `kapok planks under the piece at ${dx},${dz}`);
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(logs > 0, 'some floors have trunks through them');
});
