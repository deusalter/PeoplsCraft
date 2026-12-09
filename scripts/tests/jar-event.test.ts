// A Sealed Jar pack is not part of a running event or a boss's adds.
import assert from 'node:assert/strict';
import test from 'node:test';
import { onItem } from '../../src/sim/actions';
import { onBossGone } from '../../src/sim/boss';
import type { Mob } from '../../src/sim/mobs';
import { kill, play, put, rig } from './codexlib';

function openJar(r: ReturnType<typeof rig>, a: ReturnType<typeof play>): Mob[] {
  const before = new Set(r.realm.mobs.list.filter((m) => m.active));
  a.inv.slots[0] = { k: 'lees_jar', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.useCredit = 10;
  onItem(r.sim, a, { t: 'item', seq: 1, slot: 0 });
  assert.equal(a.inv.count('lees_jar'), 0, 'the jar is spent');
  const pack = r.realm.mobs.list.filter((m) => m.active && !before.has(m));
  assert.equal(pack.length, 8, 'one player within 32 brings 6 + 2 * 1 = 8 feeders');
  return pack;
}

test('killing a Sealed Jar pack during a raid does not count toward the raid goal', () => {
  const r = rig({ clock: 0.6 }), a = play(r, 'a', 0.5, r.store.top, 0.5);
  r.sim.events.start('raid');
  const pack = openJar(r, a);
  assert.equal(r.sim.shared.events.k, 0);
  for (const m of pack) kill(r, m, a);
  assert.equal(r.sim.shared.events.a, 'raid', 'the raid is still running');
  assert.equal(r.sim.shared.events.k, 0, 'jar kills did not increment ev.k');
});

test('a Sealed Jar pack does not fill the raid event-mob cap or block raid waves', () => {
  const r = rig({ clock: 0.6 }), a = play(r, 'a', 0.5, r.store.top, 0.5);
  r.sim.events.start('raid');
  // at diff 0, n = 1, the raid cap is 8; opening a jar brings 8 feeders
  const pack = openJar(r, a);
  assert.equal(pack.length, 8);
  assert.equal(r.realm.mobs.count((m) => m.event), 0, 'jar feeders are not marked event');
  // advance events.tick past initial spawnT = 3 s so a real raid wave should come
  for (let i = 0; i < 6; i++) r.sim.events.tick(1);
  assert.ok(r.realm.mobs.count((m) => m.event) > 0, 'a real raid wave still spawned');
});

test('a Sealed Jar pack outlives events.end(false) and onBossGone()', () => {
  const r = rig({ clock: 0.6 }), a = play(r, 'a', 0.5, r.store.top, 0.5);
  r.sim.events.start('raid');
  const pack = openJar(r, a);
  r.sim.events.end(false);
  assert.equal(pack.filter((m) => m.active).length, pack.length, 'jar pack outlived events.end(false)');
  const boss = put(r, 'b_warden', 10.5, r.store.top, 10.5);
  r.realm.mobs.remove(boss, 2);
  onBossGone(r.realm, boss, false);
  assert.equal(pack.filter((m) => m.active).length, pack.length, 'jar pack outlived onBossGone()');
});
