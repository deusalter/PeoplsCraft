// Travel to the near end, and the fight rule of the map and the Recall Stone alike (docs/rpg/DESIGN.md 10.2, 10.5, 10.10).
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { onItem } from '../../src/sim/actions';
import type { BossState } from '../../src/sim/boss';
import { STEP } from '../../src/sim/clock';
import type { SimPlayer } from '../../src/sim/player';
import { hurtPlayer, tickSleep, useBed } from '../../src/sim/player';
import { playerInfo } from '../../src/sim/sim';
import { crew, play, put, rig, type Rig } from './codexlib';

const STONE = { k: 'recall_stone', n: 1 };
const secs = (r: Rig, s: number): void => { r.sim.shared.tick += Math.round(s / STEP); };
function told(r: Rig, p: SimPlayer): string[] { return r.ev.filter(([to, e]) => (to as { p?: number }).p === p.slot && e[0] === 't').map(([, e]) => e[1] as string); }
/** A bedroll at (x, top, z) that `p` lays a hand on by day. */
function bedroll(r: Rig, p: SimPlayer, x: number, z: number): [number, number, number] {
  const y = r.store.top;
  r.store.setBlock(x, y, z, B.bedroll);
  useBed(r.sim, p, x, y, z);
  return [x, y, z];
}
const travel = (r: Rig, p: SimPlayer): void => r.sim.handle(p, { t: 'travel' });
/** As the client is after a `tp`: in play again where the host put it. */
function arrive(p: SimPlayer): void { p.loading = false; p.clientReady = true; p.arriving = -1; p.pendingBed = false; }
const near = (p: SimPlayer, at: [number, number, number], d = 2.5): boolean => Math.hypot(p.body.x - (at[0] + 0.5), p.body.z - (at[2] + 0.5)) < d;
const clear = (p: SimPlayer): void => { p.inv.slots.fill(null); p.inv.touch(); };

test('travel with a stone in slot 20 sends the player to the bed and warms the stone 30 s; a second within 30 s is refused', () => {
  const r = crew(), a = r.a, bed = bedroll(r, a, 40, 40);
  clear(a); a.inv.slots[20] = { ...STONE }; a.body.teleport(300.5, r.store.top, -200.5);
  travel(r, a);
  assert.ok(near(a, bed), `at the bed (${a.body.x.toFixed(1)}, ${a.body.z.toFixed(1)})`);
  assert.equal(a.recallT, 30);
  assert.equal(a.inv.count('recall_stone'), 1, 'the stone is kept');
  arrive(a); a.body.teleport(300.5, r.store.top, -200.5); a.recallT = 12;
  travel(r, a);
  assert.ok(!near(a, bed), 'refused while warm');
  assert.ok(told(r, a).includes(tx('map.ui:cooling', { s: 12 })), told(r, a).join(' | '));
  assert.match(tx('map.ui:cooling', { s: 12 }), /\b12 seconds\b/, 'the wait is told in seconds');
});

test('refused with no stone in the pack', () => {
  const r = crew(), a = r.a; bedroll(r, a, 40, 40);
  clear(a); a.body.teleport(300.5, r.store.top, 0.5);
  travel(r, a);
  assert.equal(Math.round(a.body.x), 301);
  assert.ok(told(r, a).includes(tx('map.ui:no_stone')));
  assert.equal(a.recallT, 0);
});

test('a camp: b lays a hand on a bedroll a placed 900 strides off; from the hollow b travels there; a\'s roster shows it; once broken b\'s near end is the mouth', () => {
  const r = crew(), a = r.a, b = r.b;
  const camp = bedroll(r, a, 900, 4);
  useBed(r.sim, b, ...camp);
  assert.deepEqual(playerInfo(b).bed, camp, 'the roster entry the crew is sent names b\'s near end at the camp');
  assert.deepEqual(playerInfo(a).bed, camp);
  // b goes below
  const from = r.sim.realms[0].players; from.splice(from.indexOf(b), 1); r.sim.realms[1].players.push(b); b.dim = 1; b.body.teleport(-50.5, 60, 70.5);
  clear(b); b.inv.slots[30] = { ...STONE };
  travel(r, b);
  assert.equal(b.dim, 0, 'through goHome to the living ground');
  assert.ok(r.sim.realms[0].players.includes(b) && !r.sim.realms[1].players.includes(b));
  assert.ok(near(b, camp), `at the camp (${b.body.x.toFixed(1)}, ${b.body.z.toFixed(1)})`);
  assert.equal(b.recallT, 30);
  // the camp's bedroll is broken: at the next once-a-second look both near ends go back to the mouth
  r.store.setBlock(...camp, 0);
  tickSleep(r.sim);
  assert.equal(b.bed, null); assert.equal(a.bed, null);
  assert.equal(playerInfo(b).bed, null, 'the crew is told b has no near end but the mouth');
  arrive(b); b.recallT = 0; b.body.teleport(700.5, r.store.top, 0.5);
  travel(r, b);
  const ws = r.sim.shared.worldSpawn;
  assert.ok(Math.hypot(b.body.x - (ws[0] + 0.5), b.body.z - (ws[1] + 0.5)) < 1, 'travel with no bedroll goes to the mouth of the road');
});

