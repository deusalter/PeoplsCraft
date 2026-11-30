// Plan A.3 `lamp_row`: its own test (200 seeds, the killing floors of a 3 by 3 block of regions and the vaults round
// them, stamped with and without the row) and its row of K.1, at 300 vaults and more whose three lamps all hang.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CS, CVOL, GEN } from '../../src/core/constants';
import { B, T_SOLID } from '../../src/data/blocks';
import { STRUCTS, type StructType, type Vec3, lampRowSeen, stampStructures, structAt } from '../../src/world/gen/structures';
import { ChunkWriter } from '../../src/world/gen/types';
import { Faults, type Origin, SEEDS, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'lamp_row')!, A4 = STRUCTS.find((t) => t.key === 'arena4')!, C1 = STRUCTS.find((t) => t.key === 'cache1')!;

/** The hollow's structures stamped over solid rock, chunk by chunk as asked for; `without` leaves the row out. */
function stamped(seed: number, without: boolean): (x: number, y: number, z: number) => number {
  const chunks = new Map<number, Uint8Array>();
  return (x, y, z) => {
    const cx = x >> 4, cz = z >> 4, k = cx * 65536 + cz;
    let b = chunks.get(k);
    if (!b) {
      b = new Uint8Array(CVOL).fill(B.gloomstone);
      const i = STRUCTS.indexOf(T);
      if (without) STRUCTS.splice(i, 1);
      try { stampStructures(new ChunkWriter(b, cx * CS, cz * CS), 1, cx, cz, seed, null, GEN); } finally { if (without) STRUCTS.splice(i, 0, T); }
      chunks.set(k, b);
    }
    return b[((((z & 15) << 4) | (x & 15)) << 8) | y];
  };
}

test('lamp row: for 200 seeds, the killing floors and the vaults are the same with and without the row', () => {
  let floors = 0, vaults = 0, rows = 0;
  for (const seed of SEEDS.slice(0, 200).concat(Array.from({ length: Math.max(0, 200 - SEEDS.length) }, (_, i) => 900001 + i * 37))) {
    const a = stamped(seed, false), b = stamped(seed, true), os: Vec3[] = [];
    for (let rz = 0; rz < 3; rz++) for (let rx = 0; rx < 3; rx++) { const o = structAt(A4, rx, rz, seed, null, GEN); if (o) os.push(o); }
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const o of os) {
      floors++;
      box[0] = Math.min(box[0], o[0] - 42); box[1] = Math.min(box[1], o[2] - 42); box[2] = Math.max(box[2], o[0] + 42); box[3] = Math.max(box[3], o[2] + 42);
      for (let dz = -18; dz <= 18; dz++) for (let dx = -18; dx <= 18; dx++) {
        if (dx * dx + dz * dz > 324) continue;
        for (let y = 1; y < 252; y++) if (a(o[0] + dx, y, o[2] + dz) !== b(o[0] + dx, y, o[2] + dz)) assert.fail(`seed ${seed}: the row reached the floor at ${o[0] + dx},${y},${o[2] + dz}`);
      }
    }
    // the vaults round them, and the altar of each floor wherever no vault itself crosses it
    const vs: Vec3[] = [];
    for (let rz = Math.floor(box[1] / 96) - 1; rz <= Math.floor(box[3] / 96) + 1; rz++) for (let rx = Math.floor(box[0] / 96) - 1; rx <= Math.floor(box[2] / 96) + 1; rx++) {
      const v = structAt(C1, rx, rz, seed, null, GEN);
      if (!v) continue;
      vs.push(v); vaults++;
      if (lampRowSeen(v[0], v[1], v[2], seed, GEN)) rows++;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let y = v[1] - 1; y <= v[1] + 4; y++) {
        if (a(v[0] + dx, y, v[2] + dz) !== b(v[0] + dx, y, v[2] + dz)) assert.fail(`seed ${seed}: the row reached the vault at ${v.join(',')}`);
      }
    }
    for (const o of os) {
      const crossed = vs.some((v) => Math.abs(o[0] - v[0]) <= 3 && Math.abs(o[2] - v[2]) <= 3 && o[1] + 2 >= v[1] - 1 && o[1] + 2 <= v[1] + 4);
      if (!crossed) assert.equal(a(o[0], o[1] + 2, o[2]), B.altar4, `seed ${seed}: the stone of the floor at ${o.join(',')}`);
    }
  }
  assert.ok(floors >= 200 && vaults > floors && rows > 0, `${floors} floors, ${vaults} vaults, ${rows} rows to see`);
});

test('lamp row: what its lines name stands at every vault whose three lamps hang', () => {
  const f = new Faults(), all: Origin[] = [];
  for (const q of originsOf(C1, 600, 8, 20)) if (lampRowSeen(q.o[0], q.o[1], q.o[2], q.seed, GEN)) all.push(q);
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} vaults with a row`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o;
    ok(String(structAt(T as StructType, q.rx, q.rz, q.seed, null, GEN)) === String(q.o), 'the row has the vault\'s origin');
    for (const dz of [10, 14, 18]) {
      ok(g.get(x, y + 2, z + dz) === B.sporelamp, `a lamp at ${dz}`);
      ok(T_SOLID[g.get(x, y + 3, z + dz)] === 1, `solid over the lamp at ${dz}, not ${g.key(x, y + 3, z + dz)}`);
    }
    for (let dz = 4; dz <= 23; dz++) for (let dx = -1; dx <= 1; dx++) for (let k = 0; k <= 2; k++) {
      const lamp = dx === 0 && k === 2 && (dz === 10 || dz === 14 || dz === 18);
      if (!lamp && g.get(x + dx, y + k, z + dz) === B.sporelamp) ok(false, `no other lamp in the passage, at ${dx},${k},${dz}`);
    }
    ok(g.get(x, y, z + 3) === 0 && g.get(x, y + 1, z + 3) === 0, 'the doorway on the line of the lamps');
    ok(String(T.sight!.point!(q.o, null, q.seed, GEN)) === String([x, y + 2, z + 10]), 'the sight point is the first lamp');
  }
  assert.equal(f.list.length, 0, f.report());
});
