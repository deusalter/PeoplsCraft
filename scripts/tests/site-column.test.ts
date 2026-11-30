// Plan A.3 `column` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { GEN } from '../../src/core/constants';
import { STRUCTS, summitColumn } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'column')!;

test('column: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 60), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, c = summitColumn(q.o[0], q.o[2], g.cl, q.seed), H = g.top(c.x, c.z);
    ok(g.cl.biomeAt(q.o[0], q.o[2]) === BIOME.peaks, 'the origin is peaks');
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      ok(g.top(c.x + dx, c.z + dz) <= H, `the summit is the highest within six of itself (${dx},${dz})`);
      ok(g.top(q.o[0] + dx, q.o[2] + dz) <= H, `and within six of the origin it moved from (${dx},${dz})`);
    }
    let n = 0;
    while (g.get(c.x, H + 1 + n, c.z) === B.cobble) n++;
    ok(n >= 10, `rubble at least ten high from the cell over the top, not ${n}`);
    ok(g.get(c.x, H + 1 + n, c.z) === 0, 'air over the last piece');
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      for (let y = H + 2; y <= H + n; y++) if (g.get(c.x + dx, y, c.z + dz) === B.cobble) ok(false, `rubble beside the column at ${dx},${y - H},${dz}`);
    }
    const hb = g.top(c.x + 1, c.z), ht = g.top(c.x - 1, c.z);
    ok(g.get(c.x + 1, hb + 1, c.z) === B.bedroll && hb + 1 >= H + 1 - 2, 'a bedroll beside the foot');
    ok(g.get(c.x - 1, ht + 1, c.z) === B.torch && ht + 1 >= H + 1 - 2, 'a torch on the other side');
    ok(String(T.sight!.point!(q.o, g.cl, q.seed, GEN)) === String([c.x, H + 1, c.z]), 'the sight point is the foot of the column');
  }
  assert.equal(f.list.length, 0, f.report());
});
