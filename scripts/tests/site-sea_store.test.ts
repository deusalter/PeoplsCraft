// K.1 for the Sunk Store (docs/rpg/DESIGN.md 9.3, 9.13), at 300 origins and more in worlds of version 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { checkStores } from './storesite';

test('sea_store: under the open sea, six rooms in their shell, the inner one fitted, the bed stone over the origin', () => {
  const { f, all } = checkStores('sea_store', 300, 30, (q, plan, ok) => {
    const [x, , z] = q.o, bed = q.g.cl.heightAt(x, z);
    ok(q.g.cl.biomeAt(x, z) === BIOME.ocean && bed <= SEA - 8, 'the origin lies under the open sea, 8 or more down');
    ok(plan.rooms.length === 6 && plan.rooms[0].y + plan.rooms[0].h === bed - 4, 'the first room\'s roof lies 4 under the bed');
    ok(q.g.get(x, bed + 1, z) === B.wardstone, 'one dressed stone on the bed over the origin');
    ok(plan.rooms[5].fitted && plan.rooms.filter((r) => r.fitted).length === 1, 'the inner room alone is fitted');
    ok(plan.halls.every((h) => h.y0 === plan.rooms[0].y + 1), 'the passages\' floors one higher than the rooms\'');
  });
  assert.ok(all.length >= 300, `${all.length} origins`);
  assert.equal(f.list.length, 0, f.report());
});
