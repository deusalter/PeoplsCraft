// K.1 for `cache1`, the Vault of the hollow, a row of before step 4 that the plan's table leaves out: the assertions its
// `site.sight`, `codex.seen` and `codex.read` lines make, at 300 vaults and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { LOOT } from '../../src/data/loot';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'cache1')!;

test('cache1: what its lines name stands at every vault', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} vaults`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o;
    const things = new Map([[`${x},${y},${z}`, B.chest], [`${x - 2},${y},${z - 2}`, B.sporelamp], [`${x + 2},${y},${z - 2}`, B.sporelamp], [`${x + 2},${y},${z + 1}`, B.brood_nest]]);
    // site.sight: square walls of dressed stone, open at one narrow doorway; codex.seen: seven strides square
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let k = -1; k <= 4; k++) {
      const cx = x + dx, cy = y + k, cz = z + dz, id = g.get(cx, cy, cz);
      const shell = Math.abs(dx) === 3 || Math.abs(dz) === 3 || k < 0 || k === 4, door = dx === 0 && dz === 3 && (k === 0 || k === 1);
      const want = door ? 0 : shell ? B.wardstone : things.get(`${cx},${cy},${cz}`) ?? 0;
      if (id !== want) ok(false, `the vault at ${dx},${k},${dz}: ${g.key(cx, cy, cz)}`);
    }
    // the doorway opens on the cavern
    ok(g.get(x, y, z + 4) === 0 && g.get(x, y + 1, z + 4) === 0, `the doorway opens on air: ${g.key(x, y, z + 4)}, ${g.key(x, y + 1, z + 4)}`);
    const e = g.ent(x, y, z), n = g.ent(x + 2, y, z + 1);
    // codex.seen: a chest and a nest of Asikavak; codex.read: its chest holds a Guhamat Smoker
    ok(e?.kind === 'chest' && e.data === 'hollow', 'the chest of the hollow');
    ok(n?.kind === 'nest' && n.data === 'mycelid_knight', 'a nest of Asikavak');
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(LOOT.hollow.entries.some((e) => e[0] === 'spore_censer'), 'the chest can hold a smoker for Guhamat');
});
