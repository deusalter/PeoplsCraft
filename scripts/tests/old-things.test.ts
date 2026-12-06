// The named old things (docs/rpg/DESIGN.md 4.2, 4.10).
import assert from 'node:assert/strict';
import test from 'node:test';
import { MS_DOWN, MS_LOOSE, MS_PIN, msIndex } from '../../src/data/states';
import { MOBS } from '../../src/data/mobs';
import { mulberry32 } from '../../src/core/noise';
import { rollModifier } from '../../src/data/items';
import { fire, onAtk, onItem } from '../../src/sim/actions';
import { knockLifts } from '../../src/sim/player';
import { benchAccepts } from '../../src/sim/bench';
import { maxSpeed } from '../../src/sim/rules';
import { oldPlanted } from '../../src/sim/old';
import { apply } from '../../src/sim/states';
import { knockBody, PlayerBody, WALK } from '../../src/sim/body';
import { crew, kill, put } from './codexlib';
import { ranks } from './skillslib';

function wear(p: ReturnType<typeof crew>['a'], helm: string | null, body: string | null, legs: string | null): void {
  p.inv.armor[0] = helm ? { k: helm, n: 1 } : null; p.inv.armor[1] = body ? { k: body, n: 1 } : null; p.inv.armor[2] = legs ? { k: legs, n: 1 } : null;
  p.inv.touch(); p.stats.recompute(p.inv);
}
test('the Heavy Harness: no sprint, planted, def 9, and the set of the helm and legs it stands in for', () => {
  const r = crew(), a = r.a;
  wear(a, null, 'hunter_harness', null);
  assert.equal(a.stats.d.def >= 9, true);
  assert.equal(oldPlanted(a.stats), true);
  assert.equal(knockLifts(a), false, 'the host allows no rise after a blow');
  // the client's own body, as the game's hurt handler knocks it
  const knocked = (st: typeof a.stats): PlayerBody => { const b = new PlayerBody(); b.x = 0.5; b.z = 0.5; b.onGround = true; knockBody(b, 2.5, 0.5, 6, st.d.knockRes, oldPlanted(st)); return b; };
  const kb = knocked(a.stats);
  assert.equal(kb.vy, 0, 'a knock leaves vy 0');
  assert.ok(kb.kbx < 0, 'and still pushes the body away');
  assert.ok(Math.abs(maxSpeed(a.stats, false) - (WALK * (1 + a.stats.d.speed) + 1.2)) < 1e-9, 'sprint reads as walk');
  wear(a, 'cinder_melee_0', null, 'cinder_melee_2');
  assert.equal(knocked(a.stats).vy, 5, 'out of the harness, a knock lifts the body');
  const def2 = a.stats.d.def, melee2 = a.stats.d.melee;
  wear(a, 'cinder_melee_0', 'hunter_harness', 'cinder_melee_2');
  assert.ok(a.stats.sets.includes('cinder_melee'), 'the Jalit melee set holds');
  // the set's bonus (def 6, melee +10.8%) and the harness's own def 9 on top of the helm and legs
  assert.ok(Math.abs(a.stats.d.def - def2 - 9 - 6) < 1e-9, `def ${a.stats.d.def} against ${def2}`);
  assert.ok(Math.abs(a.stats.d.melee - melee2 - 0.108) < 1e-9, `melee ${a.stats.d.melee} against ${melee2}`);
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
  const bare = crew().a;
  assert.ok(Math.abs(maxSpeed(a.stats, false) / maxSpeed(bare.stats, false) - (0.9 * (maxSpeed(bare.stats, false) - 1.2) + 1.2) / maxSpeed(bare.stats, false)) < 1e-9, 'a tenth slower held');
  a.stats.mana = 50;
  a.body.teleport(0.5, r.store.top, 0.5);
  assert.equal(fire(r.sim, a, 0.5, r.store.top + 1.6, 0.5, 1, 0, 0), 1);
  assert.equal(a.stats.mana, 47, 'arm 3 a throw');
  // a body the one throw does not kill
  m.y = r.store.top + 1.6 - m.h / 2; m.z = 0.5; m.hp = m.maxHp = 1000;
  for (let i = 0; i < 60 && !(m.st & MS_LOOSE); i++) { m.x = 5.5; m.z = 0.5; r.realm.proj.tick(1 / 60); }
  assert.ok(m.st & MS_LOOSE, 'the throw loosens it');
  assert.ok(Math.abs(m.stT[msIndex(MS_LOOSE)] - 4) < 0.05, `loosened ${m.stT[msIndex(MS_LOOSE)]} s, twice 2`);
  apply(r.realm, m, MS_LOOSE, 2, { by: bare });
  assert.ok(m.stT[msIndex(MS_LOOSE)] >= 3.9, 'a longer loosening is not cut short');
});
test('the Stone Staff\'s doubling goes with its throw, not with what is held when the throw lands', () => {
  for (const [k, want] of [['stone_staff', 4], ['iron_staff', 2]] as const) {
    const r = crew(), a = r.a, top = r.store.top, m = put(r, 'stonegnawer', 20.5, top, 0.5);
    a.inv.slots[0] = { k, n: 1 }; a.inv.slots[1] = { k: k === 'stone_staff' ? 'iron_pickaxe' : 'stone_staff', n: 1 };
    a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv); a.stats.mana = 50;
    a.body.teleport(0.5, top, 0.5);
    assert.equal(fire(r.sim, a, 0.5, top + 1.6, 0.5, 1, 0, 0), 1);
    // the thrower switches before the throw arrives
    a.inv.sel = 1; a.inv.touch(); a.stats.recompute(a.inv);
    m.y = top + 1.6 - m.h / 2; m.hp = m.maxHp = 1000;
    for (let i = 0; i < 120 && !(m.st & MS_LOOSE); i++) { m.x = 20.5; m.z = 0.5; r.realm.proj.tick(1 / 60); }
    assert.ok(m.st & MS_LOOSE, k + ' loosens it');
    assert.ok(Math.abs(m.stT[msIndex(MS_LOOSE)] - want) < 0.05, `${k}: loosened ${m.stT[msIndex(MS_LOOSE)]} s, not ${want}`);
  }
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
test('the Wire Net harms nobody it strikes, and an archer\'s ranks do not fire from it', () => {
  const r = crew(), a = r.a, top = r.store.top, m = put(r, 'frost_stalker', 0.5, top, 4.5);
  ranks(a, { r5: 3, r6b: 1 });
  a.inv.slots[0] = { k: 'flier_net', n: 1 }; a.inv.sel = 0; a.inv.touch();
  a.body.yaw = Math.PI; a.body.pitch = 0; a.useCredit = 10;
  m.y = top + 1.6 - m.h / 2; const hp = m.hp;
  r.ev.length = 0;
  onItem(r.sim, a, { t: 'item', seq: 1, slot: 0 });
  for (let i = 0; i < 60 && r.realm.proj.alive; i++) { m.x = 0.5; m.z = 4.5; r.realm.proj.tick(1 / 60); }
  assert.equal(r.realm.proj.alive, 0, 'the net came down');
  assert.ok(r.realm.drops.list.some((d) => d.active && d.it.k === 'flier_net' && Math.abs(d.z - 4.5) < 1.5), 'where it struck the stalker');
  assert.equal(m.hp, hp, 'no harm');
  assert.equal(m.hitBy.size, 0, 'no share of the kill');
  assert.equal(m.st & MS_PIN, 0, 'not pinned');
  assert.ok(!r.ev.some(([, e]) => e[0] === 'sp'), 'not marked');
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
  assert.ok(MOBS.get('b_warden')!.drops.some((d) => d[0] === 'hunter_harness'));
  // real kills of Kankāl struck by both: each kill rolls a share for each striker from the host's own draw
  const r = crew(), top = r.store.top, got = { a: 0, b: 0 }, N = 10000;
  for (let i = 0; i < N; i++) {
    const m = put(r, 'b_warden', 0.5, top, 3.5);
    m.hitBy.set(r.b.id, 1);
    kill(r, m, r.a);
    for (const d of r.realm.drops.list) if (d.active) { if (d.it.k === 'hunter_harness') got[d.owner === r.a.id ? 'a' : 'b']++; d.active = false; }
    r.realm.mobs.list.forEach((q) => { if (q.active) q.active = false; });
  }
  for (const k of ['a', 'b'] as const) assert.ok(Math.abs(got[k] / N - 0.1) <= 0.01, `${k}: ${got[k]} of ${N}`);
});
