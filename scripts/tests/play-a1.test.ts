// How a site is placed (docs/world/play/plan.md A.1): the generator version, long rows, the site rules, the houses and
// rooms the host reads, and the crew coming on a site. Rows the tests add are taken out again before each test ends.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CS, GEN, SEA } from '../../src/core/constants';
import { hash01, hashInt, mulberry32 } from '../../src/core/noise';
import { B, BLOCKS, BLOCK_BY_KEY } from '../../src/data/blocks';
import { ITEMS, item } from '../../src/data/items';
import { RECIPES } from '../../src/data/recipes';
import { paintTile } from '../../src/render/textures';
import { STEP } from '../../src/sim/clock';
import { tickPlayer } from '../../src/sim/player';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Sink } from '../../src/sim/fx';
import { genChunk } from '../../src/sim/genjob';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { tickSites } from '../../src/sim/sites';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { Climate } from '../../src/world/gen/climate';
import { STRUCTS, type StructType, dungeonRooms, locate, sightRows, stampStructures, structAt, villageHouses } from '../../src/world/gen/structures';
import { ChunkWriter } from '../../src/world/gen/types';

const SEEDS = [1, 42, 20261129, -9001];
const cell = (g: { blocks: Uint8Array }, x: number, y: number, z: number): number => g.blocks[((((z & 15) << 4) | (x & 15)) << 8) | y];
/** Rows added for the length of `fn`, at the end of the table. */
function withRows<T>(rows: StructType[], fn: () => T): T {
  STRUCTS.push(...rows);
  try { return fn(); } finally { STRUCTS.splice(STRUCTS.length - rows.length, rows.length); }
}
const marker = (key: string, o: Partial<StructType>, id = B.gold_block): StructType => ({
  key, dim: 0, cell: 4, chance: 1, radius: 1, salt: 4001, y: 200, since: GEN, ...o,
  build(w, x, y, z) { w.set(x, y, z, id); },
});

test('a row of a later generator version is built only in worlds of that version', () => {
  const t = marker('t_later', { since: GEN + 1 }), seed = 5, cl = new Climate(seed);
  withRows([t], () => {
    const o = structAt(t, 0, 0, seed, cl, GEN + 1)!;
    assert.ok(o, 'the region has an origin in its own version');
    assert.equal(structAt(t, 0, 0, seed, cl, GEN), null, 'and none in the version before');
    assert.equal(locate('t_later', o[0], o[2], seed, cl, GEN), null);
    const cx = o[0] >> 4, cz = o[2] >> 4;
    assert.equal(cell(genChunk(seed, 0, cx, cz, GEN + 1), o[0], o[1], o[2]), B.gold_block);
    assert.notEqual(cell(genChunk(seed, 0, cx, cz, GEN), o[0], o[1], o[2]), B.gold_block);
  });
});

test('a long row is built from the regions of the chunk and its eight neighbours, wherever its reach lands', () => {
  const R = 40, t: StructType = {
    ...marker('t_long', { long: true, reach: R, salt: 4011 }),
    build(w, x, y, z) { for (const [dx, dz] of [[R, 0], [-R, 0], [0, R], [0, -R]]) w.set(x + dx, y, z + dz, B.gold_block); },
  };
  withRows([t], () => {
    for (const seed of SEEDS) {
      const cl = new Climate(seed);
      let n = 0;
      for (let rz = -2; rz <= 2; rz++) for (let rx = -2; rx <= 2; rx++) {
        const o = structAt(t, rx, rz, seed, cl, GEN)!;
        for (const [dx, dz] of [[R, 0], [-R, 0], [0, R], [0, -R]]) {
          const x = o[0] + dx, z = o[2] + dz, blocks = new Uint8Array(CS * CS * 256), w = new ChunkWriter(blocks, (x >> 4) * 16, (z >> 4) * 16);
          stampStructures(w, 0, x >> 4, z >> 4, seed, cl, GEN);
          assert.equal(cell({ blocks }, x, o[1], z), B.gold_block, `seed ${seed} region ${rx},${rz} at ${dx},${dz}`);
          if (Math.floor(x / 64) !== rx || Math.floor(z / 64) !== rz) n++;
        }
      }
      assert.ok(n > 0, 'some of those cells lie in another region');
    }
  });
});

