// Plan A.3 `lone_tree` and its row of K.1, at 300 origins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILD_MAX, GEN } from '../../src/core/constants';
import { B, BLOCKS, BLOCK_BY_KEY } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { genChunk } from '../../src/sim/genjob';
import { FEEDER_LIGHT } from '../../src/sim/spawn';
import { STRUCTS, loneTree } from '../../src/world/gen/structures';
import { Faults, SEEDS, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'lone_tree')!;
const leafy = (id: number): boolean => BLOCKS[id].key.endsWith('_leaves');

test('lone tree: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 60), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  const heights = new Set<number>();
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, , z] = q.o, h0 = g.top(x, z), { th } = loneTree(x, z, q.seed);
    ok(g.cl.biomeAt(x, z) === BIOME.bloomvale, 'the origin is bloomvale');
    heights.add(th);
    ok(th >= 4 && th <= 7, 'a trunk 4 to 7 high');
    for (let k = 1; k <= th; k++) ok(g.get(x, h0 + k, z) === B.star_log, `island log ${k} over the top`);
    let leaves = 0;
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      if (dx * dx + dz * dz > 36) continue;
      const cx = x + dx, cz = z + dz, h = g.top(cx, cz);
      let crown = false;
      for (let y = h + 1; y <= BUILD_MAX; y++) {
        const id = g.get(cx, y, cz);
        if (BLOCKS[id].key.endsWith('_log')) ok(dx === 0 && dz === 0 && id === B.star_log && y <= h0 + th, `no other log at ${dx},${y - h},${dz} (${BLOCKS[id].key})`);
        if (leafy(id)) { ok(id === B.star_leaves, `no other leaf at ${dx},${y - h},${dz} (${BLOCKS[id].key})`); if (id === B.star_leaves) { crown = true; leaves++; } }
      }
      if (crown) ok(g.blockLight(cx, h + 1, cz) > FEEDER_LIGHT, `the spawn test refuses a feeder over the top at ${dx},${dz} (light ${g.blockLight(cx, h + 1, cz)})`);
    }
    ok(leaves > 20, 'island leaves in the crown');
    ok(g.get(x + 4, g.top(x + 4, z) + 1, z) === B.flower_white, 'a white flower at (x + 4, z)');
    ok(g.get(x - 4, g.top(x - 4, z + 1) + 1, z + 1) === B.flower_blue, 'a blue flower at (x - 4, z + 1)');
  }
  assert.equal(f.list.length, 0, f.report());
  // the row's test keeps only the trees under whose whole crown the spawn test finds light, and that holds for trunks of
  // 4 and 5 (departures, A.3 lone_tree): both are drawn, and no taller one stands
  assert.deepEqual([...heights].sort(), [4, 5], 'trunks of 4 and of 5');
});

test('lone tree: the island leaves drop island fruit, and the islands grow both flowers', () => {
  assert.ok(BLOCK_BY_KEY.get('star_leaves')!.drops.some((d) => d[0] === 'skyfruit'));
  for (const seed of SEEDS.slice(0, 8)) {
    let white = 0, blue = 0;
    for (let c = 0; c < 64 && !(white && blue); c++) {
      const g = genChunk(seed, 2, c % 8, c >> 3, GEN);
      for (let i = 0; i < g.blocks.length; i++) { if (g.blocks[i] === B.flower_white) white++; else if (g.blocks[i] === B.flower_blue) blue++; }
    }
    assert.ok(white && blue, `seed ${seed}: ${white} white, ${blue} blue`);
  }
});
