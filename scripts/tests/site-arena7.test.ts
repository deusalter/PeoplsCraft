// Plan B `arena7`, which the plan leaves as built: the assertions its `site.sight`, `codex.seen` and `codex.read` lines
// make, at 300 floors and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena7')!;
const DEEP = new Set([B.nightglass, B.deepstone]);

test('arena7: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const pillars = ring(10, 12);
  let bare = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, at = new Set(pillars.map(([dx, dz]) => `${dx},${dz}`));
    // codex.seen: the paving is black glass and deep rock; site.sight: in the open
    let glass = 0, deep = 0;
    for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
      if (dx * dx + dz * dz > 210 || at.has(`${dx},${dz}`)) continue;
      const b = g.get(x + dx, y, z + dz);
      if (b === B.nightglass) glass++; else if (b === B.deepstone) deep++;
      else ok(false, `the paving at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`);
      if (dx * dx + dz * dz > 182 || (Math.abs(dx) <= 1 && Math.abs(dz) <= 1)) continue;
      for (let k = 1; k <= 16; k++) if (g.get(x + dx, y + k, z + dz) !== 0) { ok(false, `open over the paving at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`); break; }
    }
    ok(glass > 0 && deep > 0, `both kinds pave it: ${glass} glass, ${deep} deep rock`);
    // site.sight, codex.read: ten pillars of black glass round the stone, capped with violet crystal
    for (const [dx, dz, i] of pillars) {
      const h = 2 + (i % 2) * 3;
      for (let k = 1; k <= h; k++) ok(g.get(x + dx, y + k, z + dz) === B.nightglass, `the pillar at ${dx},${dz}, ${k} up`);
      ok(g.get(x + dx, y + h + 1, z + dz) === B.crystal_violet && g.get(x + dx, y + h + 2, z + dz) === 0, `the violet cap of the pillar at ${dx},${dz}`);
    }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) ok(g.get(x + dx, y + 1, z + dz) === B.nightglass, `the dais at ${dx},${dz}`);
    ok(g.get(x, y + 2, z) === B.altar7, 'the stone');
    // codex.seen: neither lies at the surface: the ground round the floor is of the living ground's own top
    for (let s = 0; s < 64; s++) {
      const a = (s / 64) * Math.PI * 2, cx = x + Math.round(Math.cos(a) * 26), cz = z + Math.round(Math.sin(a) * 26);
      if (DEEP.has(g.get(cx, g.top(cx, cz), cz))) ok(false, `deep rock at the surface 26 out at ${cx - x},${cz - z}`); else bare++;
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(bare > 0);
});
