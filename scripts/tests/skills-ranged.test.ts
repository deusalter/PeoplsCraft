// Ranged (docs/rpg/DESIGN.md 1.2, 1.11): Wing shot, Steady stance, Pin, Pitch and Spotter.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { MS_BURN, MS_DOWN, MS_PIN, msIndex } from '../../src/data/states';
import { spotVisible } from '../../src/client/skillsight';
import { fire } from '../../src/sim/actions';
import type { Proj } from '../../src/sim/projectiles';
import { pitch, projHit, shotMods } from '../../src/sim/skills';
import { apply } from '../../src/sim/states';
import { toRecord } from '../../src/sim/player';
import { crew, put } from './codexlib';
import { ranks } from './skillslib';

const arrow = { style: 'ranged', harm: 'edge' } as unknown as Proj;

test('Wing shot at rank 3 downs a crag_bat 1.8 s, and not again within 5 s', () => {
  const r = crew(), bat = put(r, 'crag_bat', 5.5, r.store.top + 5, 0.5);
  ranks(r.a, { r2: 3 });
  projHit(r.realm, arrow, bat, r.a);
  assert.ok(bat.st & MS_DOWN);
  assert.ok(Math.abs(bat.stT[msIndex(MS_DOWN)] - 1.8) < 1e-6);
  bat.stT[msIndex(MS_DOWN)] = 0.01; bat.st &= ~MS_DOWN;
  for (let i = 0; i < 120; i++) r.sim.tick++;
  projHit(r.realm, arrow, bat, r.a);
  assert.equal(bat.st & MS_DOWN, 0, 'not within 5 s');
  r.sim.tick += 300;
  projHit(r.realm, arrow, bat, r.a);
  assert.ok(bat.st & MS_DOWN, 'again after 5 s');
});
test('Steady stance: a shot after 0.5 s still does 1.25 times one loosed walking', () => {
  const r = crew(); ranks(r.a, { r3a: 1 });
  r.a.stillT = 0; const walking = shotMods(r.a, 'ranged').dmg;
  r.a.stillT = 0.6; const still = shotMods(r.a, 'ranged').dmg;
  assert.equal(still / walking, 1.25);
});
test('Pin at rank 3 holds a frost_stalker 1.2 s', () => {
  const r = crew(), m = put(r, 'frost_stalker', 5.5, r.store.top, 0.5);
  ranks(r.a, { r5: 3 });
  projHit(r.realm, arrow, m, r.a);
  assert.ok(Math.abs(m.stT[msIndex(MS_PIN)] - 1.2) < 1e-6);
});
test('Pitch: with coal, arrows burn, one coal for every 8 arrows', () => {
  const r = crew(), a = r.a; ranks(a, { r6a: 1 });
  assert.equal(pitch(r.sim, a, 2), 0, 'no coal, no fire');
  a.inv.slots[0] = { k: 'coal', n: 2 }; a.inv.touch();
  for (let i = 0; i < 16; i++) assert.ok(pitch(r.sim, a, 2) > 0);
  assert.equal(a.inv.count('coal'), 0);
  const m = put(r, 'thornling', 5.5, r.store.top, 0.5);
  assert.ok(apply(r.realm, m, MS_BURN, 3, { by: a, flat: 1 }));
});
test('Pitch\'s count of arrows is kept through a save and a rejoin', () => {
  const r = crew(); let a = r.a; ranks(a, { r6a: 1 });
  a.inv.slots[0] = { k: 'coal', n: 2 }; a.inv.touch();
  for (let i = 0; i < 7; i++) assert.ok(pitch(r.sim, a, 2) > 0);
  assert.equal(a.inv.count('coal'), 2);
  const rec = JSON.parse(JSON.stringify(toRecord(a, 0)));
  r.sim.leave(a, 'bye'); r.sim.players.delete('a');
  a = r.sim.join('a', 'A', rec, false);
  assert.ok(pitch(r.sim, a, 2) > 0);
  assert.equal(a.inv.count('coal'), 1, 'the eighth arrow, after the rejoin, uses a coal');
});
test('Spotter tells the crew within 64; the mark hides behind a wall', () => {
  const r = crew(), m = put(r, 'thornling', 5.5, r.store.top, 0.5);
  ranks(r.a, { r6b: 1 });
  r.ev.length = 0;
  projHit(r.realm, arrow, m, r.a);
  const sp = r.ev.find(([, e]) => e[0] === 'sp');
  assert.ok(sp, 'an sp fx'); assert.equal((sp![0] as { r: number }).r, 64);
  const top = r.store.top, eye = top + 1.6;
  assert.equal(spotVisible(r.realm, 0.5, eye, 0.5, 5.5, top + 0.5, 0.5), true);
  r.store.setBlock(3, top, 0, B.stone); r.store.setBlock(3, top + 1, 0, B.stone);
  assert.equal(spotVisible(r.realm, 0.5, eye, 0.5, 5.5, top + 0.5, 0.5), false);
});
test('Draw weight at rank 3: the arrow flies 30% faster and falls by 0.7 of its gravity, and its ps says so', () => {
  const r = crew(), a = r.a, top = r.store.top;
  a.inv.slots[0] = { k: 'iron_bow', n: 1 }; a.inv.slots[1] = { k: 'arrow', n: 10 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv);
  const shoot = (): { speed: number; ps: unknown[]; grav: number } => {
    r.ev.length = 0;
    assert.equal(fire(r.sim, a, a.body.x, top + 1.6, a.body.z, 1, 0, 0), 1);
    const ps = r.ev.find(([to, e]) => e[0] === 'ps' && 'p' in to)![1] as unknown[];
    const pr = r.realm.proj.byId(ps[1] as number)!;
    return { speed: Math.hypot(pr.vx, pr.vy, pr.vz), ps, grav: pr.grav };
  };
  const plain = shoot();
  assert.equal(plain.ps.length, 12, 'a plain shot carries no gravity');
  ranks(a, { r1: 3 });
  const drawn = shoot();
  assert.ok(Math.abs(drawn.speed / plain.speed - 1.3) < 1e-9);
  assert.ok(Math.abs(drawn.grav - 0.7) < 1e-9);
  assert.ok(Math.abs((drawn.ps[12] as number) - 0.7) < 1e-9, 'the client flies it with the same fall');
});
test('Pitch: an arrow loosed with coal in the pack sets a thornling burning 3 s', () => {
  const r = crew(), a = r.a, top = r.store.top, m = put(r, 'thornling', 4.5, top, 0.5);
  r.b.body.teleport(0.5, top, 6.5);
  ranks(a, { r6a: 1 });
  a.inv.slots[0] = { k: 'iron_bow', n: 1 }; a.inv.slots[1] = { k: 'arrow', n: 10 }; a.inv.slots[2] = { k: 'coal', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv);
  m.hp = m.maxHp = 1e4;
  assert.equal(fire(r.sim, a, 0.5, top + m.h * 0.5, 0.5, 1, -0.02, 0), 1);
  for (let i = 0; i < 60 && !(m.st & MS_BURN); i++) r.realm.proj.tick(1 / 60);
  assert.ok(m.st & MS_BURN, 'burning');
  assert.ok(m.stT[msIndex(MS_BURN)] > 2.8 && m.stT[msIndex(MS_BURN)] <= 3, `for 3 s (${m.stT[msIndex(MS_BURN)]})`);
});
