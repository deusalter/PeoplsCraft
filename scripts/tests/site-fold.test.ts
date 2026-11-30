// Plan A.3 `fold` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { DIRS, STRUCTS, foldRuns } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'fold')!;

test('fold: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  const lengths = new Set<number>();
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, { turn, n } = foldRuns(x, z, q.seed);
    ok(g.cl.biomeAt(x, z) === BIOME.plains, 'the origin is plains');
    for (let k = 0; k < 2; k++) {
      const [dx, dz] = DIRS[(turn + k) % 4];
      ok(n[k] >= 5 && n[k] <= 9, `run ${k} has 5 to 9 columns`);
      lengths.add(n[k]);
      for (let i = 0; i <= 8; i++) { const v = g.top(x + dx * i, z + dz * i); ok(v > SEA && Math.abs(v - y) <= 2, `run ${k} column ${i} is dry and within two of the origin`); }
      for (let i = 0; i < n[k]; i++) {
        const cx = x + dx * i, cz = z + dz * i, h = g.top(cx, cz);
        ok(g.get(cx, h + 1, cz) === B.cobble && g.get(cx, h + 2, cz) === B.cobble, `run ${k} column ${i}: rubble two high over the top`);
        ok(g.get(cx, h + 3, cz) !== B.cobble, `run ${k} column ${i}: no rubble over the two`);
      }
      const ex = x + dx * n[k], ez = z + dz * n[k], he = g.top(ex, ez);
      ok(g.get(ex, he + 1, ez) !== B.cobble && g.get(ex, he + 2, ez) !== B.cobble, `no rubble one past the end of run ${k}`);
    }
    const a = DIRS[turn], b = DIRS[(turn + 1) % 4], ox = x + a[0] + b[0], oz = z + a[1] + b[1];
    ok(g.get(ox, g.top(ox, oz) + 1, oz) === B.oak_log, 'an oak in the angle');
  }
  assert.equal(f.list.length, 0, f.report());
  assert.equal(lengths.size, 5, 'every length from 5 to 9 is drawn');
});
