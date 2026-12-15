// Benches as blocks (docs/rpg/DESIGN.md 3.2, 3.10): broken they give back iron and planks, the Sealed Bench nothing; what
// they take.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, BLOCKS } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { RECIPES } from '../../src/data/recipes';
import { breakBlock, useBlock } from '../../src/sim/actions';
import { benchAccepts, workCheck } from '../../src/sim/bench';
import { getTemperLevel, temperTierOf } from '../../src/sim/mastery';
import { crew } from './codexlib';

function broken(id: number, ent = false): Record<string, number> {
  const r = crew(), top = r.store.top;
  r.store.setBlock(4, top, 4, id);
  // a spent bench, its entity left as the last working left it
  if (ent) r.realm.setEnt(4, top, 4, 'bench', { s: [null, null, null, null], u: 0 });
  // broken by a player's hand, as in play
  breakBlock(r.sim, r.a, 4, top, 4, id);
  if (ent) assert.equal(r.realm.getEnt(4, top, 4), null, 'the entity goes with the block');
  const got: Record<string, number> = {};
  for (const d of r.realm.drops.list) if (d.active) got[d.it.k] = (got[d.it.k] ?? 0) + d.it.n;
  return got;
}
test('a Maruhar Bench broken gives 4 iron bars and 3 planks and no bench; the Sealed Bench gives nothing', () => {
  assert.deepEqual(broken(B.bench2, true), { iron_bar: 4, oak_planks: 3 });
  assert.deepEqual(broken(B.sealed_bench), {});
  assert.equal(ITEMS.has('sealed_bench'), false);
  assert.equal(BLOCKS[B.sealed_bench].use, 'bench3');
});
test('each bench is made of what breaking it gives back, round its remains', () => {
  for (const k of ['bench2', 'bench3', 'bench4', 'bench5']) {
    const r = RECIPES.find((q) => q.out === k)!, n: Record<string, number> = {};
    assert.ok(r && r.shape && r.key, k);
    for (const row of r.shape!) for (const c of row) if (c !== ' ') n[r.key![c]] = (n[r.key![c]] ?? 0) + 1;
    assert.deepEqual(n, { iron_bar: 4, '#planks': 3, [({ bench2: 'scorched_core', bench3: 'queen_spore', bench4: 'prism_heart', bench5: 'eclipse_ember' } as Record<string, string>)[k]]: 1 }, k);
  }
});
test('a Maruhar Bench refuses a Tala sword; old things are refused', () => {
  assert.equal(workCheck([{ k: 'noctrium_sword', n: 1 }, { k: 'noctrium_bar', n: 3 }, { k: 'coal', n: 1 }, null], 12, 5).why, 'rework.ui:too_hard');
  for (const k of ['long_pike', 'hunter_harness', 'stone_staff', 'cairn_edge']) assert.equal(benchAccepts(0, { k, n: 1 }), false, k);
  assert.equal(benchAccepts(0, { k: 'umbrite_sword', n: 1 }), true);
  assert.equal(benchAccepts(0, { k: 'iron_pickaxe', n: 1 }), false, 'tools are not reworked');
});
test('a Sealed Bench the generator laid is given its twelve workings at its first use, and opens', () => {
  const r = crew(), top = r.store.top;
  r.store.setBlock(2, top, 2, B.sealed_bench);
  assert.equal(r.realm.getEnt(2, top, 2), null);
  assert.ok(useBlock(r.sim, r.a, { x: 2, y: top, z: 2, nx: 0, ny: 1, nz: 0, id: B.sealed_bench }, 'bench3'));
  const e = r.realm.getEnt(2, top, 2);
  assert.equal(e?.kind, 'bench'); assert.equal(e?.data.u, 12);
  assert.equal(r.a.window?.mode, 'bench');
});
test('a weapon is tempered only at an open bench: the host refuses the message with no bench open, or one out of reach', () => {
  const r = crew(), top = r.store.top, p = r.a;
  const stock = (): void => {
    for (const [k, n] of temperTierOf(1)!.costs) assert.equal(p.inv.add({ k, n }), 0);
  };
  p.inv.slots[0] = { k: 'eclipse_cleaver', n: 1 };
  stock();
  const held = (): number => temperTierOf(1)!.costs.reduce((t, [k]) => t + p.inv.count(k), 0), before = held();
  // no window open: nothing is tempered and nothing is spent
  r.sim.handle(p, { t: 'temper', slot: 0 });
  assert.deepEqual([getTemperLevel(p.inv.slots[0]), held()], [0, before], 'no bench is open');
  // a workbench open is no bench
  r.store.setBlock(1, top, 2, B.workbench);
  assert.ok(useBlock(r.sim, p, { x: 1, y: top, z: 2, nx: 0, ny: 1, nz: 0, id: B.workbench }, 'workbench'));
  r.sim.handle(p, { t: 'temper', slot: 0 });
  assert.deepEqual([getTemperLevel(p.inv.slots[0]), held()], [0, before], 'a workbench is open, not a bench');
  // the bench open: tempered, and its cost spent
  r.store.setBlock(2, top, 2, B.sealed_bench);
  assert.ok(useBlock(r.sim, p, { x: 2, y: top, z: 2, nx: 0, ny: 1, nz: 0, id: B.sealed_bench }, 'bench3'));
  assert.equal(p.window?.mode, 'bench');
  r.sim.handle(p, { t: 'temper', slot: 0 });
  assert.deepEqual([getTemperLevel(p.inv.slots[0]), held()], [1, 0], 'at the open bench');
  // the bench gone from under the window: refused again
  stock(); for (const [k, n] of temperTierOf(2)!.costs) p.inv.add({ k, n });
  const lv = getTemperLevel(p.inv.slots[0]);
  r.store.setBlock(2, top, 2, 0);
  r.sim.handle(p, { t: 'temper', slot: 0 });
  assert.equal(getTemperLevel(p.inv.slots[0]), lv, 'the bench is gone');
});
