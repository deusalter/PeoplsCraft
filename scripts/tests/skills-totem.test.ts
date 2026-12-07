// Totem (docs/rpg/DESIGN.md 1.2, 1.11): On the nest, Draw off, In the jaws and One fed well.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { MS_GRIP, msIndex } from '../../src/data/states';
import type { Mob } from '../../src/sim/mobs';
import { fire } from '../../src/sim/actions';
import { minionBait, minionFormed, minionIdle, minionMult, minionRange, minionStruck } from '../../src/sim/skills';
import { tx } from '../../src/core/text';
import { crew, put } from './codexlib';
import { ranks } from './skillslib';

function small(r: ReturnType<typeof crew>, x: number, z: number, first = true): Mob {
  const m = put(r, 'm_thornling', x, r.store.top + 1, z);
  m.owner = r.a.id; m.minionDmg = 4;
  minionFormed(r.a, m, first);
  return m;
}

test('On the nest breaks a brood nest in 6 s, counted for the bearer', () => {
  const r = crew(), top = r.store.top;
  ranks(r.a, { t4: 1 });
  r.store.setBlock(6, top, 0, B.brood_nest); r.store.setEnt(6, top, 0, 'nest', { mob: 'stonegnawer', t: 0 });
  const m = small(r, 5.5, 0.5);
  const broke: unknown[] = [];
  r.sim.hub.on('broke', (p: { id: string }, id: number) => { broke.push([p.id, id]); });
  let t = 0;
  for (; t < 8 * 60 && r.store.getBlock(6, top, 0) === B.brood_nest; t++) { minionIdle(r.realm, r.a, m, 1 / 60); r.sim.tick++; }
  assert.notEqual(r.store.getBlock(6, top, 0), B.brood_nest);
  assert.ok(t / 60 >= 6 && t / 60 < 7.5, `broke at ${(t / 60).toFixed(2)} s`);
  assert.deepEqual(broke, [['a', B.brood_nest]]);
});
test('Draw off: a thornling within 4 of a small feeder goes for it', () => {
  const r = crew(); ranks(r.a, { t5: 3 });
  const m = small(r, 5.5, 0.5), t = put(r, 'thornling', 8.5, r.store.top, 0.5);
  assert.equal(minionBait(r.realm, t), m);
  assert.ok(m.maxHp >= 20, 'it has life of its own');
});
test('In the jaws: two mouths within a second grip 0.8 s; one fed well grips alone', () => {
  const r = crew(); ranks(r.a, { t6a: 1 });
  const m1 = small(r, 5.5, 0.5, false), m2 = small(r, 5.5, 1.5, false), t = put(r, 'thornling', 6.5, r.store.top, 0.5);
  minionStruck(r.realm, r.a, m1, t);
  assert.equal(t.st & MS_GRIP, 0);
  minionStruck(r.realm, r.a, m2, t);
  assert.ok(t.st & MS_GRIP); assert.ok(Math.abs(t.stT[msIndex(MS_GRIP)] - 0.8) < 1e-6);
  const r2 = crew(); ranks(r2.a, { t6a: 1, t3b: 1 });
  const f = small(r2, 5.5, 0.5, true), u = put(r2, 'thornling', 6.5, r2.store.top, 0.5);
  minionStruck(r2.realm, r2.a, f, u);
  assert.ok(u.st & MS_GRIP, 'the fed-well one alone');
});
test('In the jaws counts mouths: one plain small feeder striking twice in a second grips nothing', () => {
  const r = crew(); ranks(r.a, { t6a: 1 });
  const m = small(r, 5.5, 0.5, false), t = put(r, 'thornling', 6.5, r.store.top, 0.5);
  minionStruck(r.realm, r.a, m, t);
  r.sim.tick += 33;
  minionStruck(r.realm, r.a, m, t);
  assert.equal(t.st & MS_GRIP, 0);
});
test('One fed well: the first small feeder does twice the harm, the second the usual', () => {
  const r = crew(); ranks(r.a, { t3b: 1 });
  const first = small(r, 5.5, 0.5, true), second = small(r, 5.5, 1.5, false);
  assert.equal(minionMult(r.a, first), 2);
  assert.equal(minionMult(r.a, second), 1);
});
test('One fed well: a summon at the cap that sends away the fed-well one forms another fed well', () => {
  const r = crew(), a = r.a;
  a.inv.slots[0] = { k: 'iron_totem', n: 1 }; a.inv.sel = 0; a.inv.touch();
  ranks(a, { t3b: 1 });
  assert.equal(a.stats.d.minions, 1);
  const mine = () => r.realm.mobs.list.filter((m) => m.active && m.def.ai === 'minion' && m.owner === a.id);
  for (let i = 0; i < 3; i++) {
    a.stats.mana = a.stats.maxMana;
    assert.equal(fire(r.sim, a, a.body.x, a.body.y + a.body.eye, a.body.z, 1, 0, 0), 1);
    assert.equal(mine().length, 1);
    assert.equal(mine()[0].fed, 1, `summon ${i + 1} is fed well`);
  }
});
test('One fed well: beside a fed-well one, a second small feeder is plain', () => {
  const r = crew(), a = r.a;
  a.inv.slots[0] = { k: 'iron_totem', n: 1 }; a.inv.sel = 0; a.inv.touch();
  ranks(a, { t3b: 1 }); a.stats.d.minions = 2;
  for (let i = 0; i < 2; i++) { a.stats.mana = a.stats.maxMana; fire(r.sim, a, a.body.x, a.body.y + a.body.eye, a.body.z, 1, 0, 0); }
  const fed = r.realm.mobs.list.filter((m) => m.active && m.def.ai === 'minion' && m.owner === a.id).map((m) => m.fed ?? 0).sort();
  assert.deepEqual(fed, [0, 1]);
});

test('Long leash and Draw off say what their ranks do', () => {
  const r = crew();
  ranks(r.a, { t2: 1 }); assert.equal(minionRange(r.a), 22);
  const leash = tx('skill.does:t2');
  assert.match(leash, /\b18 strides\b/, leash); assert.match(leash, /\b4\b.*a rank/, leash);
  ranks(r.a, { t5: 1 });
  const m = small(r, 5.5, 0.5), t = put(r, 'thornling', 8.5, r.store.top, 0.5);
  assert.equal(m.maxHp, Math.round(r.a.stats.maxHp * 0.2));
  assert.equal(minionBait(r.realm, t), m);
  r.sim.shared.tick += 89; assert.equal(minionBait(r.realm, t), m, 'turned 1.5 s at rank 1');
  r.sim.shared.tick += 2; assert.equal(minionBait(r.realm, t), null);
  const off = tx('skill.does:t5');
  assert.match(off, /a fifth of your life/, off); assert.match(off, /within 4 strides turn on it/, off); assert.match(off, /1\.5 seconds a rank/, off);
});
