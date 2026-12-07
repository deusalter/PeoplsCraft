// Friends' tags, pips and a ping laid out as one set (DIRECTION 5.25): nothing printed over another's letters.
import assert from 'node:assert/strict';
import test from 'node:test';
import { layTags } from '../../src/ui/play/crew';
import { ping } from '../../src/ui/kit/parts/plates';

type B = { x: number; y: number; w: number; h: number };
const meet = (a: B, b: B): boolean => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;

test('two tags at one place: the farther is pushed under the nearer, clear', () => {
  const near = { x: 260, y: 100, w: 40, h: 15 }, far = { x: 256, y: 104, w: 90, h: 15 };
  const out = layTags([{ d: 9, n: far, pip: false }, { d: 5, n: near, pip: false }]);
  assert.equal(out.length, 2);
  assert.equal(out[0], near);
  assert.ok(!meet(out[0], out[1]));
  assert.equal(out[1].y, near.y + near.h + 2);
});

test('a pip that meets a tag is left out; one clear of it stays', () => {
  const tag = { x: 260, y: 100, w: 90, h: 15 };
  const out = layTags([{ d: 5, n: tag, pip: false }, { d: 40, n: { x: 262, y: 102, w: 7, h: 7 }, pip: true }, { d: 50, n: { x: 10, y: 10, w: 7, h: 7 }, pip: true }]);
  assert.deepEqual(out.map((r) => r.x), [260, 10]);
});

test("a ping's distance with no clear place is left out", () => {
  const tags = [{ x: 200, y: 90, w: 120, h: 40 }];
  const p = ping({ cx: 260, y: 100, seat: 2, metres: 15, avoid: [{ x: 0, y: 0, w: 9, h: 9 }, ...tags] });
  assert.equal(p.w, 9);
  assert.equal(p.h, 6);
});
