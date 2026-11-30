// Plan B `arena4`: the dome lined with fungus cap, a wide cap on each post, the four lamps hung under the roof and the
// three of the lamp row east of the stone; and the assertions its `site.sight`, `codex.seen` and `codex.read` lines
// make, at 300 floors and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B, T_SOLID } from '../../src/data/blocks';
import { STRUCTS } from '../../src/world/gen/structures';
import { Faults, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena4')!;
const dome = (dx: number, dz: number): number => { const d = Math.sqrt(dx * dx + dz * dz); return d > 17 ? 0 : Math.round(Math.sqrt(Math.max(0, 256 - d * d)) * 0.8); };
const air = (dx: number, k: number, dz: number): boolean => k >= 1 && k <= dome(dx, dz);
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]];
const CAPS = new Set([B.gloomcap_violet, B.gloomcap_teal]);

test('arena4: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const posts = ring(6, 12), lamps = ring(4, 6, 0.4), east = [7, 11, 15];
  const placed = new Map<string, number>();
  for (const [dx, dz] of posts) { for (let k = 1; k <= 4; k++) placed.set(`${dx},${k},${dz}`, B.gloom_stem); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) placed.set(`${dx + a},5,${dz + b}`, -1); }
  for (const [dx, dz] of lamps) placed.set(`${dx},${dome(dx, dz) - 2},${dz}`, B.sporelamp);
  for (const d of east) placed.set(`${d},${dome(d, 0)},0`, B.sporelamp);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) placed.set(`${a},1,${b}`, B.gloomstone);
  placed.set('0,2,0', B.altar4);
  let faces = 0, teal = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o;
    let turf = 0, floor = 0;
    for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) {
      const d2 = dx * dx + dz * dz;
      // codex.seen: floored with fungal turf
      if (d2 <= 240) { floor++; const b = g.get(x + dx, y, z + dz); if (b === B.mycel) turf++; else ok(b === B.gloomstone, `the floor at ${dx},${dz}: ${g.key(x + dx, y, z + dz)}`); }
      for (let k = 1; k <= 15; k++) {
        const b = g.get(x + dx, y + k, z + dz);
        if (air(dx, k, dz)) {
          // the dome holds nothing but the posts, their caps, the lamps and the stone on its dais
          const want = placed.get(`${dx},${k},${dz}`);
          if (want === -1) ok(CAPS.has(b), `the cap of a post at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`);
          else if (b !== (want ?? 0)) ok(false, `inside the dome at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`);
          continue;
        }
        if (!N6.some(([a, c, e]) => air(dx + a, k + c, dz + e))) continue;
        // site.sight, codex.seen: a dome of fungus, lined with fungus cap one layer, cut in rock
        faces++;
        if (b === B.gloomcap_teal) teal++;
        ok(CAPS.has(b), `the lining at ${dx},${k},${dz}: ${g.key(x + dx, y + k, z + dz)}`);
        for (const [a, c, e] of N6) {
          const ox = dx + a, ok2 = k + c, oz = dz + e;
          if (air(ox, ok2, oz) || ok2 < 1 || N6.some(([a2, c2, e2]) => air(ox + a2, ok2 + c2, oz + e2))) continue;
          if (!T_SOLID[g.get(x + ox, y + ok2, z + oz)]) { ok(false, `rock behind the lining at ${ox},${ok2},${oz}: ${g.key(x + ox, y + ok2, z + oz)}`); break; }
        }
      }
    }
    ok(turf * 2 > floor, `fungal turf is most of the floor: ${turf} of ${floor}`);
    // codex.seen: six fungus stems with wide caps, one kind of cap to a post
    for (const [dx, dz] of posts) {
      const cap = g.get(x + dx, y + 5, z + dz);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ok(g.get(x + dx + a, y + 5, z + dz + b) === cap, `the cap of the post at ${dx},${dz} is three by three`);
    }
    // site.sight: four lamps hang over the stone; codex.read and A.3: three more on the line east, each in the topmost
    // cell of the dome
    for (const [dx, dz] of lamps) {
      const k = dome(dx, dz) - 2;
      ok(g.get(x + dx, y + k, z + dz) === B.sporelamp, `the lamp at ${dx},${dz}`);
      ok(CAPS.has(g.get(x + dx, y + k + 3, z + dz)), `the lamp at ${dx},${dz} hangs three under the roof`);
    }
    for (const d of east) ok(g.get(x + d, y + dome(d, 0), z) === B.sporelamp && CAPS.has(g.get(x + d, y + dome(d, 0) + 1, z)), `the lamp ${d} east, under the roof`);
    ok(g.get(x, y + 2, z) === B.altar4, 'the stone');
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(teal * 7 > faces && teal * 3 < faces, `teal cap one cell in five: ${teal} of ${faces}`);
});
