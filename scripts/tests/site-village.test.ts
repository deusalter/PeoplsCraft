// K.1 for `village`, a row of before step 4 that the plan's table leaves out: the assertions its `site.sight`,
// `codex.seen` and `codex.read` lines make, at 300 villages and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { B, BLOCKS } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { LOOT } from '../../src/data/loot';
import { STRUCTS, villageHouses } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'village')!;

test('village: what its lines name stands at every village', () => {
  const all = originsOf(T, 300, 8, 12), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} villages`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, v = villageHouses(q.rx, q.rz, q.seed, g.cl, GEN)!;
    const bio = g.cl.biomeAt(x, z), post = bio === BIOME.desert ? B.sandstone : bio === BIOME.taiga ? B.pine_log : B.oak_log, roof = bio === BIOME.desert ? B.sandstone : B.thatch;
    // site.sight: a well with a lamp over it
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const rim = Math.abs(dx) === 2 || Math.abs(dz) === 2, corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      ok(g.get(x + dx, y, z + dz) === (rim ? B.cobble : B.water), `the well at ${dx},0,${dz}: ${g.key(x + dx, y, z + dz)}`);
      ok(g.get(x + dx, y + 1, z + dz) === (rim ? B.cobble : 0), `the well's rim at ${dx},1,${dz}: ${g.key(x + dx, y + 1, z + dz)}`);
      for (const k of [2, 3]) if (corner) ok(g.get(x + dx, y + k, z + dz) === post, `a post of the well at ${dx},${k},${dz}`);
      ok(g.get(x + dx, y + 4, z + dz) === roof, `the well's roof at ${dx},4,${dz}`);
    }
    ok(g.get(x, y + 3, z) === B.lantern, 'a lamp over the well');
    // codex.read: the lamp at the well is open on every side between the posts, so its light falls on the ground round it
    for (let k = 2; k <= 3; k++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      if ((Math.abs(dx) === 2 && Math.abs(dz) === 2) || (dx === 0 && dz === 0 && k === 3)) continue;
      ok(g.get(x + dx, y + k, z + dz) === 0, `open round the lamp at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`);
    }
    // site.sight: houses in a ring round it, every door facing it
    ok(v.houses.length >= 4 && v.houses.length <= 6, `${v.houses.length} houses`);
    const lamps = new Set([`${x},${y + 3},${z}`]);
    for (const h of v.houses) {
      const sx = h.face === 0 ? 1 : h.face === 1 ? -1 : 0, sz = h.face === 2 ? 1 : h.face === 3 ? -1 : 0, at = `the house at ${h.hx},${h.hz}`;
      const wx = x - h.hx, wz = z - h.hz;
      ok(sx * wx + sz * wz > 0 && Math.abs(sx ? wx : wz) >= Math.abs(sx ? wz : wx), `${at}: its door faces the well`);
      ok(Math.hypot(wx, wz) >= 12 && Math.hypot(wx, wz) <= 23, `${at}: in the ring`);
      const dx0 = h.hx + sx * h.hw, dz0 = h.hz + sz * h.hd, door = h.face < 2 ? B.door_z : B.door_x;
      for (const k of [1, 2]) ok(g.get(dx0, h.hy + k, dz0) === door, `${at}: the door at ${k}: ${g.key(dx0, h.hy + k, dz0)}`);
      // codex.seen: a crate, stocked; a lamp; a bedroll or a workbench
      const cx = h.hx - sx * (h.hw - 1) - (sx === 0 ? h.hw - 1 : 0), cz = h.hz - sz * (h.hd - 1) - (sz === 0 ? h.hd - 1 : 0), e = g.ent(cx, h.hy + 1, cz);
      ok(g.get(cx, h.hy + 1, cz) === B.crate && e?.kind === 'crate' && e.data === 'village', `${at}: a stocked crate`);
      const lx = h.hx + (sx === 0 ? h.hw - 1 : -sx * (h.hw - 1)), lz = h.hz + (sz === 0 ? 0 : -sz * (h.hd - 1)) + (sx === 0 ? 0 : h.hd - 1);
      ok(g.get(lx, h.hy + 1, lz) === B.lantern, `${at}: a lamp`);
      lamps.add(`${lx},${h.hy + 1},${lz}`);
      const fx = h.face < 2 ? h.hx : h.hx + 1, fz = h.face < 2 ? h.hz + 1 : h.hz, fu = g.get(fx, h.hy + 1, fz);
      ok(fu === (h.bed ? B.bedroll : B.workbench), `${at}: a bedroll or a workbench: ${g.key(fx, h.hy + 1, fz)}`);
    }
    // codex.read: the one lamp at the well, and nobody lives here
    for (let dz = -30; dz <= 30; dz++) for (let dx = -30; dx <= 30; dx++) for (let k = -6; k <= 10; k++) {
      if (dx * dx + dz * dz > 900) continue;
      const id = g.get(x + dx, y + k, z + dz);
      if (id === B.lantern && !lamps.has(`${x + dx},${y + k},${z + dz}`)) ok(false, `another lamp at ${dx},${k},${dz}`);
      if (id === B.brood_nest) ok(false, `a nest at ${dx},${k},${dz}`);
    }
  }
  assert.equal(f.list.length, 0, f.report());
});

test('village: the bedroll of a house is a bed, and the crates have loot', () => {
  assert.equal(BLOCKS[B.bedroll].use, 'bed');
  assert.ok(LOOT.village.entries.length > 0 && LOOT.village.rolls[0] > 0);
});
