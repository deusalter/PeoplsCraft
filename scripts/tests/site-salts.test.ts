// Plan A.1, Salts: a choice that is not a row's placement takes no draw a row's placement uses, so nothing on the
// ground moves with it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hash01 } from '../../src/core/noise';
import { Climate } from '../../src/world/gen/climate';
import { fireWant } from '../../src/sim/fires';
import { firstStone } from '../../src/world/gen/structures';

const turn = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

test('the direction of a first stone off the south-east is not the x draw of arena1 region (9, 5)', () => {
  let n = 0, same = 0;
  for (let seed = 1; n < 40; seed++) {
    if (hash01(5, 101, 9, seed) < 0.75) continue;
    n++;
    const cl = new Climate(seed), sp = cl.spawn, p = firstStone(cl, seed);
    const a = turn(Math.atan2(p[1] - sp[1], p[0] - sp[0])), x = turn(hash01(9, 102, 5, seed) * Math.PI * 2);
    if (Math.min(Math.abs(a - x), 2 * Math.PI - Math.abs(a - x)) < 0.02) same++;
  }
  assert.ok(same < n / 2, `${same} of ${n} first stones point where the x draw of region (9, 5) does`);
});

test('the count of people at a fire is not the z draw of the fire_ring region its x and z name', () => {
  let n = 0, same = 0;
  for (let seed = 1; seed <= 4; seed++) for (let i = 0; i < 100; i++) {
    const x = -3000 + 61 * i, z = 2000 - 37 * i;
    n++;
    if (fireWant(x, z, seed) === 4 + Math.floor(hash01(x, 193, z, seed) * 3)) same++;
  }
  assert.ok(same < n * 0.6, `${same} of ${n} counts are the z draw of fire_ring`);
});
