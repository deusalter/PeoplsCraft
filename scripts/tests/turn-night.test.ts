// docs/rpg/DESIGN.md 7.2, 7.10: a night with nobody of the crew on the living ground at dusk is unsupplied (from boss:3):
// the homes' wards do not hold, householders lose 3 standing each. From boss:7 the dark night's dusk roll can give a raid,
// and the deep kind still comes up during it.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { SimPlayer } from '../../src/sim/player';
import { trySpawn } from '../../src/sim/spawn';
import { eventOn, turnLine, unsupplied } from '../../src/sim/turn';
import { wards } from '../../src/sim/turned';
import { GROUND, type StoneRig, stoneRig } from './stoneslib';

const Y = GROUND;
const homes = (): { x: number; y: number; z: number; npc: string | null }[] => [{ x: 10, y: Y, z: 10, npc: 'wayfinder' }, { x: 16, y: Y, z: 10, npc: 'smith' }];
function below(r: StoneRig, p: SimPlayer): void {
  const r0 = r.sim.realms[0].players;
  r0.splice(r0.indexOf(p), 1); p.dim = 1; r.sim.realms[1].players.push(p);
}
/** Day 2 from 0.4995 across dusk to 0.53. */
function throughDusk(r: StoneRig): void { r.sim.shared.clock = 2.4995; r.run(5); r.sim.shared.clock = 2.5002; r.run(120); }

test('Ada below and Bea away at dusk: unsupplied, h -3 for each housed, and the homes do not hold', () => {
  const r = stoneRig({ flags: ['boss:3'], homes: homes() });
  const a = r.join('a', 0.5), b = r.join('b', 3.5);
  below(r, a); r.sim.leave(b, 'drop');
  const h0 = r.sim.shared.standing!.h;
  throughDusk(r);
  assert.equal(unsupplied(r.sim), true, 'tonight is unsupplied');
  assert.equal(r.sim.shared.night!.uns, true, 'kept in the night record');
  assert.equal(r.sim.shared.standing!.h - h0, -6, 'h -3 for each of the two housed');
  r.sim.shared.clock = 2.6; r.run(1);
  assert.equal(wards(r.sim.realms[0]).length, 0, 'at night no guest bed\'s ward holds');
  r.sim.shared.clock = 3.2;
  assert.equal(turnLine(r.sim, 'smith'), 'folk.unsupplied:smith', 'the smith says so the next morning');
  assert.equal(turnLine(r.sim, 'smith'), null, 'once');
});

test('Ada on the living ground at dusk: supplied', () => {
  const r = stoneRig({ flags: ['boss:3'], homes: homes() });
  r.join('a', 0.5);
  const b = r.join('b', 3.5);
  below(r, b);
  const h0 = r.sim.shared.standing!.h;
  throughDusk(r);
  assert.equal(unsupplied(r.sim), false);
  assert.equal(r.sim.shared.standing!.h, h0);
  r.sim.shared.clock = 2.6; r.run(1);
  assert.equal(wards(r.sim.realms[0]).length, 2, 'at night both guest beds hold');
});

test('before boss:3, or with nobody online, a night is never unsupplied', () => {
  const r = stoneRig({ flags: ['boss:2'], homes: homes() });
  below(r, r.join('a', 0.5));
  throughDusk(r);
  assert.equal(unsupplied(r.sim), false, 'before the turn');
  const q = stoneRig({ flags: ['boss:3'], homes: homes() });
  q.sim.leave(q.join('a', 0.5), 'drop');
  throughDusk(q);
  assert.equal(unsupplied(q.sim), false, 'a crew that logs off loses nothing');
});

test('from boss:7 a raid can fall on the dark night, and the deep kind comes up during it', () => {
  const r = stoneRig({ flags: ['boss:1', 'boss:3', 'boss:7'] });
  const p = r.join('a', 0.5);
  r.sim.shared.clock = 7.4995; r.run(5);
  Object.defineProperty(r.sim, 'rnd', { value: () => 0.01, configurable: true });
  r.sim.shared.clock = 7.5002; r.run(3);
  assert.equal(r.sim.shared.events.a, 'raid', 'the dark night\'s dusk roll gave a raid');
  Object.defineProperty(r.sim, 'rnd', { value: Math.random, configurable: true });
  assert.equal(eventOn(r.sim, 'moon'), true, 'the moon\'s rules run alongside it');
  const realm = r.sim.realms[0];
  r.sim.shared.clock = 7.6;
  realm.mobs.hostileCap = 400;
  let deep = 0;
  for (let i = 0; i < 2000 && !deep; i++) { trySpawn(realm, p); deep = realm.mobs.count((m) => m.def.key === 'moonspawn'); }
  assert.ok(deep > 0, 'a moonspawn comes up during the raid');
  const q = stoneRig({ flags: ['boss:1', 'boss:3'] });
  q.join('a', 0.5);
  q.sim.shared.clock = 7.4995; q.run(5);
  Object.defineProperty(q.sim, 'rnd', { value: () => 0.01, configurable: true });
  q.sim.shared.clock = 7.5002; q.run(3);
  assert.notEqual(q.sim.shared.events.a, 'raid', 'before boss:7 the dark night takes no raid');
});
