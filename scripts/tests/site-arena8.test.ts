// Plan B `arena8`: a base of three discs of dressed stone with the stone on top, eaten from beneath in clean gaps that
// do not show from outside; and the assertions its `site.sight`, `codex.seen` and `codex.read` lines make, at 300
// floors and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, BLOCKS, T_SOLID } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena8')!;
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]];

test('arena8: the base has a description', () => {
  assert.ok(item('cairn_base').desc, 'cairn_base has its description');
});

test('arena8: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const heaps = ring(8, 14);
  let gaps = 0, under = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o;
    // site.sight, codex.seen: a raised base of dressed stone in three tiers, the stone on top
    [20, 20, 12].forEach((R2, k) => {
      for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
        const b = g.get(x + dx, y + 1 + k, z + dz), inside = dx * dx + dz * dz <= R2;
        if (inside) ok(b === B.cairn_base, `the base at ${dx},${1 + k},${dz}: ${g.key(x + dx, y + 1 + k, z + dz)}`);
        else if (dx * dx + dz * dz <= 20 && b !== 0) ok(false, `open beside the top tier at ${dx},${1 + k},${dz}`);
      }
    });
    ok(g.get(x, y + 4, z) === B.altar8 && g.get(x, y + 5, z) === 0, 'the stone on top of the base');
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dz * dz <= 12 && !(dx === 0 && dz === 0) && g.get(x + dx, y + 4, z + dz) !== 0) ok(false, `open over the base at ${dx},${dz}`);
    // codex.read: eaten from below: about half of the cells under the base, six down and three out, are clean gaps,
    // with nothing lying in them, and no gap opens to the outside
    let here = 0, cells = 0;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let k = 0; k <= 5; k++) {
      if (dx * dx + dz * dz > 12) continue;
      cells++;
      const b = g.get(x + dx, y - k, z + dz);
      if (b !== 0) { ok(T_SOLID[b] === 1, `the rock under the base at ${dx},${-k},${dz}: ${g.key(x + dx, y - k, z + dz)}`); continue; }
      here++;
      for (const [a, c, e] of N6) {
        const nx = dx + a, nk = k - c, nz = dz + e, inGap = nx * nx + nz * nz <= 12 && nk >= 0 && nk <= 5;
        if (!inGap && !T_SOLID[g.get(x + nx, y - nk, z + nz)]) ok(false, `the gap at ${dx},${-k},${dz} opens at ${nx},${-nk},${nz}: ${g.key(x + nx, y - nk, z + nz)}`);
      }
    }
    gaps += here; under += cells;
    ok(here * 4 > cells && here * 4 < cells * 3, `about half the cells under the base are gaps: ${here} of ${cells}`);
    // site.sight, codex.seen: eight stepped heaps round it, each up to its own lantern
    for (const [dx, dz] of heaps) {
      for (let k = 0; k < 4; k++) {
        const R = Math.max(0, 2 - k);
        for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= R * R + R) ok(g.get(x + dx + a, y + 1 + k, z + dz + b) === B.cobble, `the heap at ${dx},${dz}, ${k + 1} up`);
      }
      ok(g.get(x + dx, y + 5, z + dz) === B.lantern, `the lantern on the heap at ${dx},${dz}`);
    }
    // the pad of dressed brick and cobble round the base, whole from outside
    for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 > 306 || d2 <= 12) continue;
      const b = g.get(x + dx, y, z + dz);
      ok(b === B.stone_bricks || b === B.cobble, `the pad at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`);
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(gaps * 5 > under * 2 && gaps * 5 < under * 3, `${gaps} gaps of ${under} cells under the bases`);
});
