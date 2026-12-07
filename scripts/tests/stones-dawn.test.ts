// docs/rpg/DESIGN.md 11.2, 12: at first light a held night pays 200 + 150 n to each player in the reach and to each with
// five kills of the draw, wherever they are; h +40 and s -30; one Spent Charge lies on the altar, taken with an empty hand.
// One left there to the next dusk and not held again is judged: h -10, gone, and after boss:8 the dusk pack is half again.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { altarUse, duskPack, sitterBody, sitting } from '../../src/sim/stones';
import type { WorldRecord } from '../../src/sim/storage';
import { altarOf, charge, type StoneRig, sitRig, stoneRig } from './stoneslib';

/** No raid or moon from the dusk roll, and none of their creatures. */
function quiet(r: StoneRig): void {
  const mobs = r.sim.realms[0].mobs;
  r.sim.shared.events.a = null; mobs.pressure = 0;
  for (const m of mobs.list) if (m.active && m.event) mobs.remove(m);
}
/** Hold the first kind's stone with a heartroot and carry the night to just before first light. */
function heldNight(r: StoneRig, a: ReturnType<typeof sitRig>['a'], n = 1, item = 'heartroot', until = 0.9785): void {
  assert.equal(charge(r, a, n, item), true);
  r.to(0.5199); r.second(); quiet(r);
  r.to(0.53); r.second();
  r.to(until); r.second();
  assert.equal(r.sim.shared.night!.held!.length, 1, 'held to first light');
}
/** A player's experience counted from level 1. */
function total(p: ReturnType<typeof sitRig>['a']): number {
  const st = p.stats, lv = st.level, xp = st.xp;
  let n = xp;
  for (st.level = 1; st.level < lv; st.level++) n += st.xpNeeded();
  st.level = lv;
  return n;
}

test('first light pays each player in the reach and each with five kills of the draw; h +40, s -30; a Spent Charge on the altar', () => {
  const { r, a } = sitRig([1]);
  const [x, y, z] = altarOf(r, 1);
  const b = r.join('b', x + 0.5 + 300, z + 0.5), c = r.join('c', x + 0.5 - 300, z + 0.5), d = r.join('d', x + 0.5, z + 0.5 + 300);
  heldNight(r, a);
  const h = r.sim.shared.night!.held![0];
  assert.ok(h.H > 0, 'held to first light');
  h.kills = { b: 5, c: 4, d: 6 };
  r.sim.leave(d, 'bye');
  r.sim.players.delete('d');
  const st0 = { ...r.sim.shared.standing! }, day = Math.floor(r.sim.shared.clock);
  const paid = tx('toast:night_paid', { n: 350 });
  while (r.sim.shared.clock % 1 < 0.98) r.second();
  assert.ok(r.said(a).includes(paid), 'Ada in the reach is paid 350');
  assert.ok(r.said(b).includes(paid), 'Bea, far off with five kills, is paid');
  assert.ok(!r.said(c).includes(paid), 'Cora with four is not');
  assert.equal(r.sim.shared.owed.d?.xp, 350, 'Dan, gone with six, is owed it');
  assert.equal(r.sim.shared.standing!.h - st0.h, 40, 'h +40');
  assert.equal(r.sim.shared.standing!.s - st0.s, -30, 's -30');
  assert.deepEqual(r.sim.shared.spent, [{ n: 1, x, y, z, day }], 'one Spent Charge lies on the altar');
  assert.equal(r.sim.shared.stones![1].held, day, 'the day of the hold is kept');
  assert.equal(r.sim.shared.night!.held!.length, 0, 'the hold is over');
  assert.equal(sitting(r.sim, 'smith'), false);
  assert.equal(sitterBody(r.sim, 'smith'), null, 'the smith walks home');
  assert.ok(r.ev.some(([to, e]) => (to as { p?: number }).p === a.slot && e[0] === 'n' && e[1] === tx('banner:held_dawn')), 'Ada sees the dawn banner');
  const d2 = r.join('d', x + 0.5, z + 0.5 + 300);
  assert.equal(total(d2), 350, 'Dan, joining again, is paid 350 through shared.owed');
  assert.equal(r.sim.shared.owed.d, undefined, 'and owed nothing more');
});

test('first light at a stone of the eighth kind pays 1400, whatever the charge', () => {
  const { r, a } = sitRig([8]);
  const x0 = total(a);
  heldNight(r, a, 8, 'cairn_heart');
  while (r.sim.shared.clock % 1 < 0.98) r.second();
  assert.ok(r.said(a).includes(tx('toast:night_paid', { n: 1400 })), 'Ada in the reach is paid 1400');
  assert.equal(total(a) - x0, 1400, 'as experience');
  assert.equal(a.inv.coins, 0, 'and no coins');
  const o = sitRig([1]);
  heldNight(o.r, o.a, 1, 'cairn_heart');
  while (o.r.sim.shared.clock % 1 < 0.98) o.r.second();
  assert.ok(o.r.said(o.a).includes(tx('toast:night_paid', { n: 350 })), 'a cairn heart at the first kind\'s stone pays the first kind\'s 350');
});

