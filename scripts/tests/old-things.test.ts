// The named old things (docs/rpg/DESIGN.md 4.2, 4.10).
import assert from 'node:assert/strict';
import test from 'node:test';
import { MS_DOWN, MS_LOOSE, msIndex } from '../../src/data/states';
import { MOBS } from '../../src/data/mobs';
import { mulberry32 } from '../../src/core/noise';
import { rollModifier } from '../../src/data/items';
import { onAtk, onItem } from '../../src/sim/actions';
import { benchAccepts } from '../../src/sim/bench';
import { maxSpeed } from '../../src/sim/rules';
import { oldPlanted } from '../../src/sim/old';
import { apply } from '../../src/sim/states';
import { WALK } from '../../src/sim/body';
import { crew, put } from './codexlib';

function wear(p: ReturnType<typeof crew>['a'], helm: string | null, body: string | null, legs: string | null): void {
  p.inv.armor[0] = helm ? { k: helm, n: 1 } : null; p.inv.armor[1] = body ? { k: body, n: 1 } : null; p.inv.armor[2] = legs ? { k: legs, n: 1 } : null;
  p.inv.touch(); p.stats.recompute(p.inv);
}
test('the Heavy Harness: no sprint, planted, def 9, and the set of the helm and legs it stands in for', () => {
  const r = crew(), a = r.a;
  wear(a, null, 'hunter_harness', null);
  assert.equal(a.stats.d.def >= 9, true);
  assert.equal(oldPlanted(a.stats), true);
  assert.ok(Math.abs(maxSpeed(a.stats, false) - (WALK * (1 + a.stats.d.speed) + 1.2)) < 1e-9, 'sprint reads as walk');
  wear(a, 'cinder_melee_0', 'hunter_harness', 'cinder_melee_2');
  assert.ok(a.stats.sets.includes('cinder_melee'), 'the Jalit melee set holds');
  wear(a, 'cinder_melee_0', 'hunter_harness', 'umbrite_melee_2');
  assert.equal(a.stats.sets.length, 0);
});
test('the Long Pike reaches 5.4 strides where an Ākās sword does not', () => {
  for (const [k, ok] of [['long_pike', true], ['aether_sword', false]] as const) {
    const r = crew(), a = r.a, top = r.store.top, m = put(r, 'thornling', 0.5, top, 0.5);
    a.inv.slots[0] = { k, n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv);
    a.body.teleport(0.5, top, 0.5); a.stats.d.reach = 0; a.actCredit = 10;
    // the box's near face 5.4 from the eye
    m.z = 0.5 + 5.4 + m.hw; m.y = top + 1.6 - m.h / 2;
    const hp = m.hp;
    onAtk(r.sim, a, { t: 'atk', id: m.id, d: [0, 0, 1] });
    assert.equal(m.hp < hp, ok, k);
  }
});
test('the Stone Staff: arm 3, loosening twice as long, a tenth slower held', () => {
  const r = crew(), a = r.a, m = put(r, 'stonegnawer', 5.5, r.store.top, 0.5);
  a.inv.slots[0] = { k: 'stone_staff', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv);
  assert.equal(a.stats.old.mul, 0.9);
  apply(r.realm, m, MS_LOOSE, 2, { by: a });
  assert.equal(m.stT[msIndex(MS_LOOSE)], 4);
});
test('the Wire Net downs two crag_bats 1.5 apart for 4 s and lies there to be picked up', () => {
  const r = crew(), a = r.a, top = r.store.top;
  const b1 = put(r, 'crag_bat', 0.5, top + 1.2, 4.5), b2 = put(r, 'crag_bat', 2, top + 1.2, 4.5);
  b1.x = 0.5; b2.x = 2;
  a.inv.slots[0] = { k: 'flier_net', n: 1 }; a.inv.sel = 0; a.inv.touch();
  a.body.yaw = Math.PI; a.body.pitch = 0;
  a.useCredit = 10;
  onItem(r.sim, a, { t: 'item', seq: 1, slot: 0 });
  for (let i = 0; i < 60 && !(b1.st & MS_DOWN); i++) { b1.x = 0.5; b1.z = 4.5; b2.x = 2; b2.z = 4.5; r.realm.proj.tick(1 / 60); }
  assert.ok(b1.st & MS_DOWN, 'the first'); assert.ok(b2.st & MS_DOWN, 'the second');
  assert.equal(b1.stT[msIndex(MS_DOWN)], 4);
  assert.ok(r.realm.drops.list.some((d) => d.active && d.it.k === 'flier_net'));
});
test('the Sealed Jar opened in the open brings 6 + 2n feeders within 28; old things take no setting', () => {
  const r = crew({ clock: 0.6 }), a = r.a;
  a.inv.slots[0] = { k: 'lees_jar', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.useCredit = 10;
  const before = r.realm.mobs.count((m) => m.def.hostile);
  onItem(r.sim, a, { t: 'item', seq: 1, slot: 0 });
  const near = r.realm.mobs.count((m) => m.def.hostile && Math.hypot(m.x - a.body.x, m.z - a.body.z) <= 28.8);
  assert.equal(near - before, 6 + 2 * 2);
  const rnd = mulberry32(3);
  for (const k of ['lees_jar', 'long_pike', 'hunter_harness', 'stone_staff']) { for (let i = 0; i < 50; i++) assert.equal(rollModifier(k, rnd, 1), undefined, k); assert.equal(benchAccepts(0, { k, n: 1 }), false); }
});
test('over 20,000 shares of Kankāl the harness falls 0.10 a player', () => {
  const row = MOBS.get('b_warden')!.drops.find((d) => d[0] === 'hunter_harness')!;
  const rnd = mulberry32(99);
  let n = 0;
  for (let i = 0; i < 20000; i++) if (!(rnd() > row[1])) n++;
  assert.ok(Math.abs(n / 20000 - 0.1) <= 0.01, `${n}`);
});
