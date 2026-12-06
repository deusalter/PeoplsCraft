// K.1 for the Sealed Store of version 3 (docs/rpg/DESIGN.md 9.3, 9.13): the room before the last is fitted stone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hash01 } from '../../src/core/noise';
import { B } from '../../src/data/blocks';
import { checkStores } from './storesite';

test('dungeon at version 3: the fitted room before the last, the bench or a jar chest in it, a store chest in the last', () => {
  let benches = 0;
  const { f, all } = checkStores('dungeon', 300, 20, (q, plan, ok) => {
    const n = plan.rooms.length, fit = plan.rooms[n - 2];
    ok(fit.fitted && plan.rooms.filter((r) => r.fitted).length === 1, 'the room before the last is the one fitted');
    const cx = fit.x + 4, cz = fit.z + 4, bench = hash01(q.rx, 311, q.rz, q.seed) < 0.25;
    if (bench) { benches++; ok(q.g.get(cx, fit.y, cz) === B.sealed_bench, 'the Sealed Bench'); }
    else ok(plan.chests.some((c) => c[0] === cx && c[2] === cz && c[3].startsWith('sealed')), 'a store chest in the fitted room');
    ok(plan.chests.some((c) => c[3] === 'store'), 'the last room\'s chest is a store chest');
  });
  assert.ok(all.length >= 300 && benches > 0, `${all.length} origins, ${benches} benches`);
  assert.equal(f.list.length, 0, f.report());
});
