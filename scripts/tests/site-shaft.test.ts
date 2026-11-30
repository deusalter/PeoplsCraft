// Plan A.5 `shaft`: its loot, its own test over 50 seeds, and its row of K.1 at 300 origins and more on the ground the
// real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { mulberry32 } from '../../src/core/noise';
import { B, T_OPAQUE, T_SOLID } from '../../src/data/blocks';
import { BIOME } from '../../src/data/biomes';
import { rollLoot } from '../../src/sim/rules';
import { STRUCTS, shaftTop, structAt } from '../../src/world/gen/structures';
import { Faults, Ground, type Origin, SEEDS, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'shaft')!;
const SHAFT = [[0, 0], [1, 0], [0, 1], [1, 1]], RING: [number, number][] = [];
for (let dz = -1; dz <= 2; dz++) for (let dx = -1; dx <= 2; dx++) if (!(dx >= 0 && dx <= 1 && dz >= 0 && dz <= 1)) RING.push([dx, dz]);

/** The first `bedrock` from the top of a column. */
const rootOf = (g: Ground, x: number, z: number, from: number): number => { let y = from; while (y > 0 && g.get(x, y, z) !== B.bedrock) y--; return y; };

function checkShaft(q: Origin, f: Faults, full: boolean): void {
  const ok = f.at(q), g = q.g, [x, , z] = q.o, top = shaftTop(x, z, g.cl);
  for (const [dx, dz] of RING) ok(g.get(x + dx, top, z + dz) === B.wardstone, `dressed stone at T on the ring column ${dx},${dz}`);
  for (const [dx, dz] of SHAFT) {
    const cx = x + dx, cz = z + dz, root = rootOf(g, cx, cz, top);
    ok(g.get(cx, root, cz) === B.bedrock, `bedrock under the shaft column ${dx},${dz}`);
    for (let y = root + 1; y <= top; y++) {
      if (dx === 0 && dz === 0 && y === root + 1) continue;
      if (g.get(cx, y, cz) !== 0) { ok(false, `air in the shaft column ${dx},${dz} at ${y}: ${g.key(cx, y, cz)}`); break; }
    }
    if (full) ok(top - (root + 1) >= 80, `the floor lies at least 80 below T, not ${top - root - 1}`);
  }
  const root = rootOf(g, x, z, top), e = g.ent(x, root + 1, z);
  ok(g.get(x, root + 1, z) === B.chest && e?.kind === 'chest' && e.data === 'shaft', 'a chest with the loot of the shaft on the floor of (x, z)');
  if (!full) return;
  const bio = g.cl.biomeAt(x, z);
  ok(bio !== BIOME.ocean && bio !== BIOME.beach && bio !== BIOME.swamp, 'a dry country');
  for (const [dx, dz] of RING) for (let y = 1; y < top; y++) {
    const id = g.get(x + dx, y, z + dz);
    if (id === B.bedrock) continue;
    if (!(T_SOLID[id] && T_OPAQUE[id])) { ok(false, `the ring is shut at ${dx},${y},${dz}: ${g.key(x + dx, y, z + dz)}`); break; }
  }
  ok(String(T.sight!.point!(q.o, g.cl, q.seed, GEN)) === String([x, g.top(x, z) + 1, z]), 'the sight point is the mouth');
}

test('shaft: the loot gives one saw and two to four torches, and nothing else', () => {
  const rnd = mulberry32(9);
  for (let i = 0; i < 100; i++) {
    const l = rollLoot('shaft', rnd), saw = l.items.filter((it) => it.k === 'cutter_saw'), torch = l.items.filter((it) => it.k === 'torch');
    assert.equal(saw.length, 1);
    assert.equal(saw[0].n, 1);
    assert.equal(torch.length, 1);
    assert.ok(torch[0].n >= 2 && torch[0].n <= 4);
    assert.equal(l.items.length, 2);
    assert.equal(l.coins, 0);
  }
});

test('shaft: for 50 seeds, every shaft in a block of 10 by 10 regions is cut and walled to the root', () => {
  const f = new Faults();
  let n = 0;
  for (const seed of SEEDS.slice(0, 50)) {
    const g = new Ground(seed);
    for (let rz = -5; rz < 5; rz++) for (let rx = -5; rx < 5; rx++) {
      const o = structAt(T, rx, rz, seed, g.cl, GEN);
      if (o) { checkShaft({ seed, rx, rz, o, g }, f, false); n++; }
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(n >= 50, `${n} shafts`);
});

test('shaft: what its lines name stands at every origin', () => {
  const all = originsOf(T, 300, 8, 30), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} origins`);
  for (const q of all) checkShaft(q, f, true);
  assert.equal(f.list.length, 0, f.report());
});