test('a restart at 0.8 keeps the kills of the draw and the pay', () => {
  const { r, a } = sitRig([1]);
  const [x, , z] = altarOf(r, 1);
  const b = r.join('b', x + 0.5 + 300, z + 0.5);
  heldNight(r, a, 1, 'heartroot', 0.8);
  r.sim.shared.night!.held![0].kills = { b: 5 };
  const state = JSON.parse(JSON.stringify(r.sim.exportShared())) as WorldRecord['state'];
  r.sim.leave(a, 'bye'); r.sim.leave(b, 'bye');
  const q = stoneRig({ state });
  const a2 = q.join('a', a.body.x, a.body.z), b2 = q.join('b', x + 0.5 + 300, z + 0.5);
  assert.deepEqual(q.sim.shared.night?.held?.[0]?.kills, { b: 5 }, 'the kills are in the save');
  const xa = total(a2), xb = total(b2);
  while (q.sim.shared.clock % 1 < 0.98) q.second();
  const paid = tx('toast:night_paid', { n: 350 });
  assert.ok(q.said(a2).includes(paid), 'Ada in the reach is paid after the restart');
  assert.ok(q.said(b2).includes(paid), 'Bea, with five kills from before the restart, is paid');
  assert.equal(total(a2) - xa, 350);
  assert.equal(total(b2) - xb, 350);
});

test('a host stopped in the last second before first light still pays the night when it comes up again', () => {
  const { r, a } = sitRig([1]);
  heldNight(r, a, 1, 'heartroot', 0.97);
  r.to(0.9795);
  const state = JSON.parse(JSON.stringify(r.sim.exportShared())) as WorldRecord['state'];
  r.sim.leave(a, 'bye');
  const q = stoneRig({ state });
  const a2 = q.join('a', a.body.x, a.body.z);
  for (let i = 0; i < 4; i++) q.second();
  assert.ok(q.sim.shared.clock % 1 > 0.98, 'first light has come');
  assert.ok(q.said(a2).includes(tx('toast:night_paid', { n: 350 })), 'Ada is paid');
  assert.equal(q.sim.shared.spent?.length, 1, 'the Spent Charge lies on the altar');
  assert.equal(q.sim.shared.night?.held?.length, 0, 'the stone is let go');
});

test('the Spent Charge is taken with an empty hand, once', () => {
  const { r, a } = sitRig([1]);
  const [x, y, z] = altarOf(r, 1);
  heldNight(r, a);
  while (r.sim.shared.clock % 1 < 0.98) r.second();
  r.sim.shared.clock = Math.floor(r.sim.shared.clock) + 1.2;
  a.inv.slots[0] = { k: 'heartroot', n: 1 }; a.inv.sel = 0; a.inv.touch();
  const use = (): boolean => altarUse(r.sim, a, 1, x, y, z);
  assert.equal(use(), false, 'by day a heartroot is not laid');
  assert.ok(r.said(a).includes(tx('stone.ui:spent')), 'Ada is told the stone is spent');
  a.inv.slots[0] = null; a.inv.touch();
  assert.equal(use(), true);
  assert.equal(a.inv.count('spent_charge'), 1, 'in the pack');
  assert.equal(r.sim.shared.spent!.length, 0);
  assert.equal(use(), false, 'nothing more to take');
});

test('a Spent Charge left to the next dusk: h -10 and gone; after boss:8 with nothing held the dusk pack is half again', () => {
  const { r, a } = sitRig([1], { flags: ['boss:8'] });
  heldNight(r, a);
  while (r.sim.shared.clock % 1 < 0.98) r.second();
  r.sim.shared.clock = Math.floor(r.sim.shared.clock) + 1.45;
  r.second();
  const h0 = r.sim.shared.standing!.h;
  r.to(0.5);
  assert.equal(duskPack(r.sim), 1.5, 'the pack is half again');
  assert.equal(r.sim.shared.standing!.h - h0, -10, 'h -10');
  assert.equal(r.sim.shared.spent!.length, 0, 'the charge is gone');
  assert.equal(duskPack(r.sim), 0, 'once a dusk');
  const q = sitRig([1], { flags: ['boss:8'] });
  q.r.to(0.5);
  assert.equal(duskPack(q.r.sim), 1, 'with no charge left, the pack is the raid\'s own');
});
