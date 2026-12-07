// docs/rpg/DESIGN.md 7.2, 7.10: what draws near the beds raises the chance that dusk brings a raid, from the dusk raids'
// own condition (boss:1, or two townsfolk housed): min(0.7, 0.22 + 0.04 D), D the sources within 64 of a bed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { countDraw, turnLine } from '../../src/sim/turn';
import { tx } from '../../src/core/text';
import { GROUND, type StoneRig, stoneRig } from './stoneslib';

const Y = GROUND;
/** Run the dusk with the roll's draw fixed at `v`: whether a raid began. */
function dusk(r: StoneRig, v: number): boolean {
  const sim = r.sim;
  // not a dark night: day 2
  sim.shared.clock = 2.4995;
  r.run(5);
  Object.defineProperty(sim, 'rnd', { value: () => v, configurable: true });
  r.run(60);
  return sim.shared.events.a === 'raid';
}
/** A bed of a player at (0, 0) and the sources round it: a gate frame, two forges of remains, a chest of Vanahar Remains. */
function four(r: StoneRig, dx = 0): void {
  r.sim.shared.gates.push({ kind: 1, dim: 0, x: 20 + dx, y: Y, z: 0, alongX: true });
  r.ground.setBlock(-20 - dx, Y, 4, B.emberforge); r.ground.setBlock(-20 - dx, Y, 8, B.voidkiln);
  r.ground.setBlock(5 + dx, Y, 30, B.chest); r.ground.setEnt(5 + dx, Y, 30, 'chest', { s: [{ k: 'heartroot', n: 3 }, ...new Array(26).fill(null)] });
}
function bedAt(r: StoneRig, id: string, x: number, z: number): void {
  const p = r.join(id, x + 3, z);
  r.ground.setBlock(x, Y, z, B.bedroll); p.bed = [x, Y, z];
}

test('with boss:1 and nothing near the beds the roll is 0.22', () => {
  const r = stoneRig({ flags: ['boss:1'] });
  bedAt(r, 'a', 0, 0);
  assert.equal(countDraw(r.sim), 0);
  assert.equal(dusk(r, 0.21), true, '0.21 under 0.22: a raid');
  const q = stoneRig({ flags: ['boss:1'] });
  bedAt(q, 'a', 0, 0);
  assert.equal(dusk(q, 0.23), false, '0.23: none');
});

test('two townsfolk housed and no kill: the draw counts from the dusk raids\' own condition', () => {
  const homes = [{ x: 2, y: Y, z: 2, npc: 'wayfinder' }, { x: 6, y: Y, z: 2, npc: 'smith' }];
  const r = stoneRig({ homes });
  r.join('a', 0, 0); four(r);
  assert.equal(countDraw(r.sim), 4, 'a gate frame, two forges of remains and a chest of great remains');
  assert.equal(dusk(r, 0.37), true, '0.22 + 0.16 = 0.38');
  const q = stoneRig({ homes });
  q.join('a', 0, 0); four(q);
  assert.equal(dusk(q, 0.39), false);
  const one = stoneRig({ homes: [homes[0]] });
  one.join('a', 0, 0); four(one);
  assert.equal(dusk(one, 0), false, 'one townsperson housed and no kill: no raid is rolled whatever the sources');
});

test('the sources near a player\'s bed, benches, the cap and the reach', () => {
  const r = stoneRig({ flags: ['boss:1'] });
  bedAt(r, 'a', 0, 0); four(r);
  assert.equal(countDraw(r.sim), 4, 'with boss:1 the same four: 0.38');
  r.ground.setBlock(0, Y, -30, B.bench2); r.ground.setEnt(0, Y, -30, 'bench', { s: [null, null, null, null], u: 12 });
  assert.equal(countDraw(r.sim), 6, 'a Maruhar Bench with workings left adds 2 (0.08)');
  r.ground.getEnt(0, Y, -30)!.data.u = 0;
  assert.equal(countDraw(r.sim), 4, 'a spent one nothing');
  for (let i = 0; i < 16; i++) r.ground.setBlock(-40 + i * 4, Y, -50, B.eclipse_forge);
  assert.equal(countDraw(r.sim), 12, 'twenty sources count 12');
  assert.equal(Math.min(0.7, 0.22 + 0.04 * countDraw(r.sim)), 0.7, 'and the chance is 0.7');
  const far = stoneRig({ flags: ['boss:1'] });
  bedAt(far, 'a', 0, 0); four(far, 70);
  far.sim.shared.gates[0].x = 90;
  assert.equal(countDraw(far.sim), 0, 'sources 70 strides from every bed are not counted');
});

test('the first dusk with three or more sources opens What Draws, and the wayfinder says so', () => {
  const r = stoneRig({ flags: ['boss:1'], homes: [{ x: 4, y: Y, z: 4, npc: 'wayfinder' }] });
  bedAt(r, 'a', 0, 0); four(r);
  dusk(r, 0.99);
  assert.ok(r.sim.flags.has('cx:ground:draw.seen'), 'the codex subject is open');
  r.sim.shared.clock = 3.2;
  assert.equal(turnLine(r.sim, 'wayfinder'), 'folk.draw:wayfinder', 'the next morning, at his shop');
  assert.equal(turnLine(r.sim, 'wayfinder'), null, 'once a day');
});

test('three chests of great remains and no forge or gate: the wayfinder speaks of the draw and names neither', () => {
  const r = stoneRig({ flags: ['boss:1'], homes: [{ x: 4, y: Y, z: 4, npc: 'wayfinder' }] });
  bedAt(r, 'a', 0, 0);
  for (let i = 0; i < 3; i++) { r.ground.setBlock(5 + i * 3, Y, 30, B.chest); r.ground.setEnt(5 + i * 3, Y, 30, 'chest', { s: [{ k: 'heartroot', n: 1 }, ...new Array(26).fill(null)] }); }
  assert.equal(countDraw(r.sim), 3, 'three sources, none a forge or a gate');
  dusk(r, 0.99);
  r.sim.shared.clock = 3.2;
  const key = turnLine(r.sim, 'wayfinder');
  assert.equal(key, 'folk.draw:wayfinder');
  assert.doesNotMatch(tx(key!), /forge|gate|bench/i, 'the line names no kind of source, since any of them may be what draws');
});