test('sites: none within 48 of the spawn, 40 of a village, a ruin or an arena, nor two near each other', () => {
  const a: StructType = { ...marker('t_site_a', { site: true, cell: 6, radius: 10, salt: 4021, y: 'surface' }) };
  const b: StructType = { ...marker('t_site_b', { site: true, cell: 7, radius: 14, salt: 4031, y: 'surface' }) };
  const old = STRUCTS.filter((u) => u.dim === 0 && (u.key === 'village' || u.key === 'ruin' || u.key.startsWith('arena')));
  withRows([a, b], () => {
    let made = 0, refused = 0;
    for (const seed of SEEDS) {
      const cl = new Climate(seed), sp = cl.spawn, got: [StructType, number, number][] = [];
      for (const t of [a, b]) for (let rz = -5; rz <= 5; rz++) for (let rx = -5; rx <= 5; rx++) {
        const o = structAt(t, rx, rz, seed, cl, GEN);
        if (!o) { refused++; continue; }
        made++; got.push([t, o[0], o[2]]);
        assert.ok(Math.hypot(o[0] - sp[0], o[2] - sp[1]) >= 48, 'off the spawn');
        for (const u of old) {
          const size = u.cell * 16;
          for (let uz = Math.floor((o[2] - 60) / size); uz <= Math.floor((o[2] + 60) / size); uz++) for (let ux = Math.floor((o[0] - 60) / size); ux <= Math.floor((o[0] + 60) / size); ux++) {
            const q = structAt(u, ux, uz, seed, cl, GEN);
            if (q) assert.ok(Math.hypot(q[0] - o[0], q[2] - o[2]) >= Math.max(40, t.radius + u.radius + 2), `${t.key} clear of ${u.key}`);
          }
        }
      }
      for (const [t, x, z] of got) for (const [u, x2, z2] of got) if (t !== u) assert.ok(Math.hypot(x - x2, z - z2) >= t.radius + u.radius + 2, 'the two sites apart');
    }
    assert.ok(made > 50 && refused > 0, `${made} origins, ${refused} refused`);
  });
});

test('villageHouses and dungeonRooms give what the builds set', () => {
  let houses = 0, rooms = 0;
  for (const seed of SEEDS) {
    const cl = new Climate(seed), dt = STRUCTS.find((t) => t.key === 'dungeon')!;
    for (let rz = -2; rz <= 1; rz++) for (let rx = -2; rx <= 1; rx++) {
      const v = villageHouses(rx, rz, seed, cl, GEN);
      if (v) for (const h of v.houses) {
        const fx = h.face < 2 ? h.hx : h.hx + 1, fz = h.face < 2 ? h.hz + 1 : h.hz;
        const g = genChunk(seed, 0, fx >> 4, fz >> 4, GEN), gh = genChunk(seed, 0, h.hearth[0] >> 4, h.hearth[2] >> 4, GEN);
        assert.equal(cell(g, fx, h.hy + 1, fz), h.bed ? B.bedroll : B.workbench, `seed ${seed} house at ${h.hx},${h.hz}`);
        assert.equal(cell(gh, h.hearth[0], h.hearth[1], h.hearth[2]), B.wardstone, 'the hearthstone');
        assert.equal(h.core, hash01(h.hx, 239, h.hz, seed) < 0.125);
        houses++;
      }
      for (let k = 0; k < 4; k++) {
        const ux = rx * 2 + (k & 1), uz = rz * 2 + (k >> 1), o = structAt(dt, ux, uz, seed, cl, GEN);
        if (!o) continue;
        const l = dungeonRooms(o[0], o[2], mulberry32(hashInt(ux, dt.salt, uz, seed))), m = l[l.length - 1], g = genChunk(seed, 0, m[0] >> 4, m[1] >> 4, GEN);
        assert.ok(l.length >= 3 && l.length <= 5);
        assert.equal(cell(g, m[0], o[1], m[1]), B.chest, 'the chest in the middle of the last room');
        // from version 3 on the last room's chest is a store chest (docs/rpg/DESIGN.md 9.5)
        assert.ok(g.ents.some((e) => e.kind === 'chest' && e.x === m[0] && e.y === o[1] && e.z === m[1] && e.data === (GEN >= 3 ? '+store' : 'dungeon')));
        rooms++;
      }
    }
  }
  assert.ok(houses >= 20 && rooms >= 10, `${houses} houses, ${rooms} dungeons`);
});

