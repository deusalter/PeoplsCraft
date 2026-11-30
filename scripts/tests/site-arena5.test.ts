// Plan B `arena5`: each mast brick at its foot and glassed by height; and the assertions its `site.sight`, `codex.seen`
// and `codex.read` lines make, at 300 floors and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { STRUCTS, mastGlassed } from '../../src/world/gen/structures';
import { Faults, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena5')!;

test('arena5: a mast is glassed one in three low, two in three in the middle and whole at the top', () => {
  for (const h of [8, 11, 14]) {
    const thirds = [[0, 0], [0, 0], [0, 0]];
    for (let k = 1; k <= h; k++) { const t = Math.floor((3 * (k - 1)) / h); thirds[t][0]++; if (mastGlassed(k, h)) thirds[t][1]++; }
    assert.equal(mastGlassed(1, h), false, `a mast of ${h} is brick at its foot`);
    assert.ok(thirds[0][1] >= 1 && thirds[0][1] * 2 <= thirds[0][0], `the lowest third of ${h}: ${thirds[0]}`);
    assert.ok(thirds[1][1] * 2 > thirds[1][0] && thirds[1][1] < thirds[1][0], `the middle third of ${h}: ${thirds[1]}`);
    assert.equal(thirds[2][1], thirds[2][0], `the top third of ${h}`);
  }
});

test('arena5: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const masts = ring(6, 12);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, at = new Set(masts.map(([dx, dz]) => `${dx},${dz}`));
    // codex.seen: a pad of stone brick with patches of glassed stone
    let glass = 0;
    for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
      if (dx * dx + dz * dz > 210 || at.has(`${dx},${dz}`)) continue;
      const b = g.get(x + dx, y, z + dz);
      if (b === B.storm_block) glass++;
      else ok(b === B.stone_bricks, `the pad at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`);
      if (dx * dx + dz * dz > 182 || (Math.abs(dx) <= 1 && Math.abs(dz) <= 1)) continue;
      for (let k = 1; k <= 3; k++) if (g.get(x + dx, y + k, z + dz) !== 0) { ok(false, `open over the pad at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`); break; }
    }
    ok(glass > 0, 'glassed stone lies on the pad');
    // site.sight: six tall masts round the stone, brick at the foot and glassed stone higher up; codex.read: tall
    // enough to fly a kite from
    for (const [dx, dz, i] of masts) {
      const h = 8 + (i % 3) * 3;
      ok(g.get(x + dx, y + 1, z + dz) === B.stone_bricks, `the mast at ${dx},${dz} is brick at its foot`);
      for (let k = 1; k <= h; k++) ok(g.get(x + dx, y + k, z + dz) === (mastGlassed(k, h) ? B.storm_block : B.stone_bricks), `the mast at ${dx},${dz}, ${k} up: ${g.key(x + dx, y + k, z + dz)}`);
      ok(g.get(x + dx, y + h, z + dz) === B.storm_block && g.get(x + dx, y + h + 1, z + dz) === 0, `the mast at ${dx},${dz} is glassed at its top, ${h} high`);
    }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) ok(g.get(x + dx, y + 1, z + dz) === B.stone_bricks, `the dais at ${dx},${dz}`);
    ok(g.get(x, y + 2, z) === B.altar5, 'the stone');
  }
  assert.equal(f.list.length, 0, f.report());
});
