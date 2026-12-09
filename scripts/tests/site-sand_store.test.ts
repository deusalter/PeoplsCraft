// K.1 for the Sand Store (docs/rpg/DESIGN.md 9.3, 9.13), at 300 origins and more in worlds of version 3.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, structAt } from '../../src/world/gen/structures';
import { checkStores } from './storesite';

const RING = STRUCTS.find((t) => t.key === 'fire_ring')!;
test('sand_store: under level desert, 64 from any fire\'s ring, four rooms full of sand, the hole down to deep rock', () => {
  const { f, all } = checkStores('sand_store', 300, 60, (q, plan, ok) => {
    const [x, , z] = q.o, g = q.g, h = g.cl.heightAt(x, z);
    ok(g.cl.biomeAt(x, z) === BIOME.desert, 'the origin is desert');
    ok(plan.rooms[0].y + plan.rooms[0].h === h - 8, 'the first room\'s roof 8 under the sand');
    const size = RING.cell * 16;
    for (let rz = Math.floor((z - 64) / size); rz <= Math.floor((z + 64) / size); rz++) for (let rx = Math.floor((x - 64) / size); rx <= Math.floor((x + 64) / size); rx++) {
      const o = structAt(RING, rx, rz, q.seed, g.cl, 3);
      if (o) ok(Math.hypot(o[0] - x, o[2] - z) >= 64, `a fire's ring ${Math.round(Math.hypot(o[0] - x, o[2] - z))} away`);
    }
    plan.rooms.forEach((r, i) => {
      ok(g.get(r.x + 1, r.y + 2, r.z + 6) === B.sand && g.get(r.x + 1, r.y + 3, r.z + 6) === 0, `room ${i} is sand to height 3`);
      let out = 0;
      for (let rz = r.z - 1; rz <= r.z + r.d; rz++) for (let rx = r.x - 1; rx <= r.x + r.w; rx++) if (g.cl.heightAt(rx, rz) < r.y + r.h + 2) out++;
      ok(out === 0, `room ${i} protrudes or breaks surface over ${out} columns`);
    });
    plan.halls.forEach((hl, i) => {
      let out = 0;
      for (let rz = hl.z0 - 1; rz <= hl.z1 + 1; rz++) for (let rx = hl.x0 - 1; rx <= hl.x1 + 1; rx++) if (g.cl.heightAt(rx, rz) < hl.y1 + 2) out++;
      ok(out === 0, `hall ${i} protrudes or breaks surface over ${out} columns`);
    });
    const r0 = plan.rooms[0];
    ok(g.get(r0.x + 4, r0.y - 4, r0.z + 4) === 0 && g.get(r0.x + 4, r0.y - 5, r0.z + 4) === B.deepstone, 'the hole goes down 4 into deep rock');
  });
  assert.ok(all.length >= 300, `${all.length} origins`);
  assert.equal(f.list.length, 0, f.report());
});