test('refused 5 s after striking a creature, allowed once 10 s have passed; the stone used from the hand is refused alike', () => {
  const r = crew(), a = r.a, bed = bedroll(r, a, 40, 40);
  clear(a); a.inv.slots[0] = { ...STONE }; a.inv.sel = 0;
  const m = put(r, 'gloomshade', 60.5, r.store.top, 0.5);
  r.realm.mobs.hurt(m, 1, 0, 0, 0, false, a);
  r.realm.mobs.remove(m);
  secs(r, 5);
  travel(r, a);
  assert.ok(!near(a, bed) && a.recallT === 0, 'refused by the map');
  assert.ok(told(r, a).includes(tx('map.ui:fight')));
  a.useCredit = 10;
  assert.equal(onItem(r.sim, a, { t: 'item', seq: 1, slot: 0 }), 0, 'refused from the hand');
  assert.ok(!near(a, bed));
  secs(r, 5.1);
  travel(r, a);
  assert.ok(near(a, bed), 'allowed once the fight is over');
});

test('a blow taken from a creature counts as a fight too', () => {
  const r = crew(), a = r.a, bed = bedroll(r, a, 40, 40);
  clear(a); a.inv.slots[5] = { ...STONE };
  const m = put(r, 'gloomshade', 1.5, r.store.top, 0.5);
  assert.ok(hurtPlayer(r.sim, a, 3, m.x, m.z, 'gloomshade', m) > 0, 'the touch landed');
  r.realm.mobs.remove(m);
  secs(r, 9);
  travel(r, a);
  assert.ok(!near(a, bed), '9 s after the touch');
  secs(r, 1.1);
  travel(r, a);
  assert.ok(near(a, bed), '10 s after it');
});

test('refused while a hostile within 12 strides has the player as its target; one 13 off, or after nobody, does not hold it', () => {
  const r = crew(), a = r.a, bed = bedroll(r, a, 40, 40);
  clear(a); a.inv.slots[5] = { ...STONE }; a.body.teleport(0.5, r.store.top, 0.5);
  const m = put(r, 'gloomshade', 10.5, r.store.top, 0.5);
  m.tp = a;
  travel(r, a);
  assert.ok(!near(a, bed), 'a Tama 10 strides off after a');
  m.tp = null;
  m.x = 13.6; travel(r, a);
  assert.ok(near(a, bed), 'after nobody, travel goes');
  arrive(a); a.recallT = 0; a.body.teleport(0.5, r.store.top, 0.5); m.tp = a; m.x = 13.6;
  travel(r, a);
  assert.ok(near(a, bed), 'after a but 13 strides off: no fight');
});

test('a great feeder whose strikers include the player holds travel 20 s from the player\'s last blow on it', () => {
  const r = crew(), a = r.a, bed = bedroll(r, a, 40, 40);
  clear(a); a.inv.slots[5] = { ...STONE };
  const m = put(r, 'gloomshade', 200.5, r.store.top, 0.5);
  m.boss = { parts: new Set([a.id]), hitAt: new Map([[a.id, r.sim.tick]]) } as unknown as BossState;
  secs(r, 15);
  travel(r, a);
  assert.ok(!near(a, bed), '15 s after the last blow on it');
  m.boss.parts.delete(a.id); travel(r, a);
  assert.ok(near(a, bed), 'not among its strikers: free to go');
  arrive(a); a.recallT = 0; a.body.teleport(0.5, r.store.top, 0.5);
  m.boss.parts.add(a.id); secs(r, 6);
  travel(r, a);
  assert.ok(near(a, bed), '21 s after: free to go');
});

test('a player loading or dead does not travel, and is told nothing', () => {
  const r = rig(), a = play(r, 'a', 0.5, r.store.top, 0.5), bed = bedroll(r, a, 40, 40);
  clear(a); a.inv.slots[5] = { ...STONE };
  a.loading = true; travel(r, a);
  assert.ok(!near(a, bed));
  a.loading = false; a.stats.hp = 0; a.stats.dead = true; travel(r, a);
  assert.ok(!near(a, bed));
  assert.equal(told(r, a).filter((t) => t !== tx('toast:bed_set')).length, 0);
});
