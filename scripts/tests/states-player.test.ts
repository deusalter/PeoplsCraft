// States of a player's body (docs/rpg/DESIGN.md 2.3, 2.12): spore, overdrive, the draw and carrying, burning, and what a
// fall keeps.
import assert from 'node:assert/strict';
import test from 'node:test';
import { consume, fire } from '../../src/sim/actions';
import { hurtPlayer, useBed } from '../../src/sim/player';
import { hasText } from '../../src/core/text';
import { trySpawn } from '../../src/sim/spawn';
import { armMul, capMul, drawFirst, harmTest, healStops, nearAdd, sweep, tickPlayerStates, torchWound } from '../../src/sim/states';
import { CAVE, crew, put } from './codexlib';
import { BOSSES } from '../../src/data/mobs';
import { bossTick } from '../../src/sim/boss';
import { STEP } from '../../src/sim/clock';

const secs = (r: { sim: Parameters<typeof sweep>[0] }, n: number): void => { for (let i = 0; i < n; i++) sweep(r.sim); };

test('spore: a hit leaves a stack, it bites every 5 s, grows in the dark and stops healing at 3', () => {
  const r = crew({ clock: 0.25 }), a = r.a, sp = put(r, 'sporeling', 2.5, CAVE + 1, 0.5);
  a.body.teleport(0.5, CAVE + 1, 0.5); a.stats.d.dodge = 0;
  harmTest(r.sim, a, ['harmtest', 'spore', '1']);
  hurtPlayer(r.sim, a, 2, 0, 0, 'sporeling', sp, 0, 'edge');
  assert.equal(a.stats.spore, 1);
  const hp = a.stats.hp;
  secs(r, 5);
  assert.equal(a.stats.hp, hp - 1, 'one life at the fifth second');
  secs(r, 84);
  assert.equal(a.stats.spore, 1);
  secs(r, 1);
  assert.equal(a.stats.spore, 2, 'a second stack at 90 s in the dark');
  harmTest(r.sim, a, ['harmtest', 'spore+', '1']);
  assert.equal(healStops(a), true, 'no healing at 3');
  a.stats.hp = 2;
  secs(r, 10);
  assert.equal(a.stats.hp, 1, 'never the last life');
});

test('spore at five stacks and 3 life stops at 1 in the dark, so the fall screen has no line for a death by spore', () => {
  const r = crew({ clock: 0.25 }), a = r.a;
  a.body.teleport(0.5, CAVE + 1, 0.5);
  harmTest(r.sim, a, ['harmtest', 'spore+', '5']);
  a.stats.hp = 3;
  secs(r, 120);
  assert.equal(a.stats.hp, 1); assert.equal(a.stats.dead, false);
  assert.equal(hasText('fall:cause.spore'), false, 'no line for a death the game does not have');
});

