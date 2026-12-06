// The ops of practice (docs/rpg/DESIGN.md 1.2, 1.5, 1.11): points, each refusal, forks, letting go and taking back, saves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { SK_ZERO } from '../../src/data/skills';
import { earned, free } from '../../src/sim/skills';
import { PlayerStats } from '../../src/sim/stats';
import { crew, kill, put } from './codexlib';
import { op, ranks } from './skillslib';

test('points: a level each from 2 to 32, and one for each of the eight paid for', () => {
  const r = crew(), st = r.a.stats;
  for (const [lv, n] of [[1, 0], [5, 4], [32, 31], [60, 31]]) { st.level = lv; assert.equal(earned(st), n, `level ${lv}`); }
  st.sb = 2; assert.equal(earned(st), 32, 'boss:2 paid');
  st.sb = 255; assert.equal(earned(st), 39, 'all eight at level 60');
});

test('a share of one of the eight gives a point the first time only', () => {
  const r = crew({ clock: 0.6 }), a = r.a, top = r.store.top;
  // past level 32, so the experience of the kill adds no point of its own
  a.stats.level = 40;
  assert.equal(earned(a.stats), 31);
  kill(r, put(r, 'b_maw', 2.5, top, 2.5), a);
  assert.equal(a.stats.sb, 2, 'the bit of boss 2');
  assert.equal(earned(a.stats), 32, '+1 for the share');
  kill(r, put(r, 'b_maw', 2.5, top, 2.5), a);
  assert.equal(earned(a.stats), 32, 'not again');
  // the eight pay every active player near them, striker or not (who), so b is paid for it too
  assert.equal(r.b.stats.sb, 2, 'b, beside it, paid as well');
});

test('a share of one of the eight paid through shared.owed gives its point at the next join', () => {
  const r = crew({ clock: 0.6 }), a = r.a, b = r.b, top = r.store.top;
  b.stats.level = 40;
  const m = put(r, 'b_maw', 2.5, top, 2.5);
  r.realm.mobs.hurt(m, 1, 0, 0, 0, false, b);
  // b's connection drops, the save commits and b leaves memory before the kill
  r.sim.leave(b, 'bye'); r.sim.players.delete('b');
  kill(r, m, a);
  assert.ok(r.sim.shared.owed.b, 'b is owed a share');
  const b2 = r.sim.join('b', 'B', null, false);
  assert.equal(b2.stats.sb, 2, 'the bit of boss 2 comes with the share');
  assert.equal(r.sim.shared.owed.b, undefined);
});

test('each refusal of 1.5 with its text', () => {
  const r = crew(), a = r.a;
  a.stats.level = 1;
  assert.deepEqual([op(a, 'learn', 'm1').ok, op(a, 'learn', 'm1').msg], [false, tx('skill.ui:no_points')]);
  a.stats.level = 30;
  for (let i = 0; i < 3; i++) assert.ok(op(a, 'learn', 'm1').ok);
  assert.equal(op(a, 'learn', 'm1').msg, tx('skill.ui:full'));
  assert.equal(op(a, 'learn', 'm4').msg, tx('skill.ui:needs_row'));
  assert.ok(op(a, 'learn', 'm3a').ok, 'row 2 opens at 3');
  assert.equal(op(a, 'learn', 'm3b').msg, tx('skill.ui:fork_taken'));
  assert.equal(op(a, 'letgo', 'm1').msg, tx('skill.ui:deeper_first'), 'm3a would stand on a closed row');
  assert.ok(op(a, 'letgo', 'm3a').ok);
  assert.equal(free(a.stats), 29 - 3 - 1, 'a let-go rank is not spent twice');
  assert.ok(op(a, 'keep', 'm3a').ok, 'taken back for nothing');
  assert.equal(free(a.stats), 29 - 4);
  assert.ok(op(a, 'letgo', 'm3a').ok); assert.ok(op(a, 'letgo', 'm1').ok);
});

test('no more than 13 let go before a dawn', () => {
  const r = crew(), a = r.a;
  a.stats.level = 60; a.stats.sb = 255;
  ranks(a, { m1: 3, m2: 3, m3a: 1, m4: 3, m5: 2, m6b: 1, r1: 3, r2: 3 });
  let n = 0;
  for (const id of ['m6b', 'm5', 'm5', 'm4', 'm4', 'm4', 'm3a', 'm2', 'm2', 'm2', 'm1', 'm1', 'm1', 'r1']) { const res = op(a, 'letgo', id); if (res.ok) n++; else assert.equal(res.msg, tx('skill.ui:too_many')); }
  assert.equal(n, 13);
});

test('save and load keep sk, sl and sb; a record without them opens with forty zeros and every point free', () => {
  const r = crew(), a = r.a;
  a.stats.level = 12; a.stats.sb = 5;
  op(a, 'learn', 'k1'); op(a, 'learn', 'k1'); op(a, 'letgo', 'k1');
  const rec = JSON.parse(JSON.stringify(a.stats.serialize()));
  const b = new PlayerStats(); b.load(rec);
  assert.equal(b.sk, a.stats.sk); assert.equal(b.sl, a.stats.sl); assert.equal(b.sb, 5);
  delete rec.sk; delete rec.sl; delete rec.sb;
  const c = new PlayerStats(); c.load(rec);
  assert.equal(c.sk, SK_ZERO); assert.equal(c.sl, SK_ZERO); assert.equal(free(c), 11);
});
