// Ranged (docs/rpg/DESIGN.md 1.2, 1.11): Wing shot, Steady stance, Pin, Pitch and Spotter.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { MS_BURN, MS_DOWN, MS_PIN, msIndex } from '../../src/data/states';
import { spotVisible } from '../../src/client/skillsight';
import type { Proj } from '../../src/sim/projectiles';
import { pitch, projHit, shotMods } from '../../src/sim/skills';
import { apply } from '../../src/sim/states';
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
