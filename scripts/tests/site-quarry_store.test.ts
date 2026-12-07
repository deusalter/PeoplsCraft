// K.1 for the Quarry Store (docs/rpg/DESIGN.md 9.3, 9.13), at 300 origins and more in worlds of version 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { quarryAxes } from '../../src/world/gen/structures';
import { checkStores } from './storesite';

test('quarry_store: the cut starts at the back face\'s middle cell and runs dark to two rooms, the housing room fitted', () => {
  const { f, all } = checkStores('quarry_store', 300, 60, (q, plan, ok) => {
    const [x, y, z] = q.o, g = q.g, { d, p } = quarryAxes(x, z, g.cl);
    const at = (a: number, b: number): [number, number] => [x + a * d[0] + b * p[0], z + a * d[1] + b * p[1]];
    const [fx, fz] = at(7, 0);
    ok(g.get(fx, y + 1, fz) === 0 && g.get(fx, y + 2, fz) === 0, 'the cut opens the back face\'s middle cell');
    ok(plan.rooms.length === 2 && plan.rooms[1].fitted && !plan.rooms[0].fitted, 'two rooms, the housing room fitted');
    // the cut: 34 strides, open from its floor to its roof, never stepping more than one, coming down to the rooms' floor
    const cut = plan.halls.slice(0, -1);
    ok(cut.length === 34, `${cut.length} strides of cut`);
    cut.forEach((h, i) => {
      for (let cz = h.z0; cz <= h.z1; cz++) for (let cx = h.x0; cx <= h.x1; cx++) for (let k = h.y0; k <= h.y1; k++) if (g.get(cx, k, cz) !== 0) { ok(false, `the cut is open at stride ${i + 7}, ${k - y}: ${g.key(cx, k, cz)}`); return; }
      if (i) ok(cut[i - 1].y0 - h.y0 <= 1 && cut[i - 1].y0 >= h.y0, `the cut steps one at most at stride ${i + 7}`);
    });
    ok(cut[cut.length - 1].y0 === plan.rooms[0].y, 'the cut comes down to the rooms\' floor');
    // in the rock: the ground stands to the shell's roof over every stride of the cut and every room
    for (const h of cut) {
      let out = 0;
      for (let cz = h.z0; cz <= h.z1; cz++) for (let cx = h.x0; cx <= h.x1; cx++) if (g.cl.heightAt(cx, cz) < h.y1 + 1) out++;
      if (out) { ok(false, `the cut stands out of the rock at ${h.x0},${h.z0}`); break; }
    }
    plan.rooms.forEach((r, i) => {
      let out = 0;
      for (let cz = r.z - 1; cz <= r.z + r.d; cz++) for (let cx = r.x - 1; cx <= r.x + r.w; cx++) if (g.cl.heightAt(cx, cz) < r.y + r.h) out++;
      ok(out === 0, `room ${i} stands out of the rock over ${out} columns`);
    });
    let lit = 0;
    for (let a = 7; a <= 40; a++) for (let b = -2; b <= 2; b++) for (let k = 0; k <= 4; k++) { const [cx, cz] = at(a, b); if (g.get(cx, y + k, cz) === B.torch || g.get(cx, y + k, cz) === B.lantern) lit++; }
    ok(lit === 0, 'the cut is unlit');
  });
  assert.ok(all.length >= 300, `${all.length} origins`);
  assert.equal(f.list.length, 0, f.report());
});
