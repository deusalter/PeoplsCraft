// Plan A.3 `quarry` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILD_MAX, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, quarryAxes } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'quarry')!;

// worlds of version 2: from version 3 on a Quarry Store's cut opens the back face of some (site-quarry_store.test.ts)
test('quarry: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 60, 2), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, { d, p } = quarryAxes(x, z, g.cl);
    const at = (a: number, b: number): [number, number] => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
    ok(g.cl.biomeAt(x, z) === BIOME.crags && y >= SEA + 20, 'the origin is high crags');
    for (let a = 1; a <= 6; a++) for (let b = -3; b <= 3; b++) {
      const [cx, cz] = at(a, b);
      ok(g.get(cx, y, cz) === B.stone, `the floor at ${a},${b} is stone`);
      for (let k = y + 1; k <= BUILD_MAX; k++) {
        const id = g.get(cx, k, cz);
        if (a === 1 && b === 0 && k === y + 1) ok(id === B.rough_block, 'the half-dressed block at a 1, b 0');
        else if (id !== 0) { ok(false, `air over the floor at ${a},${k - y},${b}, not ${g.key(cx, k, cz)}`); break; }
      }
    }
    const faces: [number, number][] = [];
    for (let b = -4; b <= 4; b++) faces.push([7, b]);
    for (let a = 1; a <= 6; a++) faces.push([a, -4], [a, 4]);
    for (const [a, b] of faces) {
      const [cx, cz] = at(a, b), h = g.top(cx, cz);
      if (a === 7 && Math.abs(b) <= 3) ok(h >= y + 3, `the back face at ${b} stands three high`);
      for (let k = y + 1; k <= h; k++) if (g.get(cx, k, cz) !== B.stone) { ok(false, `the face at ${a},${b} is stone at ${k - y}, not ${g.key(cx, k, cz)}`); break; }
    }
    let rough = 0;
    for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) for (let k = 1; k < 250; k++) if (g.get(x + dx, k, z + dz) === B.rough_block) rough++;
    ok(rough === 1, `one half-dressed block within the radius, not ${rough}`);
  }
  assert.equal(f.list.length, 0, f.report());
});
