// K.1 for the Mud Store (docs/rpg/DESIGN.md 9.3, 9.13), at 300 origins and more in worlds of version 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { checkStores } from './storesite';

test('mud_store: under a swamp, four rooms going down in fitted stone, the cap under its ring, the elder\'s room last', () => {
  const { f, all } = checkStores('mud_store', 300, 60, (q, plan, ok) => {
    const [x, , z] = q.o, g = q.g, h = g.cl.heightAt(x, z);
    ok(g.cl.biomeAt(x, z) === BIOME.swamp && h > SEA, 'the origin is swamp over the sea');
    ok(g.get(x, h - 1, z) === B.fitted_stone, 'the fitted cap at ground - 1');
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) ok(g.get(x + dx, h, z + dz) === B.wardstone, `the ring stone at ${dx},${dz}`);
    for (let y = h - 2; y >= plan.rooms[0].y + plan.rooms[0].h; y--) ok(g.get(x, y, z) === 0, `the shaft is open at ${y - h}`);
    plan.rooms.forEach((r, i) => {
      ok(i === 0 || r.y === plan.rooms[i - 1].y - 3, `room ${i} lies 3 under the last`);
      ok(g.get(r.x + 1, r.y, r.z + 1) === B.mud && g.get(r.x + 1, r.y + 1, r.z + 1) === B.mud, `room ${i} is two deep in mud`);
    });
    ok(!!plan.elder && plan.elder[1] === plan.rooms[3].y + 3, 'the elder\'s site on the deepest mud of the last room');
    ok(plan.nests.length === 4, 'a nest in every room');
  });
  assert.ok(all.length >= 300, `${all.length} origins`);
  assert.equal(f.list.length, 0, f.report());
});
