// A creature's pool slot is filled again by `MobSim.spawn` as soon as it dies, so what the sim keeps per creature must
// not pass to the next creature in that slot.
import assert from 'node:assert/strict';
import test from 'node:test';
import { REACH } from '../../src/data/stones';
import { BOSSES } from '../../src/data/mobs';
import { bossSummoned } from '../../src/sim/boss';
import { grownXp } from '../../src/sim/stones';
import { minionBait, minionFormed } from '../../src/sim/skills';
import { GROUND, altarOf, charge, type StoneRig, sitRig, stoneRig } from './stoneslib';
import { crew, put } from './codexlib';
import { ranks } from './skillslib';

const held = (r: StoneRig) => r.sim.shared.night?.held ?? [];

test('a draw body whose pool slot is refilled in the same second leaves the draw, and the newcomer is no draw body', () => {
  const { r, a } = sitRig([1]);
  charge(r, a, 1, 'heartroot');
  r.join('b', a.body.x + 1, a.body.z); r.join('c', a.body.x + 2, a.body.z);
  r.to(0.5199); r.second();
  r.sim.shared.events.a = null; r.sim.realms[0].mobs.pressure = 0;
  for (const m of r.sim.realms[0].mobs.list) if (m.active && m.event) r.sim.realms[0].mobs.remove(m);
  r.to(0.52); r.second();
  const h = held(r)[0], [x, , z] = altarOf(r, 1), a0 = (h.roads[0] * Math.PI) / 180, realm = r.sim.realms[0];
  const b = r.sim.players.get('b')!;
  b.modes.god = true;
  b.body.teleport(x + 0.5 + Math.sin(a0) * (REACH[1] - 20), b.body.y, z + 0.5 + Math.cos(a0) * (REACH[1] - 20));
  r.second();
  const out0 = h.out![0];
  assert.ok(out0 >= 2);
  const [rx, rz] = [x + 0.5 + Math.sin(a0) * REACH[1], z + 0.5 + Math.cos(a0) * REACH[1]];
  const victim = realm.mobs.list.find((m) => m.active && m.def.hostile && Math.hypot(m.x - rx, m.z - rz) < 12)!;
  // the draw body dies by Bo's hand as the mob tick kills, and its slot is filled before the stones' second
  victim.hitBy.set('b', 10); victim.hp = 0; victim.active = false;
  const other = realm.mobs.spawn(victim.def.key, victim.x + 3, victim.y, victim.z + 3)!;
  assert.equal(other, victim, 'the pool hands back the same object');
  r.second();
  assert.equal(h.out![0], out0 - 1, 'the dead draw body leaves out');
  assert.equal(h.kills.b ?? 0, 1, 'the draw kill is still Bo\'s');
  other.hitBy.set('a', 10); other.hp = 0; other.active = false;
  r.second();
  assert.equal(h.kills.a ?? 0, 0, 'an unrelated kill is no draw kill');
  assert.equal(h.out![0], out0 - 1, 'out unchanged by the unrelated death');
});

test('a great kill\'s growth is not read for the next of the eight to come up in its slot', () => {
  const r = stoneRig({ flags: ['boss:1'] });
  const a = r.join('a', 0.5, 0.5);
  a.modes.god = true;
  r.sim.shared.stones = { 1: { g: 2, held: 0, killed: 0 } };
  r.second();
  const realm = r.sim.realms[0], m = realm.mobs.spawn(BOSSES[0].key, 0.5, GROUND, 6.5)!;
  m.boss!.altar = [0, GROUND - 1, 0];
  bossSummoned(realm, m, a, 'verdant_idol');
  realm.mobs.hurt(m, 1e6, 0, 1, 0, false, a);
  r.run(2);
  assert.equal(m.active, false);
  assert.equal(grownXp(m), 1.5, 'the dead one pays at the growth it was killed at');
  r.sim.shared.stones[1].g = 1;
  const next = realm.mobs.spawn(BOSSES[0].key, 0.5, GROUND, 6.5)!;
  assert.equal(next, m, 'the pool hands back the same object');
  assert.equal(grownXp(next), 1.25, 'the next pays at its own growth');
});

test('a feeder drawn off by a small feeder does not go after whatever comes up in that small feeder\'s slot', () => {
  const r = crew(); ranks(r.a, { t5: 3 });
  const t = put(r, 'm_thornling', 5.5, r.store.top + 1, 0.5);
  t.owner = r.a.id; t.minionDmg = 4;
  minionFormed(r.a, t, true);
  const f = put(r, 'thornling', 8.5, r.store.top, 0.5);
  assert.equal(minionBait(r.realm, f), t);
  r.realm.mobs.remove(t);
  // an ownerless small feeder comes up in the dead one's slot, within reach of the feeder
  const npc = r.realm.mobs.spawn('m_thornling', 6.5, r.store.top + 1, 0.5)!;
  assert.equal(npc, t, 'the pool hands back the same object');
  assert.equal(minionBait(r.realm, f), null, 'the newcomer is no bait (it has no owner with Draw off)');
});
