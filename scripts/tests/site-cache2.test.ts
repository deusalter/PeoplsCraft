// K.1 for `cache2`, the store of the islands, a row of before step 4 that the plan's table leaves out: the assertions
// its `site.sight`, `codex.seen` and `codex.read` lines make, at 300 stores and more on the ground the real generator
// makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { STRUCTS } from '../../src/world/gen/structures';
import { skyOf } from '../../src/world/gen/sky';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'cache2')!;

test('cache2: what its lines name stands at every store of the islands', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} stores`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, sky = skyOf(q.seed), mine = new Map<string, number>();
    for (let k = 0; k < 3; k++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const R = 4 - k;
      if (dx * dx + dz * dz <= R * R + R) mine.set(`${x + dx},${y - k},${z + dz}`, k === 0 ? B.skyturf : B.riftstone);
    }
    mine.set(`${x},${y + 1},${z}`, B.chest);
    for (const [dx, n] of [[3, 3], [-3, 2]]) { for (let k = 1; k <= n; k++) mine.set(`${x + dx},${y + k},${z}`, B.star_log); mine.set(`${x + dx},${y + n + 1},${z}`, B.prism_crystal); }
    // site.sight: a small disc of turf with a chest on it; codex.seen: turf over island rock, two posts of island
    // timber capped with crystal beside the chest
    for (const [c, want] of mine) {
      const [cx, cy, cz] = c.split(',').map(Number);
      if (g.get(cx, cy, cz) !== want) ok(false, `the store at ${cx - x},${cy - y},${cz - z}: ${g.key(cx, cy, cz)}`);
    }
    const e = g.ent(x, y + 1, z);
    ok(e?.kind === 'chest' && e.data === 'rift', 'the chest of the islands');
    // site.sight: it hangs in open air and nothing leads to it
    for (const c of mine.keys()) {
      const [cx, cy, cz] = c.split(',').map(Number);
      for (const [ax, ay, az] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const k = `${cx + ax},${cy + ay},${cz + az}`;
        if (!mine.has(k) && g.get(cx + ax, cy + ay, cz + az) !== 0) { ok(false, `open air round the store at ${cx + ax - x},${cy + ay - y},${cz + az - z}: ${g.key(cx + ax, cy + ay, cz + az)}`); break; }
      }
    }
    // codex.seen: it hangs between the two layers of islands
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const lo = sky.layer(x + dx, z + dz, 0), hi = sky.layer(x + dx, z + dz, 1);
      if ((lo && lo[1] >= y - 2) || (hi && Math.max(2, hi[0]) <= y + 4)) ok(false, `between the two layers at ${dx},${dz}: ${lo} ${hi}`);
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(LOOT.rift.entries.some((e) => item(e[0]).use?.startsWith('summon')), 'its chest can hold a bait ready');
  assert.ok(LOOT.hollow.entries.some((e) => item(e[0]).use?.startsWith('summon')), 'as the vaults of the hollow can');
});
