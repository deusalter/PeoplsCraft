// Cutting (docs/rpg/DESIGN.md 1.2, 1.11): Hard edge, Work hot, Listen at the rock and Quick setting. Through dressed stone is asserted in fitted.test.ts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, BLOCKS } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { breakTime, canHarvest } from '../../src/sim/rules';
import { forgeMul, placeCost, placeReach } from '../../src/sim/skills';
import { type ListenView, listenMarks } from '../../src/client/skillsight';
import { MOBS } from '../../src/data/mobs';
import type { MobView } from '../../src/render/mobView';
import { BlockClient } from '../../src/client/blocks';
import { crew } from './codexlib';
import { ranks } from './skillslib';

test('Hard edge: an iron pick breaks Jalit ore in four times the time, and still not Antar ore', () => {
  const r = crew(), a = r.a;
  a.inv.slots[0] = { k: 'iron_pickaxe', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv);
  assert.equal(canHarvest(B.cindrite_ore, a.inv, a.stats), false);
  ranks(a, { k6a: 1 });
  assert.equal(canHarvest(B.cindrite_ore, a.inv, a.stats), true);
  assert.equal(canHarvest(B.umbrite_ore, a.inv, a.stats), false);
  const speed = item('iron_pickaxe').tool!.speed * (1 + a.stats.d.mining);
  const want = (BLOCKS[B.cindrite_ore].hard * 1.5) / speed * 4;
  assert.ok(Math.abs(breakTime(B.cindrite_ore, a.inv, a.stats, a.modes, a.body) - want) < 1e-9);
});
test('Hard edge on the client: the break prompt asks the same of an iron pick at Jalit ore as the host does', () => {
  const r = crew(), a = r.a;
  a.inv.slots[0] = { k: 'iron_pickaxe', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv);
  const bc = new BlockClient({ me: { inv: a.inv, stats: a.stats, modes: a.modes } } as unknown as ConstructorParameters<typeof BlockClient>[0]);
  assert.equal(bc.harvests(B.cindrite_ore), false);
  ranks(a, { k6a: 1 });
  assert.equal(bc.harvests(B.cindrite_ore), canHarvest(B.cindrite_ore, a.inv, a.stats));
  assert.equal(bc.harvests(B.cindrite_ore), true);
});
test('Work hot: a forge 4 strides off works 1.4 times as fast at rank 2, not 2.8 with b beside at rank 2 too', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(4.5, top, 0.5); r.b.body.teleport(4.5, top, 1.5);
  assert.equal(forgeMul(r.realm, 0, top, 0), 1);
  ranks(r.a, { k5: 2 });
  assert.ok(Math.abs(forgeMul(r.realm, 0, top, 0) - 1.4) < 1e-9);
  ranks(r.b, { k5: 2 });
  assert.ok(Math.abs(forgeMul(r.realm, 0, top, 0) - 1.4) < 1e-9);
});
test('Listen at the rock: 2 s of sneaking with a pick marks the stone-eaters and nests within 24 for 6 s, through rock', () => {
  const r = crew(), a = r.a, top = r.store.top;
  r.store.setBlock(-10, top - 8, 0, B.brood_nest); r.store.setBlock(30, top - 8, 0, B.brood_nest);
  const gnawer = (x: number): MobView => ({ active: true, def: MOBS.get('stonegnawer')!, x, y: top - 8, z: 0.5, h: 0.6 } as unknown as MobView);
  const view = (now: number, sneaking = true, held = 'iron_pickaxe'): ListenView => ({ now, mobs: [gnawer(12.5), gnawer(40.5)], world: r.realm, x: 0.5, y: top, z: 0.5, sneaking, held, stats: a.stats });
  ranks(a, { k3a: 1 });
  assert.equal(listenMarks(view(0)).length, 0, 'sneaking has just begun');
  assert.equal(listenMarks(view(1900)).length, 0);
  let l: ReturnType<typeof listenMarks> = [];
  for (let t = 2000; t < 2100; t += 16) l = listenMarks(view(t));
  assert.deepEqual(l.map((k) => k.kind).sort(), ['gnawer', 'nest'], 'the near gnawer and the near nest, not the far ones');
  assert.equal(listenMarks(view(7900, false)).length, 2, 'held for 6 s after sneaking stops');
  assert.equal(listenMarks(view(8200, false)).length, 0);
  ranks(a, { k3a: 0 });
  for (let t = 10000; t < 13000; t += 100) assert.equal(listenMarks(view(t)).length, 0, 'not without the node');
  ranks(a, { k3a: 1 });
  for (let t = 20000; t < 23000; t += 100) assert.equal(listenMarks(view(t, true, 'iron_sword')).length, 0, 'not without a pick');
});
test('Quick setting: placing costs half the cadence and reaches 1.5 farther', () => {
  const r = crew(), a = r.a;
  assert.deepEqual([placeCost(a.stats), placeReach(a.stats)], [1, 0]);
  ranks(a, { k3b: 1 });
  assert.deepEqual([placeCost(a.stats), placeReach(a.stats)], [0.5, 1.5]);
});
