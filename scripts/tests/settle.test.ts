// Leave it to lie (docs/rpg/DESIGN.md 3.2, 3.10): gear in a shut chest near the floor of the world settles a rung for each
// round of the moon, slot by slot from each slot's own day.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Item } from '../../src/data/items';
import { settle, settleClock, settleShare } from '../../src/sim/bench';
import type { BlockEnt } from '../../src/sim/voxels';
import { crew } from './codexlib';
import { tx } from '../../src/core/text';

function chest(r: ReturnType<typeof crew>, y: number, x = 2): BlockEnt { return r.realm.setEnt(x, y, 2, 'chest', { s: new Array(27).fill(null) })!; }
/** Put `it` in slot `i` on `day`, as the host's op does. */
function put(r: ReturnType<typeof crew>, e: BlockEnt, i: number, it: Item | null, day: number): void {
  r.sim.shared.clock = day + 0.3;
  const before = (e.data.s as (Item | null)[]).map((q) => (q ? { ...q } : null));
  e.data.s[i] = it;
  settleClock(r.sim, r.realm, e.x, e.y, e.z, before, e);
}
function open(r: ReturnType<typeof crew>, e: BlockEnt, day: number): void { r.sim.shared.clock = day + 0.3; settle(r.sim, r.a, r.realm, e.x, e.y, e.z, e); }

test('a Dull sword at height 12 is plain after 8 days, and set after 16', () => {
  const r = crew(), e = chest(r, 12);
  put(r, e, 2, { k: 'iron_sword', n: 1, m: 'dull' }, 0);
  open(r, e, 7); assert.equal(e.data.s[2].m, 'dull');
  open(r, e, 8); assert.equal(e.data.s[2].m, undefined);
  open(r, e, 16); assert.ok(['keen', 'swift', 'heavy'].includes(e.data.s[2].m), String(e.data.s[2].m));
});
test('each slot keeps its own clock', () => {
  const r = crew(), e = chest(r, 12);
  put(r, e, 2, { k: 'iron_sword', n: 1, m: 'dull' }, 0);
  put(r, e, 5, { k: 'iron_melee_0', n: 1, m: 'brittle' }, 32);
  open(r, e, 33);
  assert.equal(e.data.s[5].m, 'brittle', 'the helm put in on day 32 has not lain a round');
  assert.notEqual(e.data.s[2].m, 'dull', 'the sword settled its own rounds');
  const r2 = crew(), e2 = chest(r2, 12);
  put(r2, e2, 2, { k: 'iron_sword', n: 1, m: 'dull' }, 0);
  put(r2, e2, 5, { k: 'iron_melee_0', n: 1 }, 1);
  put(r2, e2, 5, null, 3);
  open(r2, e2, 8); assert.equal(e2.data.s[2].m, undefined, 'taking the helm out did not reset the sword');
});
test('where it settles: full low down and in the hollow, half from 17 to 40, none higher or on the islands', () => {
  assert.equal(settleShare(0, 16), 1); assert.equal(settleShare(1, 120), 1);
  assert.equal(settleShare(0, 30), 0.5); assert.equal(settleShare(0, 60), 0); assert.equal(settleShare(2, 5), 0);
  let stepped = 0;
  for (let x = 0; x < 1000; x++) {
    const r = crew(), e = chest(r, 30, x);
    put(r, e, 0, { k: 'iron_sword', n: 1, m: 'keen' }, 0);
    open(r, e, 8);
    if (e.data.s[0].m === 'savage') stepped++;
  }
  assert.ok(Math.abs(stepped / 1000 - 0.125) < 0.035, `about half of 25%: ${stepped} of 1000`);
  const r = crew(), e = chest(r, 60);
  put(r, e, 0, { k: 'iron_sword', n: 1, m: 'dull' }, 0); open(r, e, 40);
  assert.equal(e.data.s[0].m, 'dull');
});
test('40 days apply 4 rounds, not 5; the same whoever opens it; a chest with no clocks settles nothing', () => {
  const r = crew(), e = chest(r, 5);
  put(r, e, 0, { k: 'iron_sword', n: 1, m: 'dull' }, 0);
  open(r, e, 40);
  assert.equal(e.data.ls[0], 40);
  const r2 = crew(), e2 = chest(r2, 5);
  put(r2, e2, 0, { k: 'iron_sword', n: 1, m: 'dull' }, 0);
  r2.sim.shared.clock = 40.3; settle(r2.sim, r2.b, r2.realm, e2.x, e2.y, e2.z, e2);
  assert.equal(e2.data.s[0].m, e.data.s[0].m);
  const r3 = crew(), e3 = chest(r3, 5);
  e3.data.s[0] = { k: 'iron_sword', n: 1, m: 'dull' };
  open(r3, e3, 40);
  assert.equal(e3.data.s[0].m, 'dull');
});
test('armour and trinkets climb their own ladders; old things, tools and stacks lie as they are', () => {
  const r = crew(), e = chest(r, 3);
  put(r, e, 0, { k: 'iron_melee_0', n: 1, m: 'brittle' }, 0);
  put(r, e, 1, { k: 'feather_charm', n: 1 }, 0);
  put(r, e, 2, { k: 'lees_jar', n: 1 }, 0);
  put(r, e, 3, { k: 'hunter_harness', n: 1 }, 0);
  put(r, e, 4, { k: 'iron_pickaxe', n: 1 }, 0);
  put(r, e, 5, { k: 'arrow', n: 20 }, 0);
  for (const i of [2, 3, 4, 5]) assert.equal(e.data.ls[i], null, `no clock for slot ${i}`);
  open(r, e, 8);
  assert.equal(e.data.s[0].m, undefined, 'Brittle to plain');
  assert.ok(['fleet', 'vital', 'arcane'].includes(e.data.s[1].m), `a plain trinket to Fleet, Vital or True: ${e.data.s[1].m}`);
  open(r, e, 16);
  assert.equal(e.data.s[0].m, 'warding', 'plain armour to Thick');
  assert.equal(e.data.s[3].m, undefined); assert.equal(e.data.s[4].m, undefined); assert.equal(e.data.s[2].m, undefined);
});
test('opening a chest again the same day applies no more rounds: those past 4 are lost, not banked', () => {
  const r = crew(), e = chest(r, 12);
  put(r, e, 2, { k: 'iron_sword', n: 1, m: 'dull' }, 0);
  open(r, e, 400);
  assert.equal(e.data.ls[2], 400, 'the day moves on by every whole round passed');
  const after = e.data.s[2].m;
  for (let i = 0; i < 12; i++) open(r, e, 400);
  assert.equal(e.data.ls[2], 400);
  assert.equal(e.data.s[2].m, after);
  open(r, e, 405); assert.equal(e.data.ls[2], 400, 'part of a round is kept');
  open(r, e, 409); assert.equal(e.data.ls[2], 408);
});

test('the codex line on settling says where it stops: nothing above height 40 on the living ground', () => {
  const line = tx('codex.seen:ground:settle');
  assert.equal(settleShare(0, 40), 0.5); assert.equal(settleShare(0, 41), 0);
  assert.match(line, /\b40\b/, line);
  assert.match(line, /hollow/, 'and every step in the hollow');
});
