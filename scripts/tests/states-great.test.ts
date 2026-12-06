// Gripped and downed on the great (docs/rpg/DESIGN.md 2.3): an older animal held so starts no attack and breaks off the
// one it is in.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mob } from '../../src/data/mobs';
import { MS_DOWN, MS_GRIP } from '../../src/data/states';
import type { Mob } from '../../src/sim/mobs';
import { apply } from '../../src/sim/states';
import { crew } from './codexlib';

type R = ReturnType<typeof crew>;
function elder(r: R, key: string, x: number, y: number): Mob { return r.sim.elders.spawnAt(r.realm, mob(key), x, y, 0, `${key}@0:7,7`)!; }

test('a gripped Mahakantak does not loose the volley it was winding up', () => {
  for (const held of [false, true]) {
    const r = crew(), top = r.store.top, m = elder(r, 'elder_thorn', 0, top);
    r.a.body.teleport(6.5, top, 0.5); m.tp = r.a;
    const es = m.es!;
    es.atk = mob('elder_thorn').elder!.attacks.find((a) => a.t === 'volley')!; es.kind = 'volley'; es.t = 0.49; es.step = 0;
    if (held) assert.ok(apply(r.realm, m, MS_GRIP, 0.8));
    for (let i = 0; i < 10; i++) r.sim.elders.step(r.realm, m, 1 / 60);
    assert.equal(r.realm.proj.alive > 0, !held, held ? 'gripped: no rootspike' : 'free: the volley flies');
    if (held) assert.equal(es.atk, null, 'the attack is broken off');
  }
});
test('a downed Rim Vihanga does not bring its rain down, does not circle, and falls', () => {
  const r = crew(), top = r.store.top, m = elder(r, 'elder_ray', 0, top + 10);
  r.a.body.teleport(6.5, top, 0.5); m.tp = r.a;
  const es = m.es!;
  es.atk = mob('elder_ray').elder!.attacks.find((a) => a.t === 'rain')!; es.kind = 'rain'; es.t = 0.84; es.step = 0;
  assert.ok(apply(r.realm, m, MS_DOWN, 2, { whole: true }));
  for (let i = 0; i < 10; i++) r.sim.elders.step(r.realm, m, 1 / 60);
  assert.equal(r.realm.proj.alive, 0, 'no lightning');
  assert.equal(es.atk, null);
  m.tp = null;
  const x = m.x, z = m.z;
  r.realm.mobs.tick(1 / 60);
  assert.ok(Math.abs(m.x - x) < 0.2 && Math.abs(m.z - z) < 0.2, 'with no one to go for it does not circle while downed');
  const y0 = m.y;
  for (let i = 0; i < 30; i++) r.realm.mobs.tick(1 / 60);
  assert.ok(m.y < y0 - 0.5, `it falls (${y0.toFixed(2)} to ${m.y.toFixed(2)})`);
});
