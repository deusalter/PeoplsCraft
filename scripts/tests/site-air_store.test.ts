// K.1 for the Hung Store (docs/rpg/DESIGN.md 9.3, 9.13), at 300 origins and more in worlds of version 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { skyColumn } from '../../src/world/gen/sky';
import { checkStores } from './storesite';

test('air_store: far from any island, two rooms on a disc of island rock, the inner one fitted', () => {
  const { f, all } = checkStores('air_store', 300, 30, (q, plan, ok) => {
    const [x, y, z] = q.o, g = q.g;
    for (let dz = -16; dz <= 16; dz += 4) for (let dx = -16; dx <= 16; dx += 4) ok(skyColumn(q.seed, x + dx, z + dz).top < 0, `no island top at ${dx},${dz}`);
    ok(g.get(x, y, z + 9) === B.skyturf, 'island turf on the disc');
    ok(plan.rooms.length === 2 && plan.rooms[1].fitted, 'the inner room fitted');
  });
  assert.ok(all.length >= 300, `${all.length} origins`);
  assert.equal(f.list.length, 0, f.report());
});
