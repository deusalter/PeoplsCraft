// Plan B `arena6`: a line of single stones off the rim at the disc's height; and the assertions its `site.sight`,
// `codex.seen` and `codex.read` lines make, at 300 floors and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { B } from '../../src/data/blocks';
import { GEN } from '../../src/core/constants';
import { DIRS, STRUCTS, floorLine, structAt } from '../../src/world/gen/structures';
import { Faults, Ground, SEEDS, originsOf, ring } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'arena6')!;
const N6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]];

test('arena6: what its lines name stands at every floor', () => {
  const all = originsOf(T, 300, 8, 20), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} floors`);
  const pillars = ring(8, 13), dirs = [0, 0, 0, 0];
  let fewest = Infinity, most = 0;
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, mine = new Set<string>();
    // codex.seen: a disc of island rock five thick, flecked with crystal
    let fleck = 0;
    for (let k = 0; k < 5; k++) for (let dz = -15; dz <= 15; dz++) for (let dx = -15; dx <= 15; dx++) {
      const R = 15 - k * 2;
      if (dx * dx + dz * dz > R * R + R) continue;
      mine.add(`${dx},${-k},${dz}`);
      const b = g.get(x + dx, y - k, z + dz);
      if (b === B.prism_crystal && k === 0) fleck++;
      else if (b !== B.riftstone && !(k === 0 && pillars.some((p) => p[0] === dx && p[1] === dz))) ok(false, `the disc at ${dx},${-k},${dz}: ${g.key(x + dx, y - k, z + dz)}`);
    }
    ok(fleck > 0, 'crystal flecks the disc');
    // site.sight, codex.seen: ringed in crystal, eight pillars
    for (const [dx, dz, i] of pillars) {
      const h = 3 + (i % 2) * 4;
      for (let k = 1; k <= h; k++) { ok(g.get(x + dx, y + k, z + dz) === B.prism_crystal, `the pillar at ${dx},${dz}, ${k} up`); mine.add(`${dx},${k},${dz}`); }
    }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { ok(g.get(x + dx, y + 1, z + dz) === B.riftstone, `the dais at ${dx},${dz}`); mine.add(`${dx},1,${dz}`); }
    ok(g.get(x, y + 2, z) === B.altar6, 'the stone'); mine.add('0,2,0');
    // site.sight, codex.read: single stones run off it at its height, one to every second cell, and stop
    const [dir, n] = floorLine(x, z, q.seed)!, [ax, az] = DIRS[dir];
    dirs[dir]++; fewest = Math.min(fewest, n); most = Math.max(most, n);
    ok(n >= 6 && n <= 20, `the line runs 12 to 40 strides: ${n} stones`);
    for (let s = 16; s <= 15 + 2 * n + 2; s++) {
      const cx = x + ax * s, cz = z + az * s, stone = s % 2 === 1 && s <= 15 + 2 * n;
      ok(g.get(cx, y, cz) === (stone ? B.riftstone : 0), `${stone ? 'a stone' : 'open air'} ${s} out: ${g.key(cx, y, cz)}`);
      if (stone) mine.add(`${ax * s},0,${az * s}`);
    }
    // site.sight, codex.seen: in open air, and nothing holds it up: no cell touches the disc, its pillars, its stone or
    // the line but their own
    for (const c of mine) {
      const [dx, k, dz] = c.split(',').map(Number);
      for (const [a, b, e] of N6) {
        if (mine.has(`${dx + a},${k + b},${dz + e}`)) continue;
        const v = g.get(x + dx + a, y + k + b, z + dz + e);
        if (v !== 0) { ok(false, `open air round the floor at ${dx + a},${k + b},${dz + e}: ${g.key(x + dx + a, y + k + b, z + dz + e)}`); break; }
      }
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(dirs.every((d) => d > 30) && fewest <= 7 && most >= 19, `lines in the four directions ${dirs}, of ${fewest} to ${most} stones`);
});

/** The columns a floor and its line stand on: the disc to the rim of the air it clears, and each stone of the line. */
function footprint(o: [number, number, number], seed: number): { x: number; z: number; line: [number, number][] } {
  const [dir, n] = floorLine(o[0], o[2], seed)!, [ax, az] = DIRS[dir];
  return { x: o[0], z: o[2], line: Array.from({ length: n }, (_, j) => [o[0] + ax * (17 + 2 * j), o[2] + az * (17 + 2 * j)] as [number, number]) };
}
/** Whether two floors' footprints come within `gap` cells of each other. */
function touch(a: ReturnType<typeof footprint>, b: ReturnType<typeof footprint>, gap: number): boolean {
  if (Math.hypot(a.x - b.x, a.z - b.z) <= 32 + gap) return true;
  for (const [p, q] of [[a, b], [b, a]]) for (const [x, z] of p.line) if (Math.hypot(x - q.x, z - q.z) <= 16 + gap) return true;
  return a.line.some(([x, z]) => b.line.some(([u, v]) => Math.max(Math.abs(x - u), Math.abs(z - v)) <= gap + 1));
}

test('arena6: no floor or line runs into another floor or its line', () => {
  const faults: string[] = [];
  let floors = 0;
  for (const seed of [17, ...SEEDS.slice(0, 13)]) {
    const at = new Map<string, [number, number, number]>();
    for (let rz = -20; rz <= 20; rz++) for (let rx = -20; rx <= 20; rx++) { const o = structAt(T, rx, rz, seed, null, GEN); if (o) { at.set(`${rx},${rz}`, o); floors++; } }
    for (const [k, o] of at) {
      const [rx, rz] = k.split(',').map(Number);
      for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const p = at.get(`${rx + dx},${rz + dz}`);
        if (p && touch(footprint(o, seed), footprint(p, seed), 2)) faults.push(`seed ${seed}: the floors at ${o.join(',')} and ${p.join(',')}`);
      }
    }
  }
  assert.ok(floors > 4000, `${floors} floors`);
  assert.deepEqual(faults, []);
  // seed 17, the pair of the regions 9,10 and 10,10 a reader found joined into one line of stones
  const g = new Ground(17, 2);
  let run = 0, longest = 0;
  for (let x = 1880; x <= 1932; x++) { if (g.get(x, 150, 2037) === B.riftstone || g.get(x - 1, 150, 2037) === B.riftstone) run++; else run = 0; longest = Math.max(longest, run); }
  assert.ok(longest < 45, `stones every second cell across ${longest} cells at y 150, z 2037`);
});