test('spore: a Salaha\'s mothdust and Guhamāt\'s sporebomb leave it, as a touch does', () => {
  const r = crew({ clock: 0.25 }), a = r.a, top = r.store.top;
  a.body.teleport(0.5, top, 0.5); a.stats.d.dodge = 0; r.b.body.teleport(-40.5, top, 40.5);
  harmTest(r.sim, a, ['harmtest', 'spore', '1']);
  const moth = put(r, 'umbral_moth', 6.5, top + 2, 0.5);
  const hp = a.stats.hp;
  for (let i = 0; i < 600 && a.stats.hp === hp; i++) { r.sim.tick++; r.realm.mobs.tick(STEP); r.realm.proj.tick(STEP); }
  assert.ok(a.stats.hp < hp, 'the mothdust struck');
  assert.equal(a.stats.spore, 1, 'and left spore');
  r.realm.mobs.remove(moth);

  const s = crew({ clock: 0.25 }), q = s.a;
  q.body.teleport(6.5, s.store.top, 0.5); q.stats.d.dodge = 0; s.b.body.teleport(-40.5, s.store.top, 40.5);
  harmTest(s.sim, q, ['harmtest', 'spore', '1']);
  const m = put(s, 'b_sporemother', 0.5, s.store.top, 0.5), b = m.boss!;
  b.altar = [0, s.store.top - 1, 0]; b.init = true; b.parts.add(q.id); b.phase = 0;
  b.atk = BOSSES.find((d) => d.key === 'b_sporemother')!.boss!.phases[0].attacks.find((x) => x.t === 'ring')!; b.t = 0.54; b.step = 0;
  // one arm of the ring straight at her
  b.orbit = Math.PI / 2;
  bossTick(s.realm, m, STEP);
  const hq = q.stats.hp;
  for (let i = 0; i < 120 && q.stats.hp === hq; i++) s.realm.proj.tick(STEP);
  assert.ok(q.stats.hp < hq, 'the sporebomb struck');
  assert.equal(q.stats.spore, 1, 'and left spore');
});
test('spore: daylight takes a stack each 6 s; a Greater Salve and a torch held to it clear it', () => {
  const r = crew({ clock: 0.25 }), a = r.a;
  harmTest(r.sim, a, ['harmtest', 'spore+', '3']);
  secs(r, 1);
  assert.equal(a.stats.spore, 3);
  secs(r, 6);
  assert.equal(a.stats.spore, 2, 'one stack gone in 6 s of daylight');
  a.inv.slots[0] = { k: 'greater_salve', n: 1 }; a.inv.touch();
  assert.equal(consume(r.sim, a, 0), 2);
  assert.equal(a.stats.spore, 0);
  harmTest(r.sim, a, ['harmtest', 'spore+', '2']);
  a.inv.slots[1] = { k: 'torch', n: 2 }; a.inv.touch();
  a.stats.hp = 30;
  assert.equal(torchWound(r.sim, a, 1), false, 'not while standing up');
  a.body.sneaking = true;
  assert.equal(torchWound(r.sim, a, 1), true);
  assert.equal(a.stats.spore, 0);
  assert.equal(a.stats.hp, 24, 'six life');
  assert.equal(a.inv.slots[1]?.n, 1, 'and the torch');
});

test('overdrive: a tonic under half arm adds a step, a throw costs a fifth more, a night asleep ends it', () => {
  const r = crew({ clock: 0.25 }), a = r.a;
  a.inv.slots[0] = { k: 'tonic', n: 5 }; a.inv.touch();
  a.stats.mana = a.stats.maxMana * 0.6; consume(r.sim, a, 0);
  assert.equal(a.stats.od, 0, 'none at 60%');
  a.stats.mana = a.stats.maxMana * 0.4; consume(r.sim, a, 0);
  assert.equal(a.stats.od, 1, 'a step at 40%');
  assert.equal(armMul(a), 1.2);
  a.inv.slots[2] = { k: 'iron_staff', n: 1 }; a.inv.sel = 2; a.inv.touch(); a.stats.recompute(a.inv);
  a.stats.mana = a.stats.maxMana; a.stats.od = 0;
  fire(r.sim, a, a.body.x, a.body.y + a.body.eye, a.body.z, 1, 0, 0);
  const plain = a.stats.maxMana - a.stats.mana;
  assert.ok(plain > 0);
  a.stats.mana = a.stats.maxMana; a.stats.od = 1;
  fire(r.sim, a, a.body.x, a.body.y + a.body.eye, a.body.z, 1, 0, 0);
  assert.ok(Math.abs(a.stats.maxMana - a.stats.mana - plain * 1.2) < 1e-6, 'a fifth more');
  r.sim.shared.clock = 0.6;
  useBed(r.sim, r.b, 3, r.store.top, 3); useBed(r.sim, a, 2, r.store.top, 2);
  assert.equal(a.stats.od, 0, 'the night jumped with the player asleep');
});

