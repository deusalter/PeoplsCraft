// docs/rpg/DESIGN.md 11.2, 11.5, 11.10: the sit ask is refused unless every check holds; at 0.40 the sitter stands at the
// altar; not charged by dusk, they go home in the dusk tick; their own guest bed's ward does not hold while they sit.
import assert from 'node:assert/strict';
import test from 'node:test';
import { NPCS } from '../../src/data/npcs';
import { sitterBody, sitting } from '../../src/sim/stones';
import { altarOf, ask, sitRig } from './stoneslib';

test('every refusal of the sit ask', () => {
  const { r, a } = sitRig([1], { npcs: ['smith', 'tinker'] });
  const [x, , z] = altarOf(r, 1);
  r.to(0.41);
  assert.equal(ask(r, a, 'smith', 1), false, 'at 0.41, the evening: refused');
  r.to(0.01);
  assert.equal(ask(r, a, 'smith', 1), false, 'before the day: refused');
  r.to(0.3);
  r.sim.delFlag('notch:h.4');
  assert.equal(ask(r, a, 'smith', 1), false, 'without notch 4');
  r.sim.addFlag('notch:h.4');
  assert.equal(ask(r, a, 'smith', 2), false, 'a stone whose animal the crew has not killed');
  assert.equal(ask(r, a, 'smith', 1, { x: x + 40 }), false, 'a point the seed has no altar of that kind within 16 of');
  assert.equal(ask(r, a, 'smith', 1, { npcIndex: NPCS.findIndex((q) => q.key === 'tinker') }), false, 'a shop open on another townsperson');
  assert.equal(ask(r, a, 'apothecary', 1), false, 'a townsperson who is not housed');
  a.window = { mode: 'shop', npc: 'deserter', mob: 0, sold: [] } as typeof a.window;
  assert.equal(ask(r, a, 'deserter', 1), false, 'the Deserter');
  a.window = null;
  const far = sitRig([1]);
  far.r.sim.shared.homes[0].x += 1200;
  assert.equal(ask(far.r, far.a, 'smith', 1), false, 'an altar more than 1000 strides from the bed');
  assert.equal(ask(r, a, 'smith', 1), true, 'by day, with everything: the smith will sit');
  assert.equal(ask(r, a, 'smith', 1), false, 'one stone a night for each townsperson');
  assert.equal(ask(r, a, 'tinker', 1), false, 'one sitter a stone');
  assert.deepEqual(r.sim.shared.night!.sit!.map((s) => [s.npc, s.n, s.x, s.z]), [['smith', 1, x, z]]);
  assert.ok(r.said(a).includes('folk.sit:smith.asked') || r.said(a).some((l) => l.includes('altar')), 'the smith answers');
});

test('at 0.40 the sitter stands at the altar; not charged by dusk, they go home in the dusk tick', () => {
  const { r, a } = sitRig([1]);
  const [x, y, z] = altarOf(r, 1), home = r.sim.shared.homes[0];
  assert.equal(ask(r, a, 'smith', 1), true);
  r.to(0.39); r.second();
  assert.equal(sitterBody(r.sim, 'smith'), null, 'not before the evening');
  r.to(0.4); r.second();
  const b = sitterBody(r.sim, 'smith');
  assert.ok(b && Math.hypot(b.x - x - 0.5, b.z - z - 0.5) < 3 && Math.abs(b.y - y) < 3, 'the smith stands beside the altar');
  assert.equal(b!.maxHp, 250, 'with the townsfolk\'s life');
  assert.equal(sitting(r.sim, 'smith'), true);
  assert.ok(!r.sim.realms[0].mobs.safeZones.some((h) => h[0] === home.x && h[2] === home.z), 'the smith\'s own guest bed does not hold tonight');
  r.run(120);
  assert.equal(r.sim.realms[0].mobs.list.filter((m) => m.active && m.def.key === 'n_smith').length, 1, 'one body, at the stone');
  r.to(0.4999);
  while (r.sim.shared.clock % 1 < 0.5) { r.run(1); assert.equal(sitting(r.sim, 'smith'), true, 'seated until dusk'); }
  // the clock has passed 0.50: the next step's event job runs the dusk tick
  r.run(1);
  assert.equal(sitting(r.sim, 'smith'), false, 'gone home in the dusk tick');
  assert.equal(sitterBody(r.sim, 'smith'), null, 'the body at the stone is taken away');
  r.run(130);
  assert.ok(r.sim.realms[0].mobs.safeZones.some((h) => h[0] === home.x && h[2] === home.z), 'the hearth holds again');
  assert.ok(r.sim.realms[0].mobs.list.some((m) => m.active && m.def.key === 'n_smith' && Math.hypot(m.x - home.x, m.z - home.z) < 4), 'and the smith is home');
});