// ---- the crew comes on a site ----

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y < SEA ? B.stone : 0); }
  ready(): boolean { return true; }
  topY(): number { return SEA - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { return { x, y, z, kind, data }; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): BlockEnt[] | null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
function host(seed: number, gen?: number): { sim: Sim; store: Flat } {
  const store = new Flat(), sink: Sink = { emit() {}, send() {}, broadcast() {} };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, gen, owner: null, palettes: [], names: {},
    state: { clock: 0.2, tick: 0, rnd: 1, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
  return { sim, store };
}
function stand(sim: Sim, id: string, x: number, y: number, z: number): void {
  const p = sim.players.get(id) ?? sim.join(id, id, null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, y, z);
}
const seen = (sim: Sim, k: string): string[] => [...sim.flags].filter((f) => f.startsWith(`cx:site:${k}.`)).sort();

test('coming on a village sets seen and the region it was first seen in, once for the crew', () => {
  const seed = 42, { sim } = host(seed, GEN), cl = sim.climate, t = STRUCTS.find((q) => q.key === 'village')!, size = t.cell * 16;
  const sp = cl.spawn, a = locate('village', sp[0], sp[1], seed, cl, GEN)!;
  stand(sim, 'far', a[0] + 40, a[1] + 1, a[2]);
  tickSites(sim);
  assert.deepEqual(seen(sim, 'village'), [], '40 strides off the well opens nothing');
  stand(sim, 'near', a[0] + 8.5, a[1] + 1, a[2] + 0.5);
  tickSites(sim);
  const at = `cx:site:village.at:${Math.floor(a[0] / size)},${Math.floor(a[2] / size)}`;
  assert.deepEqual(seen(sim, 'village'), [at, 'cx:site:village.seen'].sort());
  let b: number[] | null = null;
  for (let r = 1; r < 6 && !b; r++) for (let z = -r; z <= r && !b; z++) for (let x = -r; x <= r && !b; x++) { const q = structAt(t, Math.floor(a[0] / size) + x, Math.floor(a[2] / size) + z, seed, cl, GEN); if (q) b = q; }
  assert.ok(b, 'a second village');
  stand(sim, 'far', b[0] + 0.5, b[1] + 1, b[2] + 0.5);
  tickSites(sim);
  assert.deepEqual(seen(sim, 'village'), [at, 'cx:site:village.seen'].sort(), 'a second village sets nothing more');
});

test('coming on a dungeon is standing in one of its rooms; the hearth opens only on a hearthstone of dressed stone', () => {
  const seed = 1, { sim, store } = host(seed, GEN), cl = sim.climate, dt = STRUCTS.find((q) => q.key === 'dungeon')!;
  const o = locate('dungeon', 0, 0, seed, cl, GEN)!, rx = Math.floor(o[0] / 160), rz = Math.floor(o[2] / 160);
  const rooms = dungeonRooms(o[0], o[2], mulberry32(hashInt(rx, dt.salt, rz, seed)));
  stand(sim, 'a', o[0] + 0.5, o[1] + 6, o[2] + 0.5);
  tickSites(sim);
  assert.ok(!sim.flags.has('cx:site:dungeon.seen'), 'in the rock over the room');
  const m = rooms[rooms.length - 1];
  stand(sim, 'a', m[0] + 3.5, o[1] + 1, m[1] - 2.5);
  tickSites(sim);
  assert.deepEqual(seen(sim, 'dungeon'), ['cx:site:dungeon.seen'], 'in the last room, and no region kept');

  const v = (() => { for (let r = 0; r < 4; r++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) { const q = villageHouses(x, z, seed, cl, GEN); if (q) return q; } return null; })()!;
  const h = v.houses[0], [hx, hy, hz] = h.hearth;
  stand(sim, 'b', hx + 0.5, hy + 1, hz + 0.5);
  tickSites(sim);
  assert.ok(!sim.flags.has('cx:site:hearth.seen'), 'a plank where the stone would be');
  store.cells.set(`${hx},${hy},${hz}`, B.wardstone);
  tickSites(sim);
  assert.ok(sim.flags.has('cx:site:hearth.seen'));
  assert.equal(sim.flags.has('cx:site:burned_hearths.seen'), v.burned);
});

test('a site whose lines name what a later version builds has no sight in a world of an older version', () => {
  const t = marker('t_sight', { sight: { dist: 12, since: GEN + 1 } });
  withRows([t], () => {
    assert.ok(!sightRows(0, GEN).includes(t));
    assert.ok(sightRows(0, GEN + 1).includes(t));
    assert.ok(sightRows(0, 1).every((q) => (q.since ?? 1) <= 1 && (q.sight?.since ?? 1) <= 1));
  });
  assert.equal(host(3).sim.gen, 1, 'a record with no version is a world of version 1');
  assert.equal(host(3, GEN).sim.gen, GEN);
});

// ---- the blocks and items of A.2 ----

test('A.2: the eight blocks and two items stand in the tables as the plan gives them', () => {
  const b = (k: string) => BLOCK_BY_KEY.get(k)!;
  assert.deepEqual([b('salt_crust').hard, b('salt_crust').tool, b('salt_crust').drops, b('salt_crust').opaque], [0.3, 'none', [], true]);
  const p = b('snow_prints');
  assert.deepEqual([p.shape, p.box, p.solid, p.replaceable, p.drops, ITEMS.has('snow_prints')], ['box', [0, 0, 0, 16, 1, 16], false, true, [], false]);
  const g = b('ash_glass');
  assert.deepEqual([g.hard, g.tool, g.power, g.drops], [6, 'pick', 3, [['ash_token', 1 / 6, 1, 1]]]);
  const f = b('great_fire');
  assert.deepEqual([f.shape, f.solid, f.light, f.hard, f.drops, f.damage], ['cube', false, [15, 11, 5], 1, [['coal', 1, 1, 2]], 2]);
  const c = b('charred_planks'), o = b('oak_planks');
  assert.deepEqual([c.hard, c.tool, c.sound, c.drops], [o.hard, o.tool, o.sound, [['charred_planks', 1, 1, 1]]]);
  assert.equal(ITEMS.get('charred_planks')!.fuel, undefined, 'no fuel');
  const r = b('rough_block');
  assert.deepEqual([r.faces[2], r.faces[3], r.faces[0], r.hard, r.tool, r.power, r.drops], ['wardstone', 'stone', 'stone', 3, 'pick', 2, [['rough_block', 1, 1, 1]]]);
  const w = b('ward_core');
  assert.deepEqual([w.faces[0], w.hard, w.power, w.drops], ['bedrock', 3, 0, [['ward_core', 1, 1, 1]]]);
  // as wardstone, on a layer of its own that only the base and the eighth stone's foot use, for the look of F.2
  const cb = b('cairn_base'), ws = b('wardstone');
  assert.deepEqual([cb.hard, cb.tool, cb.power, cb.name], [ws.hard, ws.tool, ws.power, ws.name]);
  assert.deepEqual(cb.faces, ws.faces.map(() => 'cairn_base'));
  assert.deepEqual(paintTile('cairn_base'), paintTile(ws.faces[0]), 'the look of wardstone, texel for texel');
  const saw = item('cutter_saw');
  assert.deepEqual([saw.tool, saw.weapon?.dmg, saw.stack, saw.rarity], [{ kind: 'axe', speed: 30, power: 1 }, 5, 1, 2]);
  const jar = item('pot_crystal');
  assert.deepEqual([jar.rarity, jar.stack], [2, 99]);
  assert.ok(RECIPES.some((q) => q.out === 'mana_crystal' && q.n === 8 && q.station === 'hand' && q.in?.length === 1 && q.in[0][0] === 'pot_crystal' && q.in[0][1] === 1));
  const all = BLOCKS.map((q) => q.key);
  // then the held state of the guest bed (plan C row 17), added after them
  // step 5's benches come after them (docs/rpg/DESIGN.md 3.3), followed by arena-craft & faction blocks, so no earlier id moves
  const STEP5 = ['bench2', 'bench3', 'bench4', 'bench5', 'sealed_bench', 'fitted_stone', 'loose_stone'];
  const ARENA = ['hearth_brazier', 'resonance_pylon', 'whetstone_post', 'updraft_pad', 'ward_turret', 'ash_mine', 'town_pylon', 'relic_pedestal', 'seam_beacon', 'zipline_post', 'trial_altar'];
  const tail = STEP5.length + ARENA.length;
  assert.deepEqual(all.slice(-9 - tail, -tail), ['salt_crust', 'snow_prints', 'ash_glass', 'great_fire', 'charred_planks', 'rough_block', 'ward_core', 'cairn_base', 'guest_bed_held'], 'at the end of the table, so no old id moves');
  assert.deepEqual(all.slice(-tail, -ARENA.length), STEP5, 'step 5 blocks stay right after step 4');
  assert.deepEqual(all.slice(-ARENA.length), ARENA, 'arena-craft and faction blocks appended at the very end');
});

test('A.2: a body standing in the fire is harmed as in molten rock at a quarter of the harm', () => {
  const { sim, store } = host(9), x = 4, z = 4;
  store.cells.set(`${x},${SEA},${z}`, B.great_fire);
  stand(sim, 'a', x + 0.5, SEA, z + 0.5);
  const p = sim.players.get('a')!, hp0 = p.stats.hp;
  p.hazardT = 0; p.stats.hurtT = 0;
  tickPlayer(sim, p, STEP);
  assert.equal(hp0 - p.stats.hp, 2);
  assert.equal(p.body.vx, 0, 'no knock');
});
