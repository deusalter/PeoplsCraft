// Plan A.3 `pan` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILD_MAX, GEN } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, regionsNear, structAt } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'pan')!, V = STRUCTS.find((t) => t.key === 'village')!;

test('pan: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 60), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  let full = 0, clean = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o;
    ok(g.cl.biomeAt(x, z) === BIOME.beach, 'the origin is shore');
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dz)), cx = x + dx, cz = z + dz;
      if (ring === 4) ok(g.get(cx, g.top(cx, cz), cz) === B.sand, `sand at the top of the ring at ${dx},${dz}, not ${g.key(cx, g.top(cx, cz), cz)}`);
      if (ring === 3) {
        ok(g.get(cx, y, cz) === B.sandstone, `rim ${dx},${dz} is sandstone`);
        ok(g.get(cx, y + 1, cz) === 0, `air over the rim at ${dx},${dz}`);
      }
    }
    let near = false;
    regionsNear(V, x, z, 160, (rx, rz) => { const o = structAt(V, rx, rz, q.seed, g.cl, GEN); return (near = !!o && Math.hypot(o[0] - x, o[2] - z) <= 160); });
    let sand = 0, stone = 0, crust = 0, air = 0, over = 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const a = g.get(x + dx, y - 1, z + dz), b = g.get(x + dx, y, z + dz);
      if (a === B.sandstone) stone++; if (a === B.salt_crust) crust++; if (b === B.sand) sand++; if (b === 0) air++;
      for (let k = y + 1; k <= BUILD_MAX; k++) if (g.get(x + dx, k, z + dz) !== 0) over++;
    }
    ok(over === 0, 'nothing over the cut');
    if (near) { clean++; ok(crust === 25 && air === 25, `a clean pan: ${crust} crust, ${air} air`); }
    else { full++; ok(stone === 25 && sand === 25, `a full pan: ${stone} sandstone, ${sand} sand`); }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(full > all.length / 2 && clean >= 1, `${full} full, ${clean} clean`);
});
