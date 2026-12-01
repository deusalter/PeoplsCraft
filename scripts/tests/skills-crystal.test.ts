// Crystal-work (docs/rpg/DESIGN.md 1.2, 1.11): Loosen, Split throw, Overdrive and Loosen stone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RpgMirror, type RpgLink } from '../../src/client/rpg';
import { B } from '../../src/data/blocks';
import { MS_LOOSE, msIndex } from '../../src/data/states';
import { fire } from '../../src/sim/actions';
import type { Proj } from '../../src/sim/projectiles';
import { breakTime } from '../../src/sim/rules';
import { projBlock, projHit } from '../../src/sim/skills';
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
