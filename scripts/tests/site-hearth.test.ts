// Plan A.5 `hearth`: the table of every face and size on flat ground, and its row of K.1 at 300 houses and more on the
// ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { B, T_SOLID } from '../../src/data/blocks';
import { house, villageHouses } from '../../src/world/gen/structures';
import { ChunkWriter } from '../../src/world/gen/types';
import { Faults, Ground, SEEDS } from './sitelib';

// plan A.5, the table: face, hw, hd, then door, hearthstone, crate, lamp and furnishing as offsets from the middle
const TABLE: [number, number, number, number[][]][] = [
  [0, 2, 2, [[2, 0], [-1, 0], [-1, -1], [-1, 1], [0, 1]]], [0, 2, 3, [[2, 0], [-1, 0], [-1, -2], [-1, 2], [0, 1]]],
  [0, 3, 2, [[3, 0], [-2, 0], [-2, -1], [-2, 1], [0, 1]]], [0, 3, 3, [[3, 0], [-2, 0], [-2, -2], [-2, 2], [0, 1]]],
  [1, 2, 2, [[-2, 0], [1, 0], [1, -1], [1, 1], [0, 1]]], [1, 2, 3, [[-2, 0], [1, 0], [1, -2], [1, 2], [0, 1]]],
  [1, 3, 2, [[-3, 0], [2, 0], [2, -1], [2, 1], [0, 1]]], [1, 3, 3, [[-3, 0], [2, 0], [2, -2], [2, 2], [0, 1]]],
  [2, 2, 2, [[0, 2], [0, -1], [-1, -1], [1, -1], [1, 0]]], [2, 2, 3, [[0, 3], [0, -2], [-1, -2], [1, -2], [1, 0]]],
  [2, 3, 2, [[0, 2], [0, -1], [-2, -1], [2, -1], [1, 0]]], [2, 3, 3, [[0, 3], [0, -2], [-2, -2], [2, -2], [1, 0]]],
  [3, 2, 2, [[0, -2], [0, 1], [-1, 1], [1, 1], [1, 0]]], [3, 2, 3, [[0, -3], [0, 2], [-1, 2], [1, 2], [1, 0]]],
  [3, 3, 2, [[0, -2], [0, 1], [-2, 1], [2, 1], [1, 0]]], [3, 3, 3, [[0, -3], [0, 2], [-2, 2], [2, 2], [1, 0]]],
];

test('hearth: on flat ground every face and size has its stone opposite the door, open to it on foot', () => {
  for (const [face, hw, hd, [door, stone, crate, lamp, furn]] of TABLE) for (const bed of [false, true]) {
    const w = new ChunkWriter(new Uint8Array(16 * 16 * 256), 0, 0), x = 8, y = 100, z = 8;
    for (let zz = 0; zz < 16; zz++) for (let xx = 0; xx < 16; xx++) for (let yy = 1; yy <= y; yy++) w.set(xx, yy, zz, B.stone);
    house(w, x, y, z, hw, hd, face, bed, B.oak_planks, B.oak_log, B.thatch, 'village', false, true, false);
    const at = (o: number[], dy: number): number => w.get(x + o[0], y + dy, z + o[1]), what = `face ${face} ${hw}x${hd}`;
    assert.equal(at(door, 1), face < 2 ? B.door_z : B.door_x, `${what}: the door`);
    assert.equal(at(stone, 0), B.wardstone, `${what}: the hearthstone`);
    assert.equal(at(stone, 1), 0, `${what}: air over the stone`);
    assert.equal(at(stone, -1), B.cobble, `${what}: no core asked for`);
    assert.equal(at(crate, 1), B.crate, `${what}: the crate`);
    assert.equal(at(lamp, 1), B.lantern, `${what}: the lamp`);
    assert.equal(at(furn, 1), bed ? B.bedroll : B.workbench, `${what}: the furnishing`);
    // along the door line, from the door in to the stone
    const sx = Math.sign(stone[0] - door[0]), sz = Math.sign(stone[1] - door[1]);
    for (let p = [door[0] + sx, door[1] + sz]; p[0] !== stone[0] + sx || p[1] !== stone[1] + sz; p = [p[0] + sx, p[1] + sz])
      for (const dy of [1, 2]) assert.ok(!T_SOLID[at(p, dy)], `${what}: the walk to the stone is open at ${p} ${dy}`);
    const c = new ChunkWriter(new Uint8Array(16 * 16 * 256), 0, 0);
    house(c, x, y, z, hw, hd, face, bed, B.oak_planks, B.oak_log, B.thatch, 'village', false, true, true);
    assert.equal(c.get(x + stone[0], y - 1, z + stone[1]), B.ward_core, `${what}: the core under the stone`);
  }
});

test('hearth: what its lines name stands in every house of every village', () => {
  const f = new Faults();
  let houses = 0, cores = 0;
  const seeds = new Set<number>();
  for (const seed of SEEDS) {
    if (houses >= 800 && seeds.size >= 8) break;
    const g = new Ground(seed);
    for (let ring = 0; ring <= 6; ring++) for (let rz = -ring; rz <= ring; rz++) for (let rx = -ring; rx <= ring; rx++) {
      if (Math.max(Math.abs(rx), Math.abs(rz)) !== ring) continue;
      const v = villageHouses(rx, rz, seed, g.cl, GEN);
      if (!v) continue;
      seeds.add(seed);
      const ok = f.at({ seed, rx, rz, o: [v.x, v.y, v.z], g });
      for (const h of v.houses) {
        houses++;
        const [hx, hy, hz] = h.hearth, sx = h.face === 0 ? 1 : h.face === 1 ? -1 : 0, sz = h.face === 2 ? 1 : h.face === 3 ? -1 : 0;
        ok(hx === h.hx - sx * (h.hw - 1) && hz === h.hz - sz * (h.hd - 1) && hy === h.hy, 'the hearth cell is the middle of the back row, at floor height');
        ok(g.get(hx, hy, hz) === B.wardstone, `the hearthstone of the house at ${h.hx},${h.hz}`);
        ok(g.get(hx, hy + 1, hz) === 0, `air over the hearthstone of the house at ${h.hx},${h.hz}: ${g.key(hx, hy + 1, hz)}`);
        const under = g.get(hx, hy - 1, hz);
        if (h.core) { cores++; ok(under === B.ward_core, 'a ward core under the stone'); }
        else ok(under === B.cobble, `cobble under the stone: ${g.key(hx, hy - 1, hz)}`);
      }
    }
  }
  assert.equal(f.list.length, 0, f.report());
  assert.ok(houses >= 800 && seeds.size >= 8, `${houses} houses over ${seeds.size} seeds`);
  assert.ok(cores * 16 >= houses && cores * 4 <= houses, `${cores} cores in ${houses} houses`);
});
