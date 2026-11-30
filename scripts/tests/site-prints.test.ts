// Plan A.3 `prints` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { STRUCTS, printsLine } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'prints')!;

test('prints: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 60), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  let diagonal = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, , z] = q.o, { d, count } = printsLine(x, z, q.seed);
    if (d[0] && d[1]) diagonal++;
    const printAt = (cx: number, cz: number): number => { const h = g.top(cx, cz); for (let y = h - 3; y <= h + 3; y++) if (g.get(cx, y, cz) === B.snow_prints) return y; return -1; };
    const on = new Set<string>();
    let last = -1;
    for (let i = 0; i < count; i++) {
      const cx = x + d[0] * i, cz = z + d[1] * i, h = g.top(cx, cz), y = printAt(cx, cz);
      on.add(cx + ',' + cz);
      if (i < 3) ok(y === h + 1 && g.get(cx, h, cz) === B.snowy_grass, `print ${i} over snowy grass`);
      if (y >= 0) {
        last = i;
        ok(i <= 12, 'no print past twelve steps');
        ok(g.get(cx, y - 1, cz) === B.snowy_grass || g.get(cx, y - 1, cz) === B.snow, `print ${i} stands on snow, not ${g.key(cx, y - 1, cz)}`);
      }
    }
    ok(printAt(x - d[0], z - d[1]) < 0, 'no print one step behind the first');
    ok(printAt(x + d[0] * (last + 1), z + d[1] * (last + 1)) < 0, 'no print one step past the last');
    for (let dz = -19; dz <= 19; dz++) for (let dx = -19; dx <= 19; dx++) {
      if (dx * dx + dz * dz > 19 * 19 || on.has(x + dx + ',' + (z + dz))) continue;
      ok(printAt(x + dx, z + dz) < 0, `no print off the line at ${dx},${dz}`);
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(diagonal > 0 && diagonal < all.length, 'lines along the four directions and between them');
});
