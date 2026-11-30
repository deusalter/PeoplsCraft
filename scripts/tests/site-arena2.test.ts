// Plan B `arena2`: the bowl is sand two deep over sandstone, the rim three wide and the pillars on it; and the assertions
// its `site.sight`, `codex.seen` and `codex.read` lines make, at 300 floors and more on the ground the real generator
// makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena2')!;

test('arena2: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const pillars = ring(4, 15, 0.78);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, pil = new Set(pillars.map(([dx, dz]) => `${dx},${dz}`));
    for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
      const d = Math.sqrt(dx * dx + dz * dz), dais = Math.abs(dx) <= 1 && Math.abs(dz) <= 1;
      if (d <= 14.4) {
        // site.sight, codex.read: loose sand fills the bowl, two deep, with no bare stone showing; codex.seen: sunk
        // three deep under the rim, with nothing standing in it but the dais
        ok(g.get(x + dx, y - 3, z + dz) === B.sand && g.get(x + dx, y - 4, z + dz) === B.sand, `sand two deep at ${dx},${dz}: ${g.key(x + dx, y - 3, z + dz)}, ${g.key(x + dx, y - 4, z + dz)}`);
        ok(g.get(x + dx, y - 5, z + dz) === B.sandstone, `sandstone under the sand at ${dx},${dz}: ${g.key(x + dx, y - 5, z + dz)}`);
        for (let k = -2; k <= 8; k++) {
          if (dais && k <= -1) continue;
          if (g.get(x + dx, y + k, z + dz) !== 0) { ok(false, `open over the sand at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`); break; }
        }
      } else if (d < 17.4) {
        // site.sight, codex.read: a gilded rim, three wide, its top three over the sand
        for (let k = -2; k <= 0; k++) ok(g.get(x + dx, y + k, z + dz) === B.gilded_bricks, `the rim at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`);
        if (!pil.has(`${dx},${dz}`)) for (let k = 1; k <= 8; k++) if (g.get(x + dx, y + k, z + dz) !== 0) { ok(false, `open over the rim at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`); break; }
      }
    }
    // codex.seen: four pillars stand on the gilded rim
    for (const [dx, dz] of pillars) {
      ok(g.get(x + dx, y, z + dz) === B.gilded_bricks, `the pillar at ${dx},${dz} stands on the rim`);
      for (let k = 1; k <= 4; k++) ok(g.get(x + dx, y + k, z + dz) === B.sandstone_bricks, `the pillar at ${dx},${dz}, ${k} up`);
      ok(g.get(x + dx, y + 5, z + dz) === B.lantern, `the lamp on the pillar at ${dx},${dz}`);
    }
    // site.sight, codex.seen: a stone on a gilded dais in the sand
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) ok(g.get(x + dx, y - 2, z + dz) === B.gilded_bricks, `the dais at ${dx},${dz}`);
    ok(g.get(x, y - 1, z) === B.altar2, 'the stone on the dais');
  }
  assert.equal(f.list.length, 0, f.report());
});
