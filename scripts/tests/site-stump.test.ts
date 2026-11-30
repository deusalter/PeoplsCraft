// Plan A.3 `stump`: its own test (50 seeds, a block of 20 by 20 regions) and its row of K.1, at 300 origins and more
// on the islands the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { MOBS } from '../../src/data/mobs';
import { STRUCTS, spireColumn, structAt } from '../../src/world/gen/structures';
import { skyColumn } from '../../src/world/gen/sky';
import { Faults, Ground, type Origin, SEEDS, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'stump')!;

/** The crystal over a column's top, counted up from the cell over it, and whether air stands over the run. */
function run(g: Ground, x: number, z: number): { turf: boolean; n: number; air: boolean } {
  const top = skyColumn(g.seed, x, z).top;
  let n = 0;
  while (g.get(x, top + 1 + n, z) === B.prism_crystal) n++;
  return { turf: top >= 0 && g.get(x, top, z) === B.skyturf, n, air: g.get(x, top + 1 + n, z) === 0 };
}
function check(q: Origin, ok: (c: boolean, w: string) => void): void {
  const [x, , z] = q.o;
  let stumps = 0, whole = 0;
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
    const d = dx * dx + dz * dz;
    if (d > 36) continue;
    const r = run(q.g, x + dx, z + dz);
    if (d <= 9 && r.turf && r.n === 1 && r.air) stumps++;
    if (d > 9 && r.turf && r.n >= 2) whole++;
    if (d <= 9 && r.turf && r.n > 1) ok(false, `a whole spire left within three strides at ${dx},${dz}`);
  }
  ok(stumps >= 2, `two stumps or more within three strides, not ${stumps}`);
  ok(whole >= 1, 'a whole spire between three and six strides out');
}

test('stump: for 50 seeds, every origin of a block of 20 by 20 regions has its stumps and a whole spire', () => {
  const f = new Faults();
  let n = 0;
  for (const seed of SEEDS.slice(0, 50)) {
    const g = new Ground(seed, 2);
    for (let rz = -10; rz < 10; rz++) for (let rx = -10; rx < 10; rx++) {
      const o = structAt(T, rx, rz, seed, null, GEN);
      if (o) { check({ seed, rx, rz, o, g }, f.at({ seed, rx, rz, o, g })); n++; }
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(n >= 50, `${n} origins`);
});

test('stump: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  for (const q of all) {
    const ok = f.at(q);
    check(q, ok);
    const p = T.sight!.point!(q.o, null, q.seed, GEN);
    ok(!!p && !!spireColumn(q.seed, p[0], p[2]) && q.g.get(p[0], p[1], p[2]) === B.prism_crystal, 'the sight point is the stump of a spire');
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(MOBS.get('shardling')!.spawn!.some((s) => s.dim === 2 && s.where === 'surface'), 'the shardling comes up on the islands');
});
