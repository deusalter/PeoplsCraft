// K.1 for `ruin`, a row of before step 4 that the plan's table leaves out: the assertions its `site.sight`,
// `codex.seen` and `codex.read` lines make, at 300 ruins and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'ruin')!;
const PAVE = new Set([B.moss_stone, B.cobble, B.stone_bricks]), WALL = new Set([B.mossy_bricks, B.stone_bricks]);

test('ruin: what its lines name stands at every ruin', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} ruins`);
  let nests = 0, bare = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o;
    let gaps = 0, walls = 0;
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4, nest = dx === 2 && dz === 2 && g.get(x + dx, y - 1, z + dz) === B.brood_nest;
      // site.sight: a paved floor; codex.read: nothing cut down into the rock
      if (!nest) ok(PAVE.has(g.get(x + dx, y, z + dz)), `the floor is paved at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`);
      for (let k = 1; k <= 3; k++) if (!(nest && k === 1)) ok(g.get(x + dx, y - k, z + dz) === B.cobble, `the footing at ${dx},${-k},${dz}: ${g.key(x + dx, y - k, z + dz)}`);
      if (!edge || (dx === 4 && dz === 0)) continue;
      // site.sight: walls with clean gaps; codex.seen: up to four high
      let h = 0;
      while (h < 5 && WALL.has(g.get(x + dx, y + 1 + h, z + dz))) h++;
      ok(h <= 4, `the wall at ${dx},${dz} stands no more than four high`);
      for (let k = h + 1; k <= 5; k++) if (g.get(x + dx, y + k, z + dz) !== 0) { ok(false, `clean over the wall at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`); break; }
      if (h === 0) gaps++; else walls++;
    }
    ok(gaps >= 1 && walls >= 1, `walls with gaps: ${walls} walls, ${gaps} gaps`);
    ok(g.get(x + 4, y + 1, z) === 0 && g.get(x + 4, y + 2, z) === 0, 'the doorway is open');
    // site.sight: a lamp on a pillar; codex.seen: a chest beside it
    ok(g.get(x, y + 1, z) === B.stone_bricks && g.get(x, y + 2, z) === B.stone_bricks && g.get(x, y + 3, z) === B.lantern, 'a lamp on a pillar');
    const e = g.ent(x - 2, y + 1, z - 2);
    ok(g.get(x - 2, y + 1, z - 2) === B.chest && e?.kind === 'chest' && e.data === 'ruin', 'the chest');
    // codex.seen: none of the stone is dressed; under some floors a nest
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) for (let k = -3; k <= 5; k++) if (g.get(x + dx, y + k, z + dz) === B.wardstone) ok(false, `dressed stone at ${dx},${k},${dz}`);
    if (g.get(x + 2, y - 1, z + 2) === B.brood_nest) {
      nests++;
      const n = g.ent(x + 2, y - 1, z + 2);
      ok(n?.kind === 'nest' && g.get(x + 2, y, z + 2) === 0, 'the nest lies under the floor, open over it');
    } else bare++;
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) for (let k = 0; k <= 5; k++) if (g.get(x + dx, y + k, z + dz) === B.brood_nest) ok(false, `a nest on or over the floor at ${dx},${k},${dz}`);
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(nests > 0 && bare > 0, `${nests} ruins with a nest, ${bare} without`);
});

test('ruin: its chest can hold gear and lees', () => {
  const keys = LOOT.ruin.entries.map((e) => e[0]);
  assert.ok(keys.some((k) => { const it = item(k) as { tool?: unknown; weapon?: unknown }; return !!(it.tool || it.weapon); }), 'gear');
  assert.ok(keys.includes('mana_crystal'), 'lees, set hard');
});
