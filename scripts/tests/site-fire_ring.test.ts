// Plan A.3 `fire_ring`: its own test (50 seeds, the walls of every house) and its row of K.1, at 300 origins and more
// on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, BLOCK_BY_KEY } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { STRUCTS, fireRing } from '../../src/world/gen/structures';
import { Faults, type Origin, SEEDS, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'fire_ring')!;
const NONE = ['chest', 'crate', 'bedroll', 'guest_bed', 'guest_bed_held', 'furnace', 'furnace_lit', 'emberforge', 'voidkiln', 'prism_crucible', 'eclipse_forge', 'lantern', 'workbench'].map((k) => B[k]);

/** Every wall cell of every house but its doorway, with what it holds. */
function walls(q: Origin, ok: (c: boolean, w: string) => void): void {
  const g = q.g, [x, y, z] = q.o, { houses } = fireRing(x, z, q.seed);
  ok(houses.length >= 6 && houses.length <= 10, `6 to 10 houses, not ${houses.length}`);
  for (const [i, h] of houses.entries()) {
    const ox = h.face === 0 ? 2 : h.face === 1 ? -2 : 0, oz = h.face === 2 ? 2 : h.face === 3 ? -2 : 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const cx = h.hx + dx, cz = h.hz + dz, at = `house ${i} at ${dx},${dz}`;
      ok(g.get(cx, y, cz) === B.sandstone, at + ': a sandstone floor');
      ok(g.get(cx, y + 3, cz) === B.sandstone, at + ': a sandstone roof');
      if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
      const door = dx === ox && dz === oz;
      for (let k = 1; k <= 2; k++) {
        if (door) ok(g.get(cx, y + k, cz) === (h.face < 2 ? B.door_z : B.door_x), `${at}: a door at ${k}`);
        else ok(g.get(cx, y + k, cz) === B.sandstone_bricks, `${at}: sandstone bricks at ${k}, not ${g.key(cx, y + k, cz)}`);
      }
    }
    // the doorway is in the wall nearer the fire
    const far = (h.hx + ox - x) ** 2 + (h.hz + oz - z) ** 2, near = (h.hx - x) ** 2 + (h.hz - z) ** 2;
    ok(far < near, `house ${i}: the door faces the fire`);
  }
}

test('fire ring: for 50 seeds, every house has sandstone bricks on every wall cell but its doorway', () => {
  const f = new Faults();
  const all = originsOf(T, 50 * 3, 50, 30), seeds = new Set(all.map((q) => q.seed));
  assert.ok(seeds.size >= 50 && SEEDS.length >= 50, `${seeds.size} seeds`);
  for (const q of all) walls(q, f.at(q));
  assert.equal(f.list.length, 0, f.report());
});

test('fire ring: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 30), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, { stacks } = fireRing(x, z, q.seed);
    ok(g.cl.biomeAt(x, z) === BIOME.desert, 'the origin is desert');
    ok(g.get(x, y + 1, z) === B.great_fire, 'the fire over the middle');
    ok(g.ent(x, y + 1, z)?.kind === 'fire', 'a block entity of kind fire at the fire');
    for (let dz = -16; dz <= 16; dz++) for (let dx = -16; dx <= 16; dx++) {
      const d = dx * dx + dz * dz;
      if (d <= 25) ok(g.get(x + dx, y, z + dz) === B.ash_glass, `ash glass at ${dx},${dz}`);
      if (d > 256) continue;
      for (let k = 1; k < 250; k++) { const id = g.get(x + dx, k, z + dz); if (NONE.includes(id)) ok(false, `a ${g.key(x + dx, k, z + dz)} at ${dx},${k},${dz}`); }
    }
    walls(q, ok);
    for (const s of stacks) for (const [a, b] of [[0, 0], [s.sx, 0], [0, s.sz], [s.sx, s.sz]]) for (let k = 1; k <= 2; k++) ok(g.get(s.cx + a, y + k, s.cz + b) === s.log, `a stack of ${s.log === B.oak_log ? 'oak' : 'kapok'} at ${s.cx + a - x},${k},${s.cz + b - z}`);
    ok(stacks[0].log === B.kapok_log && stacks[1].log === B.kapok_log && stacks[2].log === B.oak_log, 'two stacks of kapok and one of oak');
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(BLOCK_BY_KEY.get('ash_glass')!.drops.some((d) => d[0] === 'ash_token'), 'the glass drops a token');
});
