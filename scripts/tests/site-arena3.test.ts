// Plan B `arena3`: lees set in the paving at the foot of every second pillar; and the assertions its `site.sight`,
// `codex.seen` and `codex.read` lines make, at 300 floors and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena3')!;

test('arena3: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const pillars = ring(8, 12), foot = new Map<string, [number, number]>();
  for (const [dx, dz, i] of pillars) if (i % 2) foot.set(`${dx - Math.round(dx / 12)},${dz - Math.round(dz / 12)}`, [dx, dz]);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, pil = new Set(pillars.map(([dx, dz]) => `${dx},${dz}`));
    // site.sight, codex.seen: a pad of dressed stone and stone brick, one cell of it crystal at the foot of every
    // second pillar and nowhere else
    let crystal = 0;
    for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
      if (dx * dx + dz * dz > 210 || pil.has(`${dx},${dz}`)) continue;
      const b = g.get(x + dx, y, z + dz), at = foot.get(`${dx},${dz}`);
      if (at) { ok(b === B.crystal_cyan, `crystal in the paving at the foot of the pillar at ${at}: ${g.key(x + dx, y, z + dz)}`); crystal++; }
      else ok(b === B.wardstone || b === B.stone_bricks, `the pad at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`);
      if (!at || b !== B.crystal_cyan) continue;
      // the cell lies beside its pillar
      ok(Math.max(Math.abs(at[0] - dx), Math.abs(at[1] - dz)) === 1, `the crystal at ${dx},${dz} touches its pillar`);
    }
    ok(crystal === 4, `four crystal cells in the paving: ${crystal}`);
    // site.sight, codex.read: eight pillars of stacked bone capped with azure crystal
    for (const [dx, dz, i] of pillars) {
      const h = 4 + (i % 2) * 2;
      for (let k = 1; k <= h; k++) ok(g.get(x + dx, y + k, z + dz) === B.bone_block, `the pillar at ${dx},${dz}, ${k} up: ${g.key(x + dx, y + k, z + dz)}`);
      ok(g.get(x + dx, y + h + 1, z + dz) === B.crystal_cyan, `the cap of the pillar at ${dx},${dz}`);
      ok(g.get(x + dx, y + h + 2, z + dz) === 0, `open over the cap at ${dx},${dz}`);
    }
    // the stone on its dais, the pad open round them
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) ok(g.get(x + dx, y + 1, z + dz) === B.wardstone, `the dais at ${dx},${dz}`);
    ok(g.get(x, y + 2, z) === B.altar3, 'the stone on the dais');
    for (let dz = -13; dz <= 13; dz++) for (let dx = -13; dx <= 13; dx++) {
      if (dx * dx + dz * dz > 182 || pil.has(`${dx},${dz}`) || (Math.abs(dx) <= 1 && Math.abs(dz) <= 1)) continue;
      for (let k = 1; k <= 3; k++) if (g.get(x + dx, y + k, z + dz) !== 0) { ok(false, `open over the pad at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`); break; }
    }
  }
  assert.equal(f.list.length, 0, f.report());
});
