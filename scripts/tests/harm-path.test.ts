// The path of a blow (docs/rpg/DESIGN.md 2.2.2, 2.2.3, 2.12): the multiplier of its kind against the body's matter, the
// tool rule, plate halved by loosening and gone from a loosened body, and the armour a player keeps against fire.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MS_LOOSE } from '../../src/data/states';
import { fire } from '../../src/sim/actions';
import { hurtPlayer } from '../../src/sim/player';
import { apply } from '../../src/sim/states';
import { crew, put } from './codexlib';

/** Life a blow of `raw` takes off a fresh `key`. */
function blow(key: string, raw: number, kind: 'edge' | 'weight' | 'loose' | 'fire', tool: 'pick' | 'axe' | 'shovel' | null, loosen = false): number {
  const r = crew(), m = put(r, key, 10.5, r.store.top, 10.5);
  if (loosen) assert.ok(apply(r.realm, m, MS_LOOSE, 2));
  const hp = m.hp;
  r.realm.mobs.hurt(m, raw, 0, 0, 0, false, r.a, null, kind, tool);
  return hp - m.hp;
}

test('an iron sword on a stonegnawer is turned; an iron pick takes it apart', () => {
  for (const s of [0.92, 1, 1.08]) {
    assert.equal(blow('stonegnawer', 9 * s, 'edge', null), Math.max(1, Math.round(9 * 0.6 * s - 2)), `sword at spread ${s}`);
    assert.equal(blow('stonegnawer', 6 * s, 'weight', 'pick'), Math.round(6 * 2.25 * s - 2), `pick at spread ${s}`);
  }
});

test('a loosened stonegnawer has no plate; a staff throw on a shardling ignores half its 22', () => {
  assert.equal(blow('stonegnawer', 9, 'edge', null, true), Math.round(9 * 0.6));
  assert.equal(blow('shardling', 20, 'loose', null), Math.max(1, Math.round(20 * 1.5 - 22 * 0.5 * 0.5)));
  const r = crew(), t = put(r, 'thornling', 10.5, r.store.top, 10.5);
  assert.equal(apply(r.realm, t, MS_LOOSE, 2), false, 'growth does not take the loosened state');
});

test('an iron staff takes a Tama in four throws', () => {
  const r = crew(), m = put(r, 'gloomshade', 4.5, r.store.top + 1, 0.5), a = r.a;
  a.inv.slots[0] = { k: 'iron_staff', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv); a.stats.d.crit = 0;
  let throws = 0;
  for (; throws < 8 && m.active; throws++) {
    a.stats.mana = a.stats.maxMana;
    m.x = 4.5; m.z = 0.5; m.y = r.store.top + 0.2;
    fire(r.sim, a, a.body.x, a.body.y + a.body.eye, a.body.z, 1, 0, 0);
    for (let i = 0; i < 30; i++) r.realm.proj.tick(1 / 60);
  }
  assert.equal(m.active, false, 'the Tama is dead');
  assert.equal(throws, 4);
});

test('a player in iron plate takes half armour from a hex and burns 3 s', () => {
  const r = crew(), a = r.a;
  a.inv.armor[0] = { k: 'iron_melee_0', n: 1 }; a.inv.armor[1] = { k: 'iron_melee_1', n: 1 }; a.inv.armor[2] = { k: 'iron_melee_2', n: 1 };
  a.inv.touch(); a.stats.recompute(a.inv); a.stats.d.dodge = 0;
  const def = a.stats.d.def, hp = a.stats.hp;
  assert.ok(def > 0);
  const took = hurtPlayer(r.sim, a, 20, 0, 0, 'hex', null, 4, 'fire');
  assert.equal(took, Math.max(1, Math.round(20 - def * 0.5 * 0.5)));
  assert.equal(a.stats.hp, hp - took);
  assert.equal(a.stats.burnT, 3);
  a.stats.hurtT = 0;
  const edge = hurtPlayer(r.sim, a, 20, 0, 0, 'x', null, 4, 'edge');
  assert.equal(edge, Math.max(1, Math.round(20 - def * 0.5)), 'an edge counts the armour in full');
});
