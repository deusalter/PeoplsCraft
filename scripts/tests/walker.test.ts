// Plan C row 18: a householder on the road, met in a village at dusk. On the real generator's ground: at dusk it sits
// beside the well; after nightfall it is inside the nearest house that passes the room check, at its hearthstone, with
// the door shut; while it sits there no hostile creature comes up within 28 strides of that house, and with a raid
// on they do. It does not come where a townsperson of the crew is housed within 64 strides, and is gone at dawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx, txLines } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { onTalk } from '../../src/sim/actions';
import { trySpawn } from '../../src/sim/spawn';
import { DUSK } from '../../src/sim/walker';
import { STRUCTS, locate, villageHouses } from '../../src/world/gen/structures';
import { crew } from './codexlib';

const SEED = 188687617;

function village(): { r: ReturnType<typeof crew>; v: NonNullable<ReturnType<typeof villageHouses>> } {
  const r = crew({ real: true, seed: SEED, clock: DUSK + 0.005, flags: ['started'] });
  const o = locate('village', 0, 0, SEED, r.sim.climate, r.sim.gen)!;
  const cell = STRUCTS.find((t) => t.key === 'village')!.cell * 16;
  const v = villageHouses(Math.floor(o[0] / cell), Math.floor(o[2] / cell), SEED, r.sim.climate, r.sim.gen)!;
  for (const p of [r.a, r.b]) p.body.teleport(v.x + 0.5, v.y + 2, v.z + 6.5);
  r.sim.realms[0].mobs.hostileCap = 40;
  return { r, v };
}
const walker = (r: ReturnType<typeof crew>) => r.realm.mobs.list.find((m) => m.active && m.def.key === 'n_walker') ?? null;

test('at dusk it sits beside the well, at night at the hearthstone of a house that passes the room check, with the door shut; gone at dawn', () => {
  const { r, v } = village();
  r.sim.walkers.tick();
  const m = walker(r);
  assert.ok(m, 'one is present at dusk');
  assert.ok(Math.abs(m!.x - v.x) <= 4 && Math.abs(m!.z - v.z) <= 4, `beside the well (${m!.x - v.x}, ${m!.z - v.z})`);
  r.sim.walkers.tick();
  assert.equal(r.realm.mobs.list.filter((q) => q.active && q.def.key === 'n_walker').length, 1, 'only one');
  r.sim.shared.clock = Math.floor(r.sim.shared.clock) + 0.6;
  r.sim.walkers.tick();
  const h = v.houses.find((q) => Math.floor(m!.x) === q.hearth[0] && Math.floor(m!.z) === q.hearth[2]);
  assert.ok(h, 'at the hearthstone of a house');
  assert.equal(r.realm.getBlock(h!.hearth[0], h!.hearth[1], h!.hearth[2]), B.wardstone);
  assert.equal(r.sim.npcs.check(h!.hearth[0], h!.hearth[1] + 1, h!.hearth[2]), null, 'a room that passes the check');
  assert.deepEqual(r.sim.walkers.zones(), [h!.hearth]);
  r.sim.shared.clock = Math.floor(r.sim.shared.clock) + 1.2;
  r.sim.walkers.tick();
  assert.ok(!m!.active && !walker(r), 'gone at dawn');
});

test('no hostile creature comes up within 28 strides of the house it holds, for 2,000 steps of night; with a raid on, they do', () => {
  const near = (raid: boolean): number => {
    const { r } = village();
    r.sim.shared.clock = Math.floor(r.sim.shared.clock) + 0.6;
    r.sim.walkers.tick();
    const [hx, , hz] = r.sim.walkers.zones()[0];
    if (raid) r.sim.shared.events.a = 'raid';
    let n = 0;
    for (let i = 0; i < 2000; i++) {
      for (const p of [r.a, r.b]) trySpawn(r.realm, p);
      for (const q of r.realm.mobs.list) if (q.active && q.def.hostile) { if (Math.hypot(q.x - hx, q.z - hz) < 28) n++; r.realm.mobs.remove(q); }
    }
    return n;
  };
  assert.equal(near(false), 0, 'held');
  assert.ok(near(true) > 0, 'a raid crosses it');
});

test('none comes where a townsperson of the crew is housed within 64 strides, and it says a line of the hour when spoken to', () => {
  const { r, v } = village();
  r.sim.shared.homes.push({ x: v.x + 20, y: v.y, z: v.z, npc: 'wayfinder' });
  r.sim.walkers.tick();
  assert.ok(!walker(r));
  r.sim.shared.homes.length = 0;
  r.sim.walkers.tick();
  const m = walker(r)!;
  r.a.body.teleport(m.x + 1, m.y, m.z);
  assert.ok(onTalk(r.sim, r.a, { t: 'talk', id: m.id }));
  const said = r.ev.filter(([, e]) => e[0] === 't').map(([, e]) => e[1]);
  assert.ok(said.some((s) => txLines('walker.say:dusk').includes(s as string)), 'a dusk line');
  assert.ok(tx('prompt:talk', { name: m.def.name }).includes('Householder'));
});

// walker.say:dusk is said whenever no event runs: at dusk at the well, at night at the hearthstone, and at night at the
// well where no house passes. Each line has to be true in all three.
test('the lines it says when no event runs are true at the well and at the hearthstone, with a house or without', () => {
  const { r, v } = village();
  r.sim.shared.clock = Math.floor(r.sim.shared.clock) + 0.6;
  r.sim.walkers.tick();
  const m = walker(r)!;
  assert.ok(v.houses.some((h) => Math.floor(m.x) === h.hearth[0] && Math.floor(m.z) === h.hearth[2]), 'at night at a hearthstone');
  for (const l of txLines('walker.say:dusk')) {
    assert.doesNotMatch(l, /until dark|by day|reach by dusk/i, l);
    if (/\b(house|stone)\b/.test(l) && !/\b(roof|crate)\b/.test(l)) assert.match(l, /\bif\b|house I hold/, `a house only where one passes: ${l}`);
  }
});
