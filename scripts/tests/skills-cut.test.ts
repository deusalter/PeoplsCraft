// Cutting (docs/rpg/DESIGN.md 1.2, 1.11): Hard edge and Work hot. Through dressed stone is asserted in fitted.test.ts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, BLOCKS } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { breakTime, canHarvest } from '../../src/sim/rules';
import { forgeMul } from '../../src/sim/skills';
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
test('Work hot: a forge 4 strides off works 1.4 times as fast at rank 2, not 2.8 with b beside at rank 2 too', () => {
  const r = crew(), top = r.store.top;
  r.a.body.teleport(4.5, top, 0.5); r.b.body.teleport(4.5, top, 1.5);
  assert.equal(forgeMul(r.realm, 0, top, 0), 1);
  ranks(r.a, { k5: 2 });
  assert.ok(Math.abs(forgeMul(r.realm, 0, top, 0) - 1.4) < 1e-9);
  ranks(r.b, { k5: 2 });
  assert.ok(Math.abs(forgeMul(r.realm, 0, top, 0) - 1.4) < 1e-9);
});
