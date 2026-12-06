// docs/rpg/DESIGN.md 11.2 After boss:8, units table: in the dusk tick, after boss:8, a raid begins at once unless a stone is
// held, in place of the roll; half again when a Spent Charge was left; whichever second the dusk falls in, the stones job
// never judges the dusk before the event job; nothing comes while one of the eight is up.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSSES } from '../../src/data/mobs';
import { altarUse, sitterBody, sitting } from '../../src/sim/stones';
import { altarOf, ask, charge, GROUND, sitRig, stoneRig } from './stoneslib';

const TICK = 1 / 72000;
/** Carry the clock of day 1 across 0.50, the dusk tick `off` ticks into a second; true when a raid began. */
function across(r: ReturnType<typeof stoneRig>, off = 30): boolean {
  while (r.sim.tick % 60 !== 0) r.run(1);
  r.sim.shared.clock = 1.5 - (off + 0.5) * TICK;
  r.run(120);
  return r.sim.shared.events.a === 'raid';
}

test('after boss:8 a raid begins at the dusk tick with nothing held, half again over a Spent Charge left', () => {
  const r = stoneRig({ flags: ['boss:8'], clock: 1.3 });
  r.join('a', 0.5);
  assert.equal(across(r), true, 'the dusk pack');
  const g = r.sim.shared.events.g;
  const q = stoneRig({ flags: ['boss:8'], clock: 1.3 });
  q.join('a', 0.5);
  q.sim.shared.spent = [{ n: 1, x: 5, y: 5, z: 5, day: 0 }];
  assert.equal(across(q), true);
  assert.equal(q.sim.shared.events.g, Math.round(g * 1.5), 'its goal half again');
  assert.equal(q.sim.shared.spent.length, 0);
});

test('whichever tick of the second dusk falls on, the pack is not lost to the stones job', () => {
  for (let off = 0; off < 60; off++) {
    const r = stoneRig({ flags: ['boss:8'], clock: 1.3 });
    r.join('a', 0.5);
    assert.equal(across(r, off), true, `dusk ${off} ticks into a second`);
  }
});

test('a held stone keeps the night clear: no pack and no roll', () => {
  const { r, a } = sitRig([1], { flags: ['boss:8'] });
  assert.equal(charge(r, a, 1, 'heartroot'), true);
  Object.defineProperty(r.sim, 'rnd', { value: () => 0.01, configurable: true });
  r.to(0.4995); r.run(60);
  assert.ok(r.sim.shared.clock % 1 > 0.5);
  assert.equal(r.sim.shared.events.a, null, 'no raid');
  assert.ok(r.sim.shared.night!.held!.length === 1 && r.sim.shared.night!.dusk, 'the hold stands and the dusk was judged');
});

test('while one of the eight is up, no pack comes that dusk', () => {
  const r = stoneRig({ flags: ['boss:8'], clock: 1.3 });
  const a = r.join('a', 0.5);
  a.modes.god = true;
  const m = r.sim.realms[0].mobs.spawn(BOSSES[0].key, 40.5, GROUND, 0.5)!;
  m.boss!.altar = [40, GROUND - 1, 0];
  assert.equal(across(r), false);
});

/** A charge of a heartroot on the first altar, as the `use` of a player with it in hand. */
function lay(r: ReturnType<typeof sitRig>['r'], a: ReturnType<typeof sitRig>['a']): boolean {
  const [x, y, z] = altarOf(r, 1);
  a.inv.slots[0] = { k: 'heartroot', n: 1 }; a.inv.sel = 0; a.inv.touch();
  return altarUse(r.sim, a, 1, x, y, z);
}

test('a charge sent in the dusk tick or at 0.55 is refused, the sitter has gone home and the raid begins', () => {
  for (const late of [false, true]) {
    const { r, a } = sitRig([1], { flags: ['boss:8'] });
    assert.equal(ask(r, a, 'smith', 1), true);
    r.to(0.4); r.second();
    assert.equal(sitting(r.sim, 'smith'), true, 'seated at the stone');
    r.to(0.4999);
    while (r.sim.shared.clock % 1 < 0.5) r.run(1);
    // the clock has passed 0.50: what arrives now is handled in the step whose event job runs the dusk tick
    if (late) { r.run(1); r.to(0.55); }
    const label = late ? 'at 0.55' : 'in the dusk tick';
    assert.equal(lay(r, a), false, `${label}: the charge is refused`);
    assert.equal(a.inv.count('heartroot'), 1, `${label}: the heartroot stays in hand`);
    if (!late) r.run(1);
    r.second();
    assert.equal(r.sim.shared.night?.held?.length ?? 0, 0, `${label}: nothing is held`);
    assert.equal(sitting(r.sim, 'smith'), false, `${label}: the sitter has gone home`);
    assert.equal(sitterBody(r.sim, 'smith'), null, `${label}: and his body is gone from the stone`);
    assert.equal(r.sim.shared.events.a, 'raid', `${label}: the raid begins`);
  }
});
