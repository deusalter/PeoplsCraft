// trySummon with every creature slot of the realm taken: the offering must not be lost.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEMS } from '../../src/data/items';
import { trySummon } from '../../src/sim/actions';
import { POOL } from '../../src/sim/mobs';
import { crew } from './codexlib';

test('a summoning offering is kept when the creature pool is full', () => {
  const r = crew(), top = r.store.top, mobs = r.realm.mobs;
  const bait = [...ITEMS.values()].find((q) => q.use === 'summon1')!;
  r.a.body.teleport(0.5, top, 3.5);
  r.a.inv.slots[r.a.inv.sel] = { k: bait.key, n: 1 };
  for (let i = 0; i < POOL; i++) assert.ok(mobs.spawn('woolback', 40 + (i % 20), top + 1, 40 + Math.floor(i / 20)), 'filled slot ' + i);
  assert.equal(mobs.spawn('woolback', 0, top + 1, 0), null, 'the pool is full');
  trySummon(r.sim, r.a, 1, 0, top - 1, 0);
  assert.equal(mobs.boss(), null, 'no animal came');
  assert.deepEqual(r.a.inv.held(), { k: bait.key, n: 1 }, 'the offering is still in the hand');
});
