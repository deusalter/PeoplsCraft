// Melee (docs/rpg/DESIGN.md 1.2, 1.11): carrying draws, Carry the draw, Break the blow, At the sitter.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hurtPlayer } from '../../src/sim/player';
import { drawTarget, meleeBlow } from '../../src/sim/skills';
import { sweep } from '../../src/sim/states';
import { crew, put } from './codexlib';
import { ranks } from './skillslib';

function choose(aAt: number, bAt: number, m3a: boolean): string | undefined {
  const r = crew({ clock: 0.6 }), top = r.store.top;
  r.a.inv.slots[0] = { k: 'thorn', n: 1 }; r.a.inv.touch();
  if (m3a) ranks(r.a, { m3a: 1 });
  r.a.body.teleport(-aAt + 0.5, top, 0.5); r.b.body.teleport(bAt + 0.5, top, 0.5);
  sweep(r.sim);
  const m = put(r, 'gloomshade', 0.5, top, 0.5);
  r.realm.mobs.tick(1 / 60);
  return m.tp?.id;
}

test('a carrier draws within 6: 5 strides off it is chosen over one 3 off, 10 off it is not', () => {
  assert.equal(choose(5, 3, false), 'a');
  assert.equal(choose(10, 3, false), 'b');
});
test('Carry the draw reaches 12', () => {
  assert.equal(choose(10, 3, true), 'a');
});
test('one of the eight takes the carrier with the node 0.8 of the time', () => {
  const r = crew(), top = r.store.top, m = put(r, 'b_colossus', 0.5, top, 0.5);
  r.a.inv.slots[0] = { k: 'thorn', n: 1 }; r.a.inv.touch(); ranks(r.a, { m3a: 1 }); sweep(r.sim);
  r.a.body.teleport(8.5, top, 0.5); r.b.body.teleport(-2.5, top, 0.5);
  let n = 0;
  for (let i = 0; i < 1000; i++) if (drawTarget(r.realm, m, [r.a, r.b]) === r.a) n++;
  assert.ok(Math.abs(n / 1000 - 0.8) <= 0.03, `chosen ${n} of 1000`);
});
test('Break the blow resets a stroke about to fall', () => {
  const r = crew(), t = put(r, 'thornling', 2.5, r.store.top, 0.5);
  ranks(r.a, { m3b: 1 });
  t.atkCd = 0.2;
  meleeBlow(r.sim, r.a, t);
  assert.equal(t.atkCd, t.def.rate ?? 1);
});
test('At the sitter: inside a held home at night a blow takes 75%', () => {
  const r = crew({ clock: 0.6 }), a = r.a;
  a.stats.d.dodge = 0; a.stats.d.def = 0;
  const plain = hurtPlayer(r.sim, a, 40, 0, 0, 'x', null, 0);
  a.stats.hurtT = 0;
  ranks(a, { m6a: 1 }); a.stats.d.dodge = 0; a.stats.d.def = 0;
  r.realm.mobs.safeZones = [[2, r.store.top, 2]];
  const held = hurtPlayer(r.sim, a, 40, 0, 0, 'x', null, 0);
  assert.equal(plain, 40); assert.equal(held, 30);
});
test('Break the blow on an older animal ends its wind-up, once in 6 s', () => {
  const r = crew(), m = put(r, 'thornling', 2.5, r.store.top, 0.5);
  ranks(r.a, { m3b: 1 });
  // an older animal's body as part 7's elder job holds it: the attack it winds up
  const atk = { t: 'slam', radius: 3, dmg: 10, windup: 0.8 } as const;
  Object.assign(m, { def: { ...m.def, hostile: true, elder: { air: false } } });
  m.es = { phase: 0, kind: 'slam', atk, t: 0.3, step: 1, cd: 0, wind: 0.4, strike: 0, pose: 0, aim: 0, ax: 0, ay: 0, az: 0, n: 1, harm4: {} } as NonNullable<typeof m.es>;
  meleeBlow(r.sim, r.a, m);
  assert.equal(m.es!.atk, null, 'the wind-up is gone');
  assert.equal(m.es!.wind, 0);
  Object.assign(m.es!, { atk, t: 0.3, wind: 0.4 });
  r.sim.tick += 300; meleeBlow(r.sim, r.a, m);
  assert.equal(m.es!.atk, atk, 'not again within 6 s');
  r.sim.tick += 61; meleeBlow(r.sim, r.a, m);
  assert.equal(m.es!.atk, null, 'again after 6 s');
  Object.assign(m.es!, { atk, t: 0.9 });
  r.sim.tick += 400; meleeBlow(r.sim, r.a, m);
  assert.equal(m.es!.atk, atk, 'a blow after the wind-up stops nothing');
});
