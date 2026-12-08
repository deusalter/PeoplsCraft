// Crystal-work (docs/rpg/DESIGN.md 1.2, 1.11): Loosen, Split throw, Overdrive and Loosen stone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror, type RpgLink } from '../../src/client/rpg';
import { B } from '../../src/data/blocks';
import { MS_LOOSE, msIndex } from '../../src/data/states';
import { fire } from '../../src/sim/actions';
import type { Proj } from '../../src/sim/projectiles';
import { item } from '../../src/data/items';
import { breakTime } from '../../src/sim/rules';
import { projBlock, projHit } from '../../src/sim/skills';
import { toRecord } from '../../src/sim/player';
import { crew, put } from './codexlib';
import { ranks } from './skillslib';

const throwOf = (by: string) => ({ style: 'magic', harm: 'loose', by } as unknown as Proj);

test('Loosen at rank 3 holds a stonegnawer 6.5 s; Split throw loosens two more within 3', () => {
  const r = crew(), top = r.store.top, m = put(r, 'stonegnawer', 5.5, top, 0.5), m2 = put(r, 'stonegnawer', 7.5, top, 0.5), m3 = put(r, 'shardling', 5.5, top, 2.5), far = put(r, 'stonegnawer', 12.5, top, 0.5);
  ranks(r.a, { c2: 3, c3b: 1 });
  projHit(r.realm, throwOf('a'), m, r.a);
  assert.equal(m.stT[msIndex(MS_LOOSE)], 6.5);
  assert.ok(m2.st & MS_LOOSE); assert.ok(m3.st & MS_LOOSE);
  assert.equal(far.st & MS_LOOSE, 0);
});
test('Overdrive: at an empty arm a throw costs 4 life, and every fifth overdrives the arm', () => {
  const r = crew(), a = r.a;
  ranks(a, { c4: 1 });
  a.inv.slots[0] = { k: 'iron_staff', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv); a.stats.hp = 100;
  for (let i = 0; i < 5; i++) { a.stats.mana = 0; assert.equal(fire(r.sim, a, a.body.x, a.body.y + 1.6, a.body.z, 1, 0, 0), 1, `throw ${i + 1}`); }
  assert.equal(a.stats.hp, 80);
  assert.equal(a.stats.od, 1);
});
test('Overdrive\'s count of throws is kept through a save and a rejoin', () => {
  const r = crew(); let a = r.a;
  ranks(a, { c4: 1 });
  a.inv.slots[0] = { k: 'iron_staff', n: 1 }; a.inv.sel = 0; a.inv.touch(); a.stats.recompute(a.inv); a.stats.hp = 100;
  for (let i = 0; i < 4; i++) { a.stats.mana = 0; assert.equal(fire(r.sim, a, a.body.x, a.body.y + 1.6, a.body.z, 1, 0, 0), 1); }
  assert.equal(a.stats.od, 0);
  const rec = JSON.parse(JSON.stringify(toRecord(a, 0)));
  r.sim.leave(a, 'bye'); r.sim.players.delete('a');
  a = r.sim.join('a', 'A', rec, false); a.loading = false; a.arriving = -1; a.clientReady = true;
  a.stats.mana = 0;
  assert.equal(fire(r.sim, a, a.body.x, a.body.y + 1.6, a.body.z, 1, 0, 0), 1);
  assert.equal(a.stats.od, 1, 'the fifth throw, after the rejoin');
});
test('Loosen stone thirds the break time of dressed stone for 10 s, on the host and in the client\'s mirror', () => {
  const r = crew(), a = r.a, b = r.b, top = r.store.top;
  ranks(a, { c6a: 1 });
  r.store.setBlock(5, top, 0, B.wardstone);
  b.inv.slots[0] = { k: 'iron_pickaxe', n: 1 }; b.inv.sel = 0; b.inv.touch();
  const plain = breakTime(B.wardstone, b.inv, b.stats, b.modes, b.body);
  r.ev.length = 0;
  projBlock(r.realm, throwOf('a'), 5, top, 0);
  assert.equal(r.realm.isLoose(5, top, 0), true);
  assert.ok(Math.abs(breakTime(B.wardstone, b.inv, b.stats, b.modes, b.body, r.realm.isLoose(5, top, 0)) - plain / 3) < 1e-9);
  const lb = r.ev.find(([, e]) => e[0] === 'lb')![1];
  const h = new Map<string, (x: unknown) => void>(), link: RpgLink = { on: (t, fn) => { h.set(t, fn as (x: unknown) => void); } };
  const mir = new RpgMirror(); let now = 0; mir.connect(link, () => now);
  h.get('time')!({ t: 'time', tick: r.sim.tick });
  h.get('fx')!({ t: 'fx', l: [lb] });
  assert.equal(mir.isLoose(5, top, 0), true);
  now = 9900; assert.equal(mir.isLoose(5, top, 0), true);
  now = 10100; assert.equal(mir.isLoose(5, top, 0), false, 'ten seconds');
  r.sim.tick += 601; assert.equal(r.realm.isLoose(5, top, 0), false);
});
test('Steady hand at rank 3: the arm comes back 1.36 times as fast once 2 s pass without a throw, and a throw starts the count again', () => {
  const r = crew(), a = r.a, st = a.stats;
  a.inv.slots[0] = { k: 'iron_staff', n: 1 }; a.inv.sel = 0; a.inv.touch(); st.recompute(a.inv);
  const back = (): number => { st.mana = 0; st.tick(0.5, a.inv, false); return st.mana; };
  st.lastThrowT = 0; const plain = back();
  ranks(a, { c5: 3 });
  st.lastThrowT = 0; assert.equal(back(), plain, 'not within 2 s of a throw');
  for (let i = 0; i < 4; i++) st.tick(0.5, a.inv, false);
  assert.ok(st.lastThrowT >= 2, 'counted by tick');
  assert.ok(Math.abs(back() / plain - 1.36) < 1e-9);
  st.mana = st.maxMana;
  assert.equal(fire(r.sim, a, a.body.x, a.body.y + 1.6, a.body.z, 1, 0, 0), 1);
  assert.equal(st.lastThrowT, 0, 'a throw starts it again');
});
test('Clean line and Long throw: a throw costs 0.76 of its arm at rank 3, and flies 1.4 times as fast for half again as long', () => {
  const r = crew(), a = r.a, st = a.stats;
  a.inv.slots[0] = { k: 'iron_staff', n: 1 }; a.inv.sel = 0; a.inv.touch(); st.recompute(a.inv);
  const cost = item('iron_staff').weapon!.mana!;
  const one = (): { spent: number; speed: number; life: number } => {
    st.mana = st.maxMana; r.ev.length = 0;
    fire(r.sim, a, a.body.x, a.body.y + 1.6, a.body.z, 1, 0, 0);
    const ps = r.ev.find(([to, e]) => e[0] === 'ps' && 'p' in to)![1] as number[];
    return { spent: st.maxMana - st.mana, speed: Math.hypot(ps[6], ps[7], ps[8]), life: ps[9] };
  };
  const plain = one();
  assert.equal(plain.spent, cost);
  ranks(a, { c1: 3, c3a: 1 });
  const done = one();
  assert.ok(Math.abs(done.spent - cost * 0.76) < 1e-9);
  assert.ok(Math.abs(done.speed / plain.speed - 1.4) < 1e-9);
  assert.ok(Math.abs(done.life / plain.life - 1.5) < 1e-9, 'the ps carries the longer life');
});
