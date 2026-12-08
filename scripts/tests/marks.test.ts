// The crew's marks (docs/rpg/DESIGN.md 10.2, 10.5, 10.10).
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkC2S } from '../../src/net/validate';
import type { C2S, MarkWire, S2C } from '../../src/net/protocol';
import { addMark } from '../../src/sim/known';
import { marksWire } from '../../src/sim/rpgstate';
import { crew } from './codexlib';

function heard(r: ReturnType<typeof crew>): S2C[] {
  const l: S2C[] = [];
  (r.sim.sink as { broadcast(m: S2C): void }).broadcast = (m) => { l.push(m); };
  return l;
}
const lastMarks = (l: S2C[]): MarkWire[] => (l.filter((m) => m.t === 'marks').at(-1) as Extract<S2C, { t: 'marks' }>).l;

test('a sets a mark the crew is told of; b removes it', () => {
  const r = crew(), l = heard(r);
  r.a.online = true; r.b.online = true;
  r.sim.handle(r.a, { t: 'mark', d: 0, x: 120, z: -40, i: 2 });
  assert.deepEqual(r.sim.shared.marks, [{ id: 1, by: 'a', d: 0, x: 120, z: -40, i: 2 }]);
  assert.deepEqual(lastMarks(l), [[1, 0, 120, -40, 2, r.a.slot]], 'everyone is told, with the setter by seat');
  const rev = r.sim.rpgRev;
  r.sim.handle(r.b, { t: 'unmark', id: 1 });
  assert.deepEqual(r.sim.shared.marks, []);
  assert.deepEqual(lastMarks(l), []);
  assert.ok(r.sim.rpgRev > rev, 'a solo tab saves it');
  const n = l.length;
  r.sim.handle(r.b, { t: 'unmark', id: 5 });
  assert.equal(l.length, n, 'removing a mark that is not there tells nobody');
});

test('the 33rd mark drops the oldest and takes the id it freed', () => {
  const r = crew(); heard(r);
  for (let k = 0; k < 32; k++) r.sim.handle(r.a, { t: 'mark', d: 0, x: k, z: 0, i: k % 8 });
  assert.deepEqual(r.sim.shared.marks!.map((m) => m.id), Array.from({ length: 32 }, (_, k) => k + 1));
  r.sim.handle(r.b, { t: 'mark', d: 1, x: 999, z: 9, i: 7 });
  const l = r.sim.shared.marks!;
  assert.equal(l.length, 32);
  assert.equal(l.some((m) => m.x === 0 && m.d === 0), false, 'the oldest is gone');
  assert.deepEqual(l.at(-1), { id: 1, by: 'b', d: 1, x: 999, z: 9, i: 7 }, 'the newest holds the freed id 1');
});

test('ten thousand adds and removes never give an id above 32 or below 1, nor two marks one id', () => {
  const l: { id: number; by: string; d: number; x: number; z: number; i: number }[] = [];
  let s = 7;
  const rnd = (): number => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  for (let k = 0; k < 10000; k++) {
    if (l.length && rnd() < 0.45) l.splice(Math.floor(rnd() * l.length), 1);
    else { const m = addMark(l, 'a', 0, k, k, k % 8); assert.ok(m.id >= 1 && m.id <= 32, `id ${m.id}`); }
    assert.ok(l.length <= 32);
    assert.equal(new Set(l.map((m) => m.id)).size, l.length);
  }
});

test('the host writes the setter, whatever the message carries, and tells a setter who left as no seat', () => {
  const r = crew(); heard(r);
  r.sim.handle(r.b, { t: 'mark', d: 0, x: 1, z: 2, i: 0, by: 'a' } as unknown as C2S);
  assert.equal(r.sim.shared.marks![0].by, 'b');
  assert.equal(checkC2S({ t: 'mark', d: 0, x: 1, z: 2, i: 0, by: 'a' }), null, 'a forged field does not pass the check at all');
  r.b.online = false;
  assert.equal(marksWire(r.sim)[0][5], 0, 'a setter not online is seat 0');
});

test('every field of mark and unmark is checked', () => {
  const ok = (m: unknown): boolean => checkC2S(m) !== null;
  assert.ok(ok({ t: 'mark', d: 2, x: -500000, z: 500000, i: 7 }));
  assert.ok(ok({ t: 'mark', d: 0, x: 0, z: 0, i: 0 }));
  for (const bad of [
    { t: 'mark', d: 3, x: 0, z: 0, i: 0 }, { t: 'mark', d: -1, x: 0, z: 0, i: 0 }, { t: 'mark', d: 0.5, x: 0, z: 0, i: 0 },
    { t: 'mark', d: 0, x: 500001, z: 0, i: 0 }, { t: 'mark', d: 0, x: 0, z: -500001, i: 0 }, { t: 'mark', d: 0, x: 1.5, z: 0, i: 0 },
    { t: 'mark', d: 0, x: 0, z: 0, i: 8 }, { t: 'mark', d: 0, x: 0, z: 0, i: -1 }, { t: 'mark', d: 0, x: '0', z: 0, i: 0 }, { t: 'mark', d: 0, x: 0, z: 0 },
  ]) assert.equal(ok(bad), false, JSON.stringify(bad));
  assert.ok(ok({ t: 'unmark', id: 1 }) && ok({ t: 'unmark', id: 32 }));
  for (const bad of [{ t: 'unmark', id: 33 }, { t: 'unmark', id: 0 }, { t: 'unmark', id: 2.5 }, { t: 'unmark' }, { t: 'unmark', id: 1, x: 1 }]) assert.equal(ok(bad), false, JSON.stringify(bad));
  assert.ok(ok({ t: 'travel' }));
  assert.equal(ok({ t: 'travel', x: 1, z: 1 }), false, 'travel names no place');
});

test('a setter who leaves, and a newcomer given the seat they had: every mirror is told again, and none names the newcomer', () => {
  const r = crew(), l = heard(r);
  r.a.online = true; r.b.online = true;
  r.sim.handle(r.a, { t: 'mark', d: 0, x: 120, z: -40, i: 2 });
  const seat = r.a.slot;
  r.sim.leave(r.a, 'bye');
  r.sim.step();
  assert.deepEqual(lastMarks(l), [[1, 0, 120, -40, 2, 0]], 'told that the setter is not online');
  const c = r.sim.join('c', 'c', null, false);
  c.online = true;
  assert.equal(c.slot, seat, 'the newcomer has the seat the setter had');
  r.sim.step();
  assert.deepEqual(lastMarks(l), [[1, 0, 120, -40, 2, 0]], 'still nobody\'s');
  const n = l.filter((m) => m.t === 'marks').length;
  r.sim.step();
  assert.equal(l.filter((m) => m.t === 'marks').length, n, 'nothing again while nothing changes');
  r.sim.resume(r.a);
  r.sim.step();
  assert.deepEqual(lastMarks(l), [[1, 0, 120, -40, 2, r.a.slot]], 'the setter back, at the seat they have now');
  assert.notEqual(r.a.slot, seat);
});
