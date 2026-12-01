// `eight.once` of plan D.3, decided in the fight itself: the woodland strongest's charge with a post of its floor between
// it and its target, the burrower coming up out of the sand while a Kīta it brought up is active, the hanging one's
// summon with a player within 12, the bait of the flier laid with its remains in a hand within 16 and in sight, and the
// crystal one's last phase bringing up its kind. Each is driven through the animal's own step (`bossTick`) or the
// altar's (`trySummon`) on a Sim with two players.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { type Attack, BOSSES } from '../../src/data/mobs';
import { trySummon } from '../../src/sim/actions';
import { bossTick } from '../../src/sim/boss';
import type { Mob } from '../../src/sim/mobs';
import { crew, open, put } from './codexlib';

type R = ReturnType<typeof crew>;
const spec = (key: string) => BOSSES.find((b) => b.key === key)!.boss!;
const attack = (key: string, phase: number, t: string, mob?: string): Attack => spec(key).phases[phase].attacks.find((a) => a.t === t && (!mob || (a as { mob?: string }).mob === mob))!;
/** An animal of `key` at (x, z) on the flat top, its altar at the origin, in a fight with Ada, doing `atk` from `t`. */
function fight(r: R, key: string, x: number, z: number, atk: Attack | null, t = 0, step = 0): Mob {
  const top = r.store.top, m = put(r, key, x, top, z), b = m.boss!;
  b.altar = [0, top - 1, 0]; b.init = true; b.parts.add(r.a.id); b.phase = 0;
  b.atk = atk; b.t = t; b.step = step;
  return m;
}

test('Vanahar: the charge begins its wind-up with a post of the floor within a stride of the line to its target', () => {
  const r = crew(), top = r.store.top;
  // the post at angle 0 of ringOf(6, 11): (11, 0) from the stone, its trunk the column (11.5, 0.5)
  r.a.body.teleport(17.5, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
  const m = fight(r, 'b_colossus', 5.5, 0.5, attack('b_colossus', 0, 'charge'));
  bossTick(r.realm, m, 0.02);
  assert.equal(m.boss!.step, 1, 'the wind-up began');
  assert.ok(open(r, 'b_colossus', 'once'));

  const q = crew();
  q.a.body.teleport(0.5, top, 7.5); q.b.body.teleport(-30.5, top, 30.5);
  const n = fight(q, 'b_colossus', 0.5, 0.5, attack('b_colossus', 0, 'charge'));
  bossTick(q.realm, n, 0.02);
  assert.equal(n.boss!.step, 1);
  assert.ok(!open(q, 'b_colossus', 'once'), 'no post within a stride of the line');

  // a post beyond the target is not between the two ends
  const s = crew();
  s.a.body.teleport(8.5, top, 0.5); s.b.body.teleport(-30.5, top, 30.5);
  const o = fight(s, 'b_colossus', 5.5, 0.5, attack('b_colossus', 0, 'charge'));
  bossTick(s.realm, o, 0.02);
  assert.ok(!open(s, 'b_colossus', 'once'), 'the post lies past the target');
});

test('Maruhar: it comes up out of the sand at the end of a burrow while a Kīta it brought up in this fight is active', () => {
  for (const mite of [null, 'of', 'own'] as const) {
    const r = crew(), top = r.store.top;
    r.a.body.teleport(4.5, top, 4.5); r.b.body.teleport(-30.5, top, 30.5);
    const m = fight(r, 'b_maw', 4.5, 4.5, attack('b_maw', 1, 'burrow'), 2.0, 1);
    m.y = top + 1;
    if (mite) { const k = put(r, 'dune_mite', 8.5, top, 8.5); if (mite === 'of') k.of = m.id; }
    bossTick(r.realm, m, 0.02);
    assert.equal(m.boss!.step, 2, 'it came up');
    assert.equal(open(r, 'b_maw', 'once'), mite === 'of', `with ${mite ?? 'no'} Kīta`);
  }
});

test('Guhamāt: its summon brings up at least one Kavak while a player is within 12 strides of it', () => {
  for (const [d, want] of [[10, true], [14, false]] as const) {
    const r = crew(), top = r.store.top;
    r.a.body.teleport(0.5 + d, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
    const m = fight(r, 'b_sporemother', 0.5, 0.5, attack('b_sporemother', 0, 'summon', 'sporeling'), 0.69);
    bossTick(r.realm, m, 0.02);
    assert.ok(r.realm.mobs.count((q) => q.def.key === 'sporeling') > 0, 'Kavak came up');
    assert.equal(open(r, 'b_sporemother', 'once'), want, `a player ${d} off`);
  }
});

test('Ratan: the enter of its last phase brings up its kind; the summons of the phases before open nothing', () => {
  const sp = spec('b_luminarch'), last = sp.phases.length - 1;
  const r = crew(), top = r.store.top;
  r.a.body.teleport(6.5, top, 0.5); r.b.body.teleport(-30.5, top, 30.5);
  const m = fight(r, 'b_luminarch', 0.5, 0.5, null);
  m.y = top + 2;
  m.hp = m.maxHp * (sp.phases[last - 1].below - 0.01);
  for (let i = 0; i < 20; i++) bossTick(r.realm, m, 0.05);
  assert.ok(!open(r, 'b_luminarch', 'once'), 'not before the last phase');
  m.hp = m.maxHp * (sp.phases[last].below - 0.01); m.boss!.atk = null;
  for (let i = 0; i < 20 && !open(r, 'b_luminarch', 'once'); i++) bossTick(r.realm, m, 0.05);
  assert.ok(r.realm.mobs.count((q) => q.def.key === 'shardling') > 0, 'Sakal came up');
  assert.ok(open(r, 'b_luminarch', 'once'));
});

test('Jīmūt: the bait is laid while a player holding its remains stands within 16 strides of the stone, in sight', () => {
  const lay = (d: number, wall: boolean, held: string): boolean => {
    const r = crew(), top = r.store.top;
    r.a.inv.slots[r.a.inv.sel] = { k: 'storm_kite', n: 1 };
    r.b.inv.slots[r.b.inv.sel] = { k: held, n: 1 };
    r.a.body.teleport(2.5, top, -2.5); r.b.body.teleport(0.5 + d, top, 0.5);
    if (wall) for (let y = top; y < top + 4; y++) for (let z = -3; z <= 3; z++) r.store.setBlock(4, y, z, B.stone);
    trySummon(r.sim, r.a, 5, 0, top - 1, 0);
    assert.ok(r.realm.mobs.boss(), 'the flier came');
    return open(r, 'b_regent', 'once');
  };
  assert.ok(lay(12, false, 'storm_plume'), 'its remains in a hand 12 off');
  assert.ok(!lay(20, false, 'storm_plume'), '20 off');
  assert.ok(!lay(12, true, 'storm_plume'), 'behind stone');
  assert.ok(!lay(12, false, 'feather'), 'another thing in the hand');
});

test('Kīta: the burrower withdraws while one is up, and only that opens it', () => {
  const r = crew(), top = r.store.top;
  const m = fight(r, 'b_maw', 4.5, 4.5, null);
  r.sim.codex.bossGone(r.realm, m);
  assert.ok(!open(r, 'dune_mite', 'once'), 'none was up');
  const q = crew(), n = fight(q, 'b_maw', 4.5, 4.5, null);
  put(q, 'dune_mite', 8.5, top, 8.5);
  q.sim.codex.bossGone(q.realm, n);
  assert.ok(open(q, 'dune_mite', 'once'));
  assert.ok(!open(q, 'sproutling', 'once'));
});
