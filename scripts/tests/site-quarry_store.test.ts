// K.1 for the Quarry Store (docs/rpg/DESIGN.md 9.3, 9.13), at 300 origins and more in worlds of version 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { quarryAxes } from '../../src/world/gen/structures';
import { checkStores } from './storesite';

test('quarry_store: the cut starts at the back face\'s middle cell and runs dark to two rooms, the housing room fitted', () => {
  const { f, all } = checkStores('quarry_store', 300, 60, (q, plan, ok) => {
    const [x, y, z] = q.o, g = q.g, { d, p } = quarryAxes(x, z, g.cl);
    const at = (a: number, b: number): [number, number] => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
    const [fx, fz] = at(7, 0);
    ok(g.get(fx, y + 1, fz) === 0 && g.get(fx, y + 2, fz) === 0, 'the cut opens the back face\'s middle cell');
    for (let a = 8; a <= 39; a++) for (let b = -1; b <= 1; b++) for (let k = 1; k <= 3; k++) { const [cx, cz] = at(a, b); if (g.get(cx, y + k, cz) !== 0) { ok(false, `the cut is open at ${a},${b},${k}: ${g.key(cx, y + k, cz)}`); break; } }
    ok(plan.rooms.length === 2 && plan.rooms[1].fitted && !plan.rooms[0].fitted, 'two rooms, the housing room fitted');
    let lit = 0;
    for (let a = 7; a <= 40; a++) for (let b = -2; b <= 2; b++) for (let k = 0; k <= 4; k++) { const [cx, cz] = at(a, b); if (g.get(cx, y + k, cz) === B.torch || g.get(cx, y + k, cz) === B.lantern) lit++; }
    ok(lit === 0, 'the cut is unlit');
  });
  assert.ok(all.length >= 300, `${all.length} origins`);
  assert.equal(f.list.length, 0, f.report());
});
