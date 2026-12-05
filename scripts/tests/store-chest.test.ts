// Store chests (docs/rpg/DESIGN.md 9.5, 9.13): a share for each opener, one jar and the lees for the first.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { LOOT } from '../../src/data/loot';
import { breakBlock, onUse } from '../../src/sim/actions';
import { INV_SIZE } from '../../src/sim/inventory';
import { toRecord } from '../../src/sim/player';
import { chestHeld } from '../../src/sim/stores';
import { GROUND, hold, rig } from './storelib';

const X = 1, Y = GROUND, Z = 0;
function chest(loot: string) {
  const r = rig(), a = r.join('a', 0.5, GROUND, 0.5), b = r.join('b', 2.5, GROUND, 0.5);
  r.store.setBlock(X, Y, Z, B.chest);
  r.store.setEnt(X, Y, Z, 'chest', { loot, s: null });
  return { ...r, a, b };
}
const count = (p: { inv: { slots: ({ k: string; n: number } | null)[] } }): number => p.inv.slots.reduce((n, s) => n + (s ? s.n : 0), 0);
const has = (p: { inv: { slots: ({ k: string } | null)[] } }, k: string): boolean => p.inv.slots.some((s) => s?.k === k);

test('two players open a version 3 jar chest: each a roll of small pieces, the first alone the jar and the coins, once each', () => {
  const r = chest('+sealed_jar'), { sim, a, b, store } = r;
  assert.equal(onUse(sim, b, { t: 'use', seq: 1, x: X, y: Y, z: Z, id: B.chest }), true);
  assert.ok(has(b, 'lees_jar'), 'the first opener has the Sealed Jar');
  const [lo, hi] = LOOT.sealed.coins;
  assert.ok(b.inv.coins >= lo && b.inv.coins <= hi, `and the lees: ${b.inv.coins}`);
  assert.ok(count(b) > 1, 'and small pieces');
  assert.equal(onUse(sim, a, { t: 'use', seq: 1, x: X, y: Y, z: Z, id: B.chest }), true);
  assert.ok(!has(a, 'lees_jar'), 'no second jar');
  assert.equal(a.inv.coins, 0, 'no second lees');
  assert.ok(count(a) >= LOOT.sealed.rolls[0], `a roll of its own: ${count(a)}`);
  assert.ok(r.toasts(a).some((t) => /jar is gone/.test(t)), 'told the jar is gone');
  const e = store.getEnt(X, Y, Z)!;
  assert.deepEqual(e.data.took, ['b', 'a']);
  assert.equal(e.data.one, 0);
  const before = count(a);
  onUse(sim, a, { t: 'use', seq: 2, x: X, y: Y, z: Z, id: B.chest });
  assert.equal(count(a), before, 'a second open gives nothing');
  assert.ok(e.data.s.every((s: unknown) => s === null), 'it opens as an empty chest for storage');
});

test('a full pack sends the overflow to mail', () => {
  const r = chest('+sealed');
  for (let i = 0; i < INV_SIZE; i++) r.a.inv.slots[i] = { k: 'dirt', n: 64 };
  onUse(r.sim, r.a, { t: 'use', seq: 1, x: X, y: Y, z: Z, id: B.chest });
  assert.ok(r.a.mail.length >= LOOT.sealed.rolls[0], `${r.a.mail.length} stacks in mail`);
});

test('the chest refuses to break while its shares are open; the share and the id stand in one step', () => {
  const r = chest('+store'), { sim, a, store } = r;
  assert.equal(chestHeld(store.getEnt(X, Y, Z)), true, 'held before its first open');
  hold(a, 'iron_axe');
  assert.equal(breakBlock(sim, a, X, Y, Z, B.chest), false);
  assert.equal(store.getBlock(X, Y, Z), B.chest);
  const touched = store.touched;
  onUse(sim, a, { t: 'use', seq: 1, x: X, y: Y, z: Z, id: B.chest });
  // what a save made in this same step holds: the share in the record and the id in the chunk's entity
  const rec = JSON.stringify(toRecord(a, 0).inv), e = store.getEnt(X, Y, Z)!;
  assert.ok(a.inv.slots.some((s) => s && rec.includes(`"${s.k}"`)), 'the share in the player record');
  assert.ok(rec.includes(String(a.inv.coins)) && a.inv.coins > 0, 'the lees in the player record');
  assert.deepEqual(e.data.took, ['a'], 'the id in took');
  assert.ok(store.touched > touched, 'the chunk is marked to be saved in that step');
  assert.equal(chestHeld(e), true, 'still held after it');
  assert.equal(breakBlock(sim, a, X, Y, Z, B.chest), false);
  assert.equal(Object.keys(sim.shared.stores ?? {}).length, 0, 'a chest of no plan opens no store');
});

test('an old chest (no per) keeps the single roll of today', () => {
  const r = chest('dungeon'), { sim, a, b, store } = r;
  assert.equal(chestHeld(store.getEnt(X, Y, Z)), false);
  onUse(sim, a, { t: 'use', seq: 1, x: X, y: Y, z: Z, id: B.chest });
  const e = store.getEnt(X, Y, Z)!;
  assert.equal(e.data.per, undefined);
  assert.ok(e.data.s.some((s: unknown) => s), 'rolled into the chest, once');
  assert.equal(count(a), 0, 'nothing put into a pack');
  const n = e.data.s.filter((s: unknown) => s).length;
  onUse(sim, b, { t: 'use', seq: 1, x: X, y: Y, z: Z, id: B.chest });
  assert.equal(e.data.s.filter((s: unknown) => s).length, n, 'no second roll');
});
