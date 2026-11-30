// Plan B `arena1`: the six posts are whole oaks, and the first floor is taken from the spawn; and the assertions its
// `site.sight`, `codex.seen`, `codex.born` and `codex.sand` lines make, at 300 floors and more on the ground the real
// generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CS, CVOL, GEN } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { Climate } from '../../src/world/gen/climate';
import { stampTree } from '../../src/world/gen/overworld';
import { STRUCTS, firstStone, locate, structAt } from '../../src/world/gen/structures';
import { ChunkWriter } from '../../src/world/gen/types';
import { Faults, SEEDS, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena1')!;

test('arena1: a tree given its trunk height draws as before and only the trunk changes', () => {
  for (let i = 0; i < 200; i++) {
    const seed = 1000 + i * 7, x = 8, z = 8, y = 100;
    const a = new Uint8Array(CVOL), b = new Uint8Array(CVOL), c = new Uint8Array(CVOL);
    stampTree(new ChunkWriter(a, 0, 0), 0, x, y, z, seed);
    stampTree(new ChunkWriter(b, 0, 0), 0, x, y, z, seed, 6);
    stampTree(new ChunkWriter(c, 0, 0), 0, x, y, z, seed, undefined);
    assert.deepEqual(a, c, 'no trunk height: the tree of today');
    const at = (u: Uint8Array, xx: number, yy: number, zz: number): number => u[((((zz & 15) << 4) | (xx & 15)) << 8) | yy];
    for (let k = 1; k <= 6; k++) assert.equal(at(b, x, y + k, z), B.oak_log, `seed ${seed}: the trunk at ${k}`);
    // the crown is the same draw, hung over the trunk's top
    let th = 0;
    while (at(a, x, y + th + 1, z) === B.oak_log) th++;
    for (let zz = 0; zz < CS; zz++) for (let xx = 0; xx < CS; xx++) for (let yy = y + 1; yy < y + 16; yy++) {
      const la = at(a, xx, yy, zz) === B.oak_leaves, lb = at(b, xx, yy + 6 - th, zz) === B.oak_leaves;
      if (!(xx === x && zz === z)) assert.equal(la, lb, `seed ${seed}: the crown at ${xx},${yy},${zz}`);
    }
  }
});

test('arena1: the first floor is a short walk from the spawn, and the nearest to it', () => {
  let se = 0;
  for (let i = 0; i < 100; i++) {
    const seed = SEEDS[i % SEEDS.length] + (i >= SEEDS.length ? 104729 * i : 0), cl = new Climate(seed), sp = cl.spawn;
    const o = locate('arena1', sp[0], sp[1], seed, cl, GEN)!, p = firstStone(cl, seed), d = Math.hypot(o[0] - sp[0], o[2] - sp[1]);
    assert.ok(d >= 100 && d <= 300, `seed ${seed}: the first floor ${d.toFixed(0)} strides off`);
    assert.ok(Math.abs(o[0] - p[0]) <= 18 && Math.abs(o[2] - p[1]) <= 18, `seed ${seed}: the nearest floor is the one moved to the point`);
    if (o[0] > sp[0] && o[2] > sp[1]) se++;
  }
  assert.ok(se >= 60 && se <= 90, `${se} of 100 south-east`);
});

test('arena1: worlds of version 1 keep the floor of region 0, 0 where it was', () => {
  for (const seed of SEEDS.slice(0, 20)) {
    const o = structAt(T, 0, 0, seed, new Climate(seed), 1)!;
    assert.ok(o[0] >= 70 && o[0] < 120 && o[2] >= 60 && o[2] < 110, `seed ${seed}: ${o}`);
  }
});

test('arena1: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const posts = ring(6, 11), shrooms = ring(6, 8, 0.5);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, trunk = new Set(posts.map(([dx, dz]) => `${dx},${dz}`));
    // site.sight: a floor of mossy stone
    let moss = 0, floor = 0;
    for (let dz = -13; dz <= 13; dz++) for (let dx = -13; dx <= 13; dx++) {
      if (dx * dx + dz * dz > 182 || trunk.has(`${dx},${dz}`)) continue;
      const b = g.get(x + dx, y, z + dz);
      floor++;
      if (b === B.moss_stone) moss++;
      else if (b !== B.grass) ok(false, `the floor at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`);
    }
    ok(moss * 2 > floor, `mossy stone is most of the floor: ${moss} of ${floor}`);
    // site.sight, codex.seen: six living oaks, standing where the posts would
    for (const [dx, dz] of posts) {
      for (let k = 0; k <= 5; k++) ok(g.get(x + dx, y + k, z + dz) === B.oak_log, `the oak at ${dx},${dz}: trunk at ${k}: ${g.key(x + dx, y + k, z + dz)}`);
      ok(g.get(x + dx, y + 6, z + dz) === B.oak_leaves, `the oak at ${dx},${dz} has leaves over its trunk`);
      let leaves = 0;
      for (let k = 3; k <= 9; k++) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (g.get(x + dx + a, y + k, z + dz + b) === B.oak_leaves) leaves++;
      ok(leaves >= 20, `the oak at ${dx},${dz} has a crown: ${leaves} leaves`);
      ok(g.get(x + dx, y - 1, z + dz) === B.dirt, `the oak at ${dx},${dz} stands in the ground`);
    }
    // codex.seen: glowing mushrooms ring the paving
    for (const [dx, dz] of shrooms) ok(g.get(x + dx, y + 1, z + dz) === B.glowshroom, `the mushroom at ${dx},${dz}: ${g.key(x + dx, y + 1, z + dz)}`);
    // site.sight, codex.seen: a stone on a dais of mossy brick in the middle
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) ok(g.get(x + dx, y + 1, z + dz) === B.mossy_bricks, `the dais at ${dx},${dz}`);
    ok(g.get(x, y + 2, z) === B.altar1, 'the stone on the dais');
    // the floor is open: nothing stands on it but the oaks, the mushrooms and the dais
    for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) {
      if (dx * dx + dz * dz > 156 || trunk.has(`${dx},${dz}`) || (Math.abs(dx) <= 1 && Math.abs(dz) <= 1)) continue;
      for (let k = 1; k <= 2; k++) {
        const b = g.get(x + dx, y + k, z + dz);
        if (b !== 0 && !(k === 1 && b === B.glowshroom && shrooms.some((s) => s[0] === dx && s[1] === dz))) ok(false, `open over the floor at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`);
      }
    }
  }
  assert.equal(f.list.length, 0, f.report());
});
