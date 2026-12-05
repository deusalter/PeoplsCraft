// K.1 for `dungeon`, a row of before step 4 that the plan's table leaves out: the assertions its `site.sight`,
// `codex.seen` and `codex.read` lines make, at 300 dungeons and more on the ground the real generator makes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { hashInt, mulberry32 } from '../../src/core/noise';
import { B } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { STRUCTS, dungeonRooms } from '../../src/world/gen/structures';
import { Faults, originsOf } from './sitelib';

const T = STRUCTS.find((t) => t.key === 'dungeon')!;
const CAPS = new Set([B.lantern, B.crystal_cyan]);

// the stores of step 4, in worlds of version 2; version 3's fitted room is asserted in site-dungeon-v3.test.ts
test('dungeon: what its lines name stands at every dungeon', () => {
  const all = originsOf(T, 300, 8, 20, 2), f = new Faults();
  assert.ok(all.length >= 300 && new Set(all.map((q) => q.seed)).size >= 8, `${all.length} dungeons`);
  for (const q of all) {
    const ok = f.at(q), g = q.g, [x, y, z] = q.o, rooms = dungeonRooms(x, z, mulberry32(hashInt(q.rx, T.salt, q.rz, q.seed)));
    const halls: [number, number, number, number][] = [];
    for (let i = 1; i < rooms.length; i++) { const a = rooms[i - 1], b = rooms[i]; halls.push([Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1]); }
    const inRoom = (cx: number, cy: number, cz: number): boolean => cy >= y && cy <= y + 4 && rooms.some((p) => Math.abs(cx - p[0]) <= 4 && Math.abs(cz - p[1]) <= 4);
    const inHall = (cx: number, cy: number, cz: number): boolean => cy >= y && cy <= y + 2 && halls.some((h) => cx >= h[0] && cx <= h[2] && cz >= h[1] && cz <= h[3]);
    const inside = (cx: number, cy: number, cz: number): boolean => inRoom(cx, cy, cz) || inHall(cx, cy, cz);
    // site.sight: rooms of dressed stone under the rock, joined by passages, and nothing leads up
    for (const p of rooms) for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
      const cx = p[0] + dx, cz = p[1] + dz;
      ok(g.top(cx, cz) > y + 5, `the rock over the room at ${p} lies over its roof at ${dx},${dz}`);
      for (let k = -1; k <= 5; k++) {
        const shell = Math.abs(dx) === 5 || Math.abs(dz) === 5 || k < 0 || k === 5;
        if (shell && !inside(cx, y + k, cz)) ok(g.get(cx, y + k, cz) === B.wardstone, `dressed stone in the shell of the room at ${p}: ${dx},${k},${dz}: ${g.key(cx, y + k, cz)}`);
      }
    }
    const cells = new Set<string>();
    for (const h of halls) for (let cz = h[1]; cz <= h[3]; cz++) for (let cx = h[0]; cx <= h[2]; cx++) for (let k = 0; k <= 2; k++) {
      cells.add(`${cx},${y + k},${cz}`);
      if (!inRoom(cx, y + k, cz) && g.get(cx, y + k, cz) !== 0) ok(false, `the passage is open at ${cx - x},${k},${cz - z}: ${g.key(cx, y + k, cz)}`);
    }
    for (const p of rooms) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) for (let k = 0; k <= 4; k++) cells.add(`${p[0] + dx},${y + k},${p[1] + dz}`);
    for (const c of cells) {
      const [cx, cy, cz] = c.split(',').map(Number);
      for (const [ax, ay, az] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = cx + ax, ny = cy + ay, nz = cz + az;
        if (!inside(nx, ny, nz) && g.get(nx, ny, nz) !== B.wardstone) { ok(false, `the store is shut at ${nx - x},${ny - y},${nz - z}: ${g.key(nx, ny, nz)}`); break; }
      }
    }
    // codex.seen: lamps or azure crystal on pillars in each room; most rooms hold a nest; the chest in the last
    let nests = 0;
    rooms.forEach((p, i) => {
      for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
        const cx = p[0] + dx, cz = p[1] + dz;
        ok([0, 1, 2].every((k) => g.get(cx, y + k, cz) === B.stone_bricks) && CAPS.has(g.get(cx, y + 3, cz)), `a pillar with a lamp or crystal in room ${i} at ${dx},${dz}`);
      }
      if (g.get(p[0], y, p[1]) === B.brood_nest && g.ent(p[0], y, p[1])?.kind === 'nest') nests++;
    });
    ok(nests * 2 > rooms.length, `most rooms hold a nest: ${nests} of ${rooms.length}`);
    const m = rooms[rooms.length - 1], e = g.ent(m[0], y, m[1]);
    ok(g.get(m[0], y, m[1]) === B.chest && e?.kind === 'chest' && e.data === 'dungeon', 'the chest in the last room');
  }
  assert.equal(f.list.length, 0, f.report());
});

test('dungeon: its chest can hold gear, lees, a bait made ahead and a recall stone', () => {
  const keys = LOOT.dungeon.entries.map((e) => e[0]);
  assert.ok(keys.some((k) => !!(item(k).tool || item(k).weapon)), 'gear');
  assert.ok(keys.includes('mana_crystal'), 'lees');
  assert.ok(keys.some((k) => item(k).use?.startsWith('summon')), 'a bait');
  assert.ok(keys.includes('recall_stone'), 'a recall stone');
  assert.ok(LOOT.dungeon.rolls[0] >= 4, 'room for all four in one chest');
});
