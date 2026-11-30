// Plan A.3 `crossing` and its row of K.1: every assertion its lines make, at 300 origins and more, on the ground the
// real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, crossingLine, iceAt, sightRows } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'crossing')!;

test('crossing: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300), f = new Faults();
  const seeds = new Set(all.map((q) => q.seed));
  assert.ok(all.length >= 300 && seeds.size >= 8, `${all.length} origins over ${seeds.size} seeds`);
  let long = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, cl = g.cl, l = crossingLine(q.rx, q.rz, q.seed, cl, GEN)!;
    ok(!!l, 'a line');
    if (!l) continue;
    ok(cl.heightAt(l.shore[0], l.shore[1]) >= SEA, 'the shore end is at the waterline or above');
    for (let k = 1; l.shore[0] + l.dx * k !== l.x || l.shore[1] + l.dz * k !== l.z; k++) {
      const x = l.shore[0] + l.dx * k, z = l.shore[1] + l.dz * k;
      ok(k < 48 && cl.heightAt(x, z) < SEA && cl.biomeAt(x, z) !== BIOME.ocean, 'shallows of the shore between the shore end and the first stone');
      if (k >= 48) break;
    }
    ok(l.last >= 4 && l.last % 2 === 0, 'at least three stones');
    ok(Math.max(Math.abs(l.x + l.dx * l.last - q.o[0]), Math.abs(l.z + l.dz * l.last - q.o[2])) <= T.reach!, 'inside the reach');
    if (l.last >= 2 * 30) long++;
    for (let i = 0; i <= l.last; i++) {
      const x = l.x + l.dx * i, z = l.z + l.dz * i, at = `column ${i} (${x},${z})`;
      ok(cl.biomeAt(x, z) === BIOME.ocean && cl.heightAt(x, z) < SEA, at + ' is ocean with its ground below the waterline');
      for (let y = 1; y < 250; y++) if (g.get(x, y, z) === B.wardstone) ok(y === SEA || (i === l.last && y === SEA + 1), `${at} has a stone at ${y}`);
      if (i % 2 === 0) {
        ok(g.get(x, SEA, z) === B.wardstone, `${at}: a stone at the waterline, not ${g.key(x, SEA, z)}`);
        if (i < l.last) ok(g.get(x, SEA + 1, z) === 0, `${at}: air over the stone`);
      } else {
        ok(g.get(x, SEA, z) === B.water && !iceAt(cl, x, z, q.seed), `${at}: open water in the gap, not ${g.key(x, SEA, z)}`);
        ok(g.get(x, SEA + 1, z) === 0, `${at}: air over the gap`);
      }
    }
    const ex = l.x + l.dx * l.last, ez = l.z + l.dz * l.last;
    ok(g.get(ex, SEA + 1, ez) === B.wardstone && g.get(ex, SEA + 2, ez) === 0, 'the last stone carries a second, with air over it');
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(long > 0, 'some lines run to thirty stones and more');
});

test('crossing: the sight point is the first stone, in worlds of version 2 on', () => {
  assert.ok(sightRows(0, GEN).includes(T) && !sightRows(0, 1).includes(T));
  const q = originsOf(T, 8, 8, 6)[0], l = crossingLine(q.rx, q.rz, q.seed, q.g.cl, GEN)!;
  assert.deepEqual(T.sight!.point!(q.o, q.g.cl, q.seed, GEN), [l.x, SEA, l.z]);
});
