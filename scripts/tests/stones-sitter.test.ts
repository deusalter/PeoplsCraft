// docs/rpg/DESIGN.md 11.2 The sitter: a feeder the charge does not turn strikes the sitter, less the townsfolk's armour; a
// sitter killed is gone: the bed stands empty, the hold is over, h -150, everyone is told, and none of that trade moves in
// for 8 days.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { NPCS } from '../../src/data/npcs';
import { mourned, sitterBody, sitterTarget, sitterTouched, sitting } from '../../src/sim/stones';
import { charge, type StoneRig, sitRig } from './stoneslib';

function quiet(r: StoneRig): void {
  const mobs = r.sim.realms[0].mobs;
  r.sim.shared.events.a = null; mobs.pressure = 0;
  for (const m of mobs.list) if (m.active && m.event) mobs.remove(m);
}
function heldNight(): { r: StoneRig; a: ReturnType<typeof sitRig>['a'] } {
  const { r, a } = sitRig([1], { flags: ['boss:3'] });
  assert.equal(charge(r, a, 1, 'heartroot'), true);
  r.to(0.5199); r.second(); quiet(r);
  r.to(0.53); r.second();
  a.modes.god = true;
  return { r, a };
}

test('a feeder the charge does not turn goes for the sitter when the sitter is nearer; a turned one does not', () => {
  const { r, a } = heldNight();
  const s = sitterBody(r.sim, 'smith')!, realm = r.sim.realms[0];
  const away = (k: number): [number, number] => { const dx = s.x - a.body.x, dz = s.z - a.body.z, l = Math.hypot(dx, dz) || 1; return [s.x + (dx / l) * k, s.z + (dz / l) * k]; };
  const [mx, mz] = away(3);
  const moon = realm.mobs.spawn('moonspawn', mx, s.y + 0.05, mz)!;
  moon.tp = a;
  assert.equal(sitterTarget(realm, moon), s, 'a moonspawn (host 7) goes for the sitter');
  const thorn = realm.mobs.spawn('thornling', mx, s.y + 0.05, mz)!;
  thorn.tp = a;
  assert.equal(sitterTarget(realm, thorn), null, 'a thornling (host 1) is turned');
  const [fx, fz] = away(-30);
  const far = realm.mobs.spawn('moonspawn', fx, s.y + 0.05, fz)!;
  far.tp = a;
  assert.equal(sitterTarget(realm, far), null, 'one nearer its player goes for the player');
});

test('the sitter\'s armour; a sitter killed is gone: bed empty, hold over, h -150, told, and none of the trade for 8 days', () => {
  const { r, a } = heldNight();
  const s = sitterBody(r.sim, 'smith')!, realm = r.sim.realms[0], home = { ...r.sim.shared.homes[0] };
  const moon = realm.mobs.spawn('moonspawn', s.x + 2, s.y + 0.05, s.z)!;
  const hp = s.hp;
  sitterTouched(realm, moon, s);
  assert.equal(hp - s.hp, Math.max(1, Math.round(moon.def.dmg * moon.dmgMul - 5)), 'the blow less half the armour');
  const h0 = r.sim.shared.standing!.h, day = Math.floor(r.sim.shared.clock);
  s.hp = 1;
  sitterTouched(realm, moon, s);
  assert.equal(s.active, false, 'the body is gone');
  assert.equal(sitting(r.sim, 'smith'), false);
  assert.equal(r.sim.shared.night!.held!.length, 0, 'the hold is over');
  assert.equal(r.sim.shared.homes[0].npc, null, 'the bed stands empty');
  assert.equal(r.ground.getBlock(home.x, home.y, home.z), B.guest_bed, 'an empty guest bed');
  assert.equal(r.sim.flags.has('npc:smith'), false);
  assert.equal(r.sim.shared.standing!.h - h0, -150, 'h -150');
  assert.ok(r.ev.some(([to, e]) => (to as { all?: boolean }).all && e[0] === 't' && e[1] === tx('toast:sitter_lost', { name: NPCS.find((q) => q.key === 'smith')!.name })), 'everyone is told');
  assert.equal(mourned(r.sim, 'smith'), true, 'the day of the loss');
  r.sim.shared.clock = day + 7.9;
  assert.equal(mourned(r.sim, 'smith'), true, 'seven days on');
  r.sim.shared.clock = day + 8.1;
  assert.equal(mourned(r.sim, 'smith'), false, 'eight days on, a smith may move in again');
  assert.equal(mourned(r.sim, 'tinker'), false, 'another trade never was');
});

test('after a sitter is killed no townsperson of that trade moves into the empty bed for 8 days, then one does', () => {
  const { r, a } = sitRig([1], { flags: ['boss:3', 'craft:anvil'], npcs: ['smith', 'wayfinder', 'apothecary', 'beastcaller'] });
  assert.equal(charge(r, a, 1, 'heartroot'), true);
  r.to(0.5199); r.second(); quiet(r);
  r.to(0.53); r.second();
  a.modes.god = true;
  const s = sitterBody(r.sim, 'smith')!, realm = r.sim.realms[0], h = r.sim.shared.homes[0], day = Math.floor(r.sim.shared.clock);
  // the room of the smith's bed: plank walls and roof round 3 x 3 x 3 of air, a door and a torch
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy <= 3; dy++) {
    if (!dx && !dz && !dy) continue;
    const wall = Math.abs(dx) === 2 || Math.abs(dz) === 2 || dy === 3;
    r.ground.setBlock(h.x + dx, h.y + dy, h.z + dz, wall ? B.oak_planks : 0);
  }
  r.ground.setBlock(h.x + 2, h.y, h.z, B.door_z); r.ground.setBlock(h.x + 2, h.y + 1, h.z, B.door_z);
  r.ground.setBlock(h.x - 1, h.y, h.z - 1, B.torch);
  const moon = realm.mobs.spawn('moonspawn', s.x + 2, s.y + 0.05, s.z)!;
  s.hp = 1;
  sitterTouched(realm, moon, s);
  assert.equal(h.npc, null, 'the bed stands empty');
  assert.equal(r.sim.npcs.check(h.x, h.y, h.z), null, 'and its room is a home');
  const housed = (): string[] => r.sim.shared.homes.map((q) => q.npc).filter((k): k is string => !!k).sort();
  for (const t of [1.3, 4.3, 7.3]) {
    r.sim.shared.clock = day + t; r.run(360);
    assert.equal(h.npc, null, `${t - 0.3} days on, the bed is still empty`);
    assert.equal(r.sim.flags.has('npc:smith'), false);
  }
  assert.deepEqual(housed(), ['apothecary', 'beastcaller', 'wayfinder'], 'the other trades keep their beds');
  r.sim.shared.clock = day + 8.3; r.run(360);
  assert.equal(h.npc, 'smith', 'eight days on, a smith moves in');
  assert.equal(r.sim.flags.has('npc:smith'), true);
});