test('the draw: great remains pull feeders to the carrier and count a player more; raw remains a quarter', () => {
  const r = crew({ clock: 0.6 }), a = r.a, b = r.b;
  a.inv.slots[0] = { k: 'heartroot', n: 1 }; a.inv.touch();
  sweep(r.sim);
  assert.equal(a.stats.draw, 1);
  assert.equal(nearAdd(a), 1); assert.equal(capMul(a), 1.5);
  a.body.teleport(20.5, r.store.top, 0.5); b.body.teleport(3.5, r.store.top, 0.5);
  const m = put(r, 'gloomshade', 0.5, r.store.top, 0.5);
  assert.equal(drawFirst(r.realm, m), a, 'the drawing player 20 strides off before a nearer one');
  m.tp = null; m.tpT = 0;
  for (let i = 0; i < 5; i++) r.realm.mobs.tick(1 / 60);
  assert.equal(m.tp, a, 'and it takes the drawing player as its target');
  a.inv.slots[0] = { k: 'thorn', n: 1 }; a.inv.touch(); sweep(r.sim);
  assert.equal(a.stats.draw, 0); assert.equal(a.stats.carry, 1);
  assert.equal(nearAdd(a), 0.25);
  assert.equal(drawFirst(r.realm, m), null, 'a carrier draws only within 6');
  a.body.teleport(4.5, r.store.top, 0.5);
  assert.equal(drawFirst(r.realm, m), a);
});

test('the draw: great remains on the cursor or in the craft grid draw as they do in the pack, raw ones carry', () => {
  const r = crew({ clock: 0.6 }), a = r.a;
  a.inv.cursor = { k: 'heartroot', n: 1 }; a.inv.touch(); sweep(r.sim);
  assert.equal(a.stats.draw, 1, 'held on the cursor');
  a.inv.cursor = null; a.inv.craft[4] = { k: 'heartroot', n: 1 }; a.inv.touch(); sweep(r.sim);
  assert.equal(a.stats.draw, 1, 'laid in the craft grid');
  a.inv.craft[4] = { k: 'thorn', n: 1 }; a.inv.touch(); sweep(r.sim);
  assert.equal(a.stats.draw, 0); assert.equal(a.stats.carry, 1, 'raw remains in the grid');
  a.inv.craft[4] = null; a.inv.touch(); sweep(r.sim);
  assert.equal(a.stats.carry, 0);
});
test('burning ends in water; a fall keeps spore and overdrive and ends burning', () => {
  const r = crew({ clock: 0.25 }), a = r.a;
  hurtPlayer(r.sim, a, 2, 0, 0, 'hex', null, 0, 'fire');
  assert.equal(a.stats.burnT, 3);
  a.body.inWater = true;
  tickPlayerStates(r.sim, a, 1 / 60);
  assert.equal(a.stats.burnT, 0);
  a.body.inWater = false;
  harmTest(r.sim, a, ['harmtest', 'spore+', '2']); harmTest(r.sim, a, ['harmtest', 'od', '2']);
  a.stats.hurtT = 0;
  hurtPlayer(r.sim, a, 2, 0, 0, 'hex', null, 0, 'fire');
  a.stats.respawn();
  assert.equal(a.stats.spore, 2); assert.equal(a.stats.od, 2); assert.equal(a.stats.burnT, 0);
});

// 600 attempts with one fixed draw of numbers: a drawing player counts one player more and the cap near them is half as
// much again, so at least twice the feeders come up and stay round them.
test('the draw: spawning near a player with great remains comes to at least twice as many feeders', () => {
  const near = (draw: boolean): number => {
    const r = crew({ clock: 0.6 }), a = r.a;
    r.b.body.teleport(5000.5, r.store.top, 0.5);
    if (draw) { a.inv.slots[0] = { k: 'heartroot', n: 1 }; a.inv.touch(); }
    sweep(r.sim);
    r.sim.shared.rnd = 12345;
    for (let i = 0; i < 600; i++) trySpawn(r.realm, a);
    return r.realm.mobs.count((m) => m.def.hostile && Math.hypot(m.x - a.body.x, m.z - a.body.z) < 64);
  };
  const plain = near(false), drawn = near(true);
  assert.ok(plain > 0 && drawn >= 2 * plain, `${drawn} feeders drawn against ${plain}`);
});
