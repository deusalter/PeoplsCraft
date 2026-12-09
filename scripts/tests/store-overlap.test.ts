// No step 5 underground store overlaps a Sealed Store (`dungeon`) in 3D, so a store never overwrites a fitted room.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { Climate } from '../../src/world/gen/climate';
import { storePlan, type StorePlan } from '../../src/world/gen/stores';
import { STRUCTS, regionsNear, structAt } from '../../src/world/gen/structures';
import { Ground } from './sitelib';

const BY = new Map(STRUCTS.map((s) => [s.key, s]));
const DUNG = BY.get('dungeon')!;

function boxes(plan: StorePlan): [number, number, number, number, number, number][] {
  const out: [number, number, number, number, number, number][] = [];
  for (const r of plan.rooms) out.push([r.x - 1, r.y - 1, r.z - 1, r.x + r.w, r.y + r.h, r.z + r.d]);
  for (const h of plan.halls) out.push([h.x0 - 1, h.y0 - 1, h.z0 - 1, h.x1 + 1, h.y1 + 1, h.z1 + 1]);
  for (const [cx, cy, cz] of plan.cut) out.push([cx - 1, cy - 1, cz - 1, cx + 1, cy + 1, cz + 1]);
  return out;
}

function overlaps(a: StorePlan, b: StorePlan): boolean {
  const ba = boxes(a), bb = boxes(b);
  for (const [ax0, ay0, az0, ax1, ay1, az1] of ba)
    for (const [bx0, by0, bz0, bx1, by1, bz1] of bb)
      if (ax0 <= bx1 && ax1 >= bx0 && ay0 <= by1 && ay1 >= by0 && az0 <= bz1 && az1 >= bz0) return true;
  return false;
}

test('seed 9 dungeon (-26,-18) fitted room roof is not overwritten by a Sunk Store', () => {
  const g = new Ground(9, 0, 3);
  const dp = storePlan('dungeon', -26, -18, 9, g.cl, 3)!;
  assert.ok(dp, 'the dungeon exists');
  const fit = dp.rooms.find((r) => r.fitted)!;
  for (let z = fit.z - 1; z <= fit.z + fit.d; z++)
    for (let x = fit.x - 1; x <= fit.x + fit.w; x++)
      assert.equal(g.get(x, fit.y + fit.h, z), B.fitted_stone, `fitted roof intact at ${x},${fit.y + fit.h},${z}`);
});

test('no underground store overlaps a Sealed Store in 3D across seeds', () => {
  const hits: string[] = [];
  const kinds = ['sea_store', 'mud_store', 'sand_store', 'quarry_store'] as const;
  for (const seed of [9, 1, 2, 3]) {
    const cl = new Climate(seed);
    for (const sk of kinds) {
      const st = BY.get(sk)!, reach = st.long ? st.reach! : st.radius;
      for (let rz = -16; rz <= 16; rz++) for (let rx = -16; rx <= 16; rx++) {
        const o = structAt(st, rx, rz, seed, cl, 3);
        if (!o) continue;
        const sp = storePlan(sk, rx, rz, seed, cl, 3);
        if (!sp) continue;
        regionsNear(DUNG, o[0], o[2], reach + DUNG.radius + 4, (drx, drz) => {
          const dp = storePlan('dungeon', drx, drz, seed, cl, 3);
          if (dp && overlaps(sp, dp)) hits.push(`seed ${seed} ${sk}(${rx},${rz}) vs dungeon(${drx},${drz})`);
          return false;
        });
      }
    }
  }
  assert.deepEqual(hits, []);
});
