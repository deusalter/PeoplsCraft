// Floating Sky Islands (`wind_shrine`, `aether_observatory`, `celestial_citadel`):
// catalog & loot integrity, determinism & gen-version gating, altitude separation &
// zero cavern/dungeon collisions, inverted-cone architecture & safe standing spots,
// loot chests, wind-updraft pure query helper, live genChunk stamping, and /skyisland cheat.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CH, CS, GEN } from '../../src/core/constants';
import { B, T_REPLACE, T_SOLID } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { genChunk } from '../../src/sim/genjob';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { cavernsNearChunk, locateCavern } from '../../src/world/gen/caverns';
import { Climate } from '../../src/world/gen/climate';
import { dungeonsNearChunk, locateDungeon } from '../../src/world/gen/dungeons';
import { isLandmarkBlocked, isSkyIslandBlocked } from '../../src/world/gen/structures';
import {
  SKY_ISLAND_CELL_CHUNKS,
  SKY_ISLAND_KINDS,
  SKY_ISLAND_MAX_Y,
  SKY_ISLAND_MIN_Y,
  SKY_ISLAND_SINCE_GEN,
  SKY_ISLAND_SPECS,
  type SkyIslandKind,
  type SkyIslandPlacement,
  buildSkyIsland,
  isInsideWindUpdraft,
  nearestSkyIsland,
  placeSkyIslandsInChunk,
  skyIslandAt,
  skyIslandsInRegion,
} from '../../src/world/gen/skyIslands';
import { ChunkWriter, type EntInit } from '../../src/world/gen/types';

const key3 = (x: number, y: number, z: number): string => `${x},${y},${z}`;
const cell = (g: { blocks: Uint8Array }, x: number, y: number, z: number): number =>
  g.blocks[((((z & 15) << 4) | (x & 15)) << 8) | y];

const EXPECTED_LOOT: Record<SkyIslandKind, string> = {
  wind_shrine: 'sky_wind_shrine',
  aether_observatory: 'sky_observatory',
  celestial_citadel: 'sky_citadel',
};

interface NormalizedChest {
  x: number;
  y: number;
  z: number;
  table: string;
}

function normalizeChest(entry: unknown, fallbackTable: string): NormalizedChest {
  if (Array.isArray(entry)) {
    return {
      x: Number(entry[0]),
      y: Number(entry[1]),
      z: Number(entry[2]),
      table: typeof entry[3] === 'string' ? entry[3] : fallbackTable,
    };
  }
  const obj = entry as Record<string, unknown>;
  const table =
    typeof obj.table === 'string'
      ? obj.table
      : typeof obj.lootTable === 'string'
        ? obj.lootTable
        : typeof obj.loot === 'string'
          ? obj.loot
          : fallbackTable;
  return {
    x: Number(obj.x),
    y: Number(obj.y),
    z: Number(obj.z),
    table,
  };
}

interface SkyIslandSnapshot {
  written: Map<string, number>;
  nonAir: Map<string, number>;
  ents: EntInit[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  getAt: (x: number, y: number, z: number) => number;
}

/**
 * Chunk-scoped RecordingWriter that faithfully mirrors `ChunkWriter` clipping to
 * [ox, ox + 15] x [oz, oz + 15] in open sky air while merging writes across all chunks
 * overlapping a floating sky island.
 */
class SkyRecordingWriter extends ChunkWriter {
  constructor(
    ox: number,
    oz: number,
    readonly written: Map<string, number>,
    readonly nonAir: Map<string, number>,
    private readonly bounds: {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      minZ: number;
      maxZ: number;
    },
  ) {
    super(new Uint8Array(0), ox, oz);
  }

  override inside(x: number, y: number, z: number): boolean {
    const lx = x - this.ox;
    const lz = z - this.oz;
    return lx >= 0 && lx < CS && lz >= 0 && lz < CS && y >= 1 && y < CH;
  }

  override get(x: number, y: number, z: number): number {
    if (!this.inside(x, y, z)) return -1;
    return this.written.get(key3(x, y, z)) ?? 0;
  }

  override set(x: number, y: number, z: number, id: number): void {
    if (!this.inside(x, y, z)) return;
    const k = key3(x, y, z);
    this.written.set(k, id);
    if (id === 0) {
      this.nonAir.delete(k);
    } else {
      this.nonAir.set(k, id);
      if (x < this.bounds.minX) this.bounds.minX = x;
      if (x > this.bounds.maxX) this.bounds.maxX = x;
      if (y < this.bounds.minY) this.bounds.minY = y;
      if (y > this.bounds.maxY) this.bounds.maxY = y;
      if (z < this.bounds.minZ) this.bounds.minZ = z;
      if (z > this.bounds.maxZ) this.bounds.maxZ = z;
    }
  }

  override soft(x: number, y: number, z: number, id: number): void {
    if (!this.inside(x, y, z)) return;
    const cur = this.get(x, y, z);
    if (cur >= 0 && T_REPLACE[cur]) this.set(x, y, z, id);
  }

  override fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number): void {
    const ax = Math.max(x0, this.ox);
    const bx = Math.min(x1, this.ox + CS - 1);
    const az = Math.max(z0, this.oz);
    const bz = Math.min(z1, this.oz + CS - 1);
    for (let z = az; z <= bz; z++) {
      for (let x = ax; x <= bx; x++) {
        for (let y = y0; y <= y1; y++) this.set(x, y, z, id);
      }
    }
  }

  override ent(x: number, y: number, z: number, kind: string, data = ''): void {
    if (this.inside(x, y, z)) this.ents.push({ x, y, z, kind, data });
  }
}

function captureSkyIsland(p: SkyIslandPlacement, seed = 42): SkyIslandSnapshot {
  const written = new Map<string, number>();
  const nonAir = new Map<string, number>();
  const ents: EntInit[] = [];
  const bounds = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  const cx0 = (p.x - p.reach - 4) >> 4;
  const cx1 = (p.x + p.reach + 4) >> 4;
  const cz0 = (p.z - p.reach - 4) >> 4;
  const cz1 = (p.z + p.reach + 4) >> 4;
  for (let cz = cz0; cz <= cz1; cz++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const rw = new SkyRecordingWriter(cx * CS, cz * CS, written, nonAir, bounds);
      buildSkyIsland(rw, p, seed);
      ents.push(...rw.ents);
    }
  }
  return {
    written,
    nonAir,
    ents,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minY: bounds.minY,
    maxY: bounds.maxY,
    minZ: bounds.minZ,
    maxZ: bounds.maxZ,
    getAt: (x, y, z) => written.get(key3(x, y, z)) ?? 0,
  };
}

function countNonZero(buf: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] !== 0) n++;
  }
  return n;
}

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };

function setupSim(seed = 42, gen = GEN) {
  const fx: Fx[] = [];
  const blocks = new Map<string, number>();
  const ents = new Map<string, BlockEnt>();
  const store: RealmStore = {
    onChange: null,
    getBlock: (x, y, z) => {
      const k = key3(x, y, z);
      const placed = blocks.get(k);
      if (placed !== undefined) return placed;
      return y >= 0 && y <= 64 ? B.stone : 0;
    },
    ready: () => true,
    topY: () => 64,
    biomeAt: () => 0,
    setBlock: (x, y, z, id) => {
      blocks.set(key3(x, y, z), id);
      return true;
    },
    getEnt: (x, y, z) => ents.get(key3(x, y, z)) ?? null,
    setEnt: (x, y, z, kind, data) => {
      const ent: BlockEnt = { x, y, z, kind, data };
      ents.set(key3(x, y, z), ent);
      return ent;
    },
    removeEnt: (x, y, z) => {
      ents.delete(key3(x, y, z));
    },
    sky: () => 15,
    block: () => 0,
    chunkEnts: () => null,
    areaReady: () => true,
    touch() {},
  };
  const sink: Sink = {
    emit(_to, e) {
      fx.push(e);
    },
    send() {},
    broadcast() {},
  };
  const record: WorldRecord = {
    format: 4,
    id: 'skyisland-test',
    name: 'SkyIslandTest',
    seed,
    seedText: String(seed),
    gen,
    created: 0,
    played: 0,
    owner: 'local',
    palettes: [],
    names: {},
    state: {
      clock: 0.2,
      tick: 1000,
      rnd: 7777,
      flags: [],
      quest: 0,
      events: { a: null, k: 0, g: 0, l: -10 },
      homes: [],
      worldSpawn: [0, 0],
      gates: [],
      summons: [],
      owed: {},
    },
  };
  const sim = new Sim(
    record,
    { cheats: true, maxPlayers: 8, solo: false, manual: true },
    {
      sink,
      chunks: NO_SOURCE,
      edits: new EditMaps(new MemStorage(), []),
      store: () => store,
      log() {},
      requestSave() {},
    },
  );
  const p = sim.join('p1', 'Skyfarer', null, false);
  p.loading = false;
  p.clientReady = true;
  p.arriving = -1;
  const cl = new Climate(seed);
  const [sx, sz] = cl.spawn;
  p.body.teleport(sx + 0.5, 80, sz + 0.5);
  sendTp(sim, p, false);
  return { sim, p, cl, fx };
}

// ----------------------------------------------------------------------------
// 1. Catalog & Loot Integrity
// ----------------------------------------------------------------------------

test('catalog & loot integrity: all 3 SKY_ISLAND_KINDS exist in SKY_ISLAND_SPECS with valid LOOT tables and ITEMS', () => {
  assert.deepEqual([...SKY_ISLAND_KINDS], ['wind_shrine', 'aether_observatory', 'celestial_citadel']);
  assert.equal(SKY_ISLAND_SINCE_GEN, 3);
  assert.equal(SKY_ISLAND_MIN_Y, 148);
  assert.equal(SKY_ISLAND_MAX_Y, 178);
  assert.equal(SKY_ISLAND_CELL_CHUNKS, 14);

  for (const kind of SKY_ISLAND_KINDS) {
    const spec = SKY_ISLAND_SPECS[kind];
    assert.ok(spec, `SKY_ISLAND_SPECS.${kind} exists`);
    assert.equal(spec.lootTable, EXPECTED_LOOT[kind], `${kind} spec.lootTable matches ${EXPECTED_LOOT[kind]}`);

    const tableKey = EXPECTED_LOOT[kind];
    const table = LOOT[tableKey];
    assert.ok(table, `LOOT.${tableKey} exists`);
    assert.ok(table.rolls[0] >= 1 && table.rolls[1] >= table.rolls[0], `${tableKey} rolls range valid`);
    assert.ok(table.coins[0] >= 0 && table.coins[1] >= table.coins[0], `${tableKey} coins range valid`);
    assert.ok(table.mod >= 0 && table.mod <= 1, `${tableKey} mod chance in [0, 1]`);
    assert.ok(table.entries.length > 0, `${tableKey} has non-empty entries`);

    for (const [itemKey, min, max] of table.always ?? []) {
      assert.ok(ITEMS.has(itemKey), `${tableKey}.always item '${itemKey}' exists in ITEMS`);
      assert.ok(min >= 1 && max >= min, `${tableKey}.always '${itemKey}' count range valid`);
    }
    for (const [itemKey, weight, min, max] of table.entries) {
      assert.ok(ITEMS.has(itemKey), `${tableKey}.entries item '${itemKey}' exists in ITEMS`);
      assert.ok(weight > 0, `${tableKey}.entries '${itemKey}' weight > 0`);
      assert.ok(min >= 1 && max >= min, `${tableKey}.entries '${itemKey}' count range valid`);
    }
  }
});

// ----------------------------------------------------------------------------
// 2. Determinism, Gen-Version Gating & Dimension Filtering
// ----------------------------------------------------------------------------

test('determinism & gen-version gating: identical seeds match, gen < 3 spawns zero islands, and non-Overworld dims stamp nothing', () => {
  const seed = 42;
  const anyIsland = nearestSkyIsland(seed, 0, 0, undefined, 16, GEN);
  assert.ok(anyIsland, 'nearestSkyIsland finds a sky island on seed 42');

  // Exact determinism across skyIslandAt, skyIslandsInRegion, nearestSkyIsland
  const atCell = skyIslandAt(anyIsland.rx, anyIsland.rz, seed, GEN);
  assert.deepEqual(atCell, anyIsland, 'skyIslandAt(rx, rz) matches nearestSkyIsland result');

  const againNearest = nearestSkyIsland(seed, 0, 0, undefined, 16, GEN);
  assert.deepEqual(againNearest, anyIsland, 'nearestSkyIsland is deterministic for identical seed');

  const regA = skyIslandsInRegion(seed, anyIsland.x - 256, anyIsland.z - 256, anyIsland.x + 256, anyIsland.z + 256, undefined, GEN);
  const regB = skyIslandsInRegion(seed, anyIsland.x - 256, anyIsland.z - 256, anyIsland.x + 256, anyIsland.z + 256, undefined, GEN);
  assert.deepEqual(regA, regB, 'skyIslandsInRegion is deterministic');
  assert.ok(
    regA.some((item) => item.id === anyIsland.id && item.x === anyIsland.x && item.z === anyIsland.z),
    'skyIslandsInRegion includes located sky island',
  );

  // Kind-filtered queries return only that kind
  for (const kind of SKY_ISLAND_KINDS) {
    const found = nearestSkyIsland(seed, 0, 0, kind, 24, GEN);
    assert.ok(found, `nearestSkyIsland locates ${kind}`);
    assert.equal(found.kind, kind);
    const regKind = skyIslandsInRegion(seed, found.x - 300, found.z - 300, found.x + 300, found.z + 300, kind, GEN);
    assert.ok(regKind.length >= 1, `skyIslandsInRegion finds >= 1 ${kind}`);
    for (const item of regKind) {
      assert.equal(item.kind, kind, `kind-filtered skyIslandsInRegion only returns ${kind}`);
    }
  }

  // Gen-version gating: gen < SKY_ISLAND_SINCE_GEN returns null / [] and stamps 0 blocks
  const islandCx = anyIsland.x >> 4;
  const islandCz = anyIsland.z >> 4;
  for (const oldGen of [1, 2] as const) {
    assert.equal(skyIslandAt(anyIsland.rx, anyIsland.rz, seed, oldGen), null, `skyIslandAt null in gen ${oldGen}`);
    assert.deepEqual(
      skyIslandsInRegion(seed, anyIsland.x - 512, anyIsland.z - 512, anyIsland.x + 512, anyIsland.z + 512, undefined, oldGen),
      [],
      `skyIslandsInRegion empty in gen ${oldGen}`,
    );
    assert.equal(nearestSkyIsland(seed, 0, 0, undefined, 10, oldGen), null, `nearestSkyIsland null in gen ${oldGen}`);

    const buf = new Uint8Array(CS * CS * CH);
    const w = new ChunkWriter(buf, islandCx * CS, islandCz * CS);
    placeSkyIslandsInChunk(w, 0, islandCx, islandCz, seed, oldGen);
    assert.equal(countNonZero(buf), 0, `placeSkyIslandsInChunk stamps 0 blocks in gen ${oldGen}`);
    assert.equal(w.ents.length, 0, `placeSkyIslandsInChunk stamps 0 entities in gen ${oldGen}`);
  }

  // Non-Overworld dimensions (dim !== 0) stamp zero blocks and zero entities
  for (const dim of [1, 2] as const) {
    const buf = new Uint8Array(CS * CS * CH);
    const w = new ChunkWriter(buf, islandCx * CS, islandCz * CS);
    placeSkyIslandsInChunk(w, dim, islandCx, islandCz, seed, GEN);
    assert.equal(countNonZero(buf), 0, `placeSkyIslandsInChunk stamps 0 blocks in dim ${dim}`);
    assert.equal(w.ents.length, 0, `placeSkyIslandsInChunk stamps 0 entities in dim ${dim}`);
  }

  // Repeated buildSkyIsland calls produce byte-for-byte identical blocks & entities
  const snapA = captureSkyIsland(anyIsland, seed);
  const snapB = captureSkyIsland(anyIsland, seed);
  assert.deepEqual(snapA.written, snapB.written, 'buildSkyIsland blocks are deterministic');
  assert.deepEqual(snapA.ents, snapB.ents, 'buildSkyIsland entities are deterministic');
});

// ----------------------------------------------------------------------------
// 3. Altitude Separation, Horizontal Non-Overlap & Zero Cavern/Dungeon Collisions
// ----------------------------------------------------------------------------

test('altitude separation & zero collisions: decks stay in [148, 178], stamped blocks in [128, 250], non-overlapping, and disjoint from caverns/dungeons', () => {
  const seeds = [42, 1337, 9001];
  let totalPlacements = 0;
  const seenKinds = new Set<SkyIslandKind>();

  for (const seed of seeds) {
    const islands = skyIslandsInRegion(seed, -1400, -1400, 1400, 1400, undefined, GEN);
    assert.ok(islands.length >= 6, `seed ${seed}: expected >= 6 sky islands in 2800x2800 region (got ${islands.length})`);
    totalPlacements += islands.length;

    const seenIds = new Set<string>();
    for (const p of islands) {
      seenKinds.add(p.kind);
      assert.equal(seenIds.has(p.id), false, `seed ${seed}: unique sky island id '${p.id}'`);
      seenIds.add(p.id);
      assert.ok(
        p.y >= SKY_ISLAND_MIN_Y && p.y <= SKY_ISLAND_MAX_Y,
        `seed ${seed} ${p.kind}: deck y=${p.y} within [${SKY_ISLAND_MIN_Y}, ${SKY_ISLAND_MAX_Y}]`,
      );
      assert.ok(p.radius > 0 && p.coneDepth > 0 && p.reach >= p.radius, `seed ${seed} ${p.kind}: valid radius/coneDepth/reach`);
      assert.ok(
        p.y - p.coneDepth >= 120,
        `seed ${seed} ${p.kind}: cone bottom (${p.y - p.coneDepth}) stays high in the sky`,
      );
    }

    // No two sky islands overlap each other horizontally
    for (let i = 0; i < islands.length; i++) {
      for (let j = i + 1; j < islands.length; j++) {
        const a = islands[i];
        const b = islands[j];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(
          dist > a.radius + b.radius,
          `seed ${seed}: islands ${a.id} and ${b.id} do not overlap horizontally (dist=${dist.toFixed(1)}, rSum=${a.radius + b.radius})`,
        );
      }
    }

    // Stamp sampled islands and verify vertical bounds [128, 250] + zero cavern/dungeon vertical overlap
    const cl = new Climate(seed);
    const sample = islands.slice(0, 4);
    for (const p of sample) {
      const snap = captureSkyIsland(p, seed);
      assert.ok(
        snap.minY >= 128,
        `seed ${seed} ${p.kind}: lowest stamped block y=${snap.minY} >= 128 (well above underground caverns)`,
      );
      assert.ok(
        snap.maxY <= 250,
        `seed ${seed} ${p.kind}: highest stamped block y=${snap.maxY} <= 250`,
      );

      const cx0 = (p.x - p.reach) >> 4;
      const cx1 = (p.x + p.reach) >> 4;
      const cz0 = (p.z - p.reach) >> 4;
      const cz1 = (p.z + p.reach) >> 4;
      for (let cz = cz0; cz <= cz1; cz++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          for (const cav of cavernsNearChunk(0, cx, cz, seed, cl, GEN)) {
            assert.ok(
              cav.y + cav.height < snap.minY,
              `seed ${seed}: cavern roof (${cav.y + cav.height}) stays strictly below sky island minY (${snap.minY})`,
            );
          }
          for (const dung of dungeonsNearChunk(0, cx, cz, seed, cl, GEN)) {
            const maxRoomY = Math.max(...dung.rooms.map((r) => r.y1));
            assert.ok(
              maxRoomY < snap.minY,
              `seed ${seed}: dungeon top (${maxRoomY}) stays strictly below sky island minY (${snap.minY})`,
            );
          }
        }
      }
    }
  }

  assert.ok(totalPlacements >= 24, `sampled dozens of sky islands across 3 seeds (got ${totalPlacements})`);
  assert.equal(seenKinds.size, 3, 'all 3 sky island archetypes appear across sampled regions');

  // Cross-check located Overworld cavern & dungeon chunks against overlapping sky islands
  const cl42 = new Climate(42);
  const [sx, sz] = cl42.spawn;
  const blocked = (x: number, z: number, r: number, d: number) => isLandmarkBlocked(x, z, r, d, 42, cl42, GEN);
  const cav = locateCavern('quartz', sx, sz, 42, cl42, GEN, blocked, 18);
  if (cav) {
    const nearbySky = skyIslandsInRegion(42, cav.x - 48, cav.z - 48, cav.x + 48, cav.z + 48, undefined, GEN);
    for (const sky of nearbySky) {
      assert.ok(sky.y - sky.coneDepth > cav.y + cav.height + 20, 'sky island clears underground cavern vertically');
    }
  }
  const dung = locateDungeon('sun_reliquary', sx, sz, 42, cl42, GEN, blocked, 18);
  if (dung) {
    const maxDungY = Math.max(...dung.rooms.map((r) => r.y1));
    const nearbySky = skyIslandsInRegion(42, dung.x - 48, dung.z - 48, dung.x + 48, dung.z + 48, undefined, GEN);
    for (const sky of nearbySky) {
      assert.ok(sky.y - sky.coneDepth > maxDungY + 10, 'sky island clears surface/underground dungeon vertically');
    }
  }
});

// ----------------------------------------------------------------------------
// 4. Architecture, Inverted Cone, Safe Standing Spot, Chests, Beacons & Live genChunk
// ----------------------------------------------------------------------------

test('architecture & live genChunk: all 3 archetypes build tapered cones, safe standing spots, loot chests, updrafts/beacons, and stamp into live Overworld chunks', () => {
  const seed = 42;
  const cl = new Climate(seed);
  const foundByKind = new Map<SkyIslandKind, SkyIslandPlacement>();

  for (const kind of SKY_ISLAND_KINDS) {
    const candidates = skyIslandsInRegion(seed, -3000, -3000, 3000, 3000, kind, GEN)
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const p = candidates.find((c) => !isSkyIslandBlocked(c.x, c.z, c.reach + 2, seed, cl, GEN)) ?? null;
    assert.ok(p, `located unblocked ${kind} on seed ${seed}`);
    assert.equal(p.kind, kind);
    assert.equal(p.lootTable, EXPECTED_LOOT[kind], `${kind}: placement lootTable matches ${EXPECTED_LOOT[kind]}`);
    foundByKind.set(kind, p);

    const snap = captureSkyIsland(p, seed);
    assert.ok(snap.nonAir.size >= 150, `${kind}: substantial floating island mass (got ${snap.nonAir.size} blocks)`);
    assert.ok(snap.minY >= 128 && snap.maxY <= 250, `${kind}: vertical extent [${snap.minY}, ${snap.maxY}] within [128, 250]`);

    // Horizontal footprint stays bounded by reach so chunk clipping never slices the island
    const maxHoriz = Math.max(
      Math.abs(snap.minX - p.x),
      Math.abs(snap.maxX - p.x),
      Math.abs(snap.minZ - p.z),
      Math.abs(snap.maxZ - p.z),
    );
    assert.ok(
      maxHoriz <= p.reach,
      `${kind}: horizontal footprint (${maxHoriz}) fits within ±reach (${p.reach})`,
    );

    // Tapered inverted-cone underside narrows as dy decreases below deck y
    const sliceCounts = new Map<number, number>();
    const sliceMaxR = new Map<number, number>();
    for (const [k] of snap.nonAir) {
      const [bx, by, bz] = k.split(',').map(Number);
      if (by > p.y) continue;
      sliceCounts.set(by, (sliceCounts.get(by) ?? 0) + 1);
      const r = Math.hypot(bx - p.x, bz - p.z);
      if (r > (sliceMaxR.get(by) ?? 0)) sliceMaxR.set(by, r);
    }
    const undersideYs = [...sliceCounts.keys()].filter((y) => y <= p.y).sort((a, b) => b - a);
    assert.ok(undersideYs.length >= 4, `${kind}: inverted cone has >= 4 vertical layers (got ${undersideYs.length})`);
    const topBandEnd = Math.max(1, Math.floor(undersideYs.length / 3));
    const midBandEnd = Math.max(topBandEnd + 1, Math.floor((undersideYs.length * 2) / 3));
    const avgCount = (ys: number[]) => ys.reduce((acc, y) => acc + (sliceCounts.get(y) ?? 0), 0) / ys.length;
    const avgRadius = (ys: number[]) => ys.reduce((acc, y) => acc + (sliceMaxR.get(y) ?? 0), 0) / ys.length;

    const topYs = undersideYs.slice(0, topBandEnd);
    const midYs = undersideYs.slice(topBandEnd, midBandEnd);
    const botYs = undersideYs.slice(midBandEnd);
    assert.ok(
      avgCount(topYs) > avgCount(midYs) && avgCount(midYs) > avgCount(botYs),
      `${kind}: inverted cone cross-section area tapers downward (top=${avgCount(topYs).toFixed(1)}, mid=${avgCount(midYs).toFixed(1)}, bot=${avgCount(botYs).toFixed(1)})`,
    );
    assert.ok(
      avgRadius(topYs) > avgRadius(botYs),
      `${kind}: inverted cone radius narrows toward bottom tip (topR=${avgRadius(topYs).toFixed(1)}, botR=${avgRadius(botYs).toFixed(1)})`,
    );

    // Safe standing spot: solid block at (standX, standY - 1, standZ), non-solid/open air at standY and standY + 1
    const floorId = snap.getAt(p.standX, p.standY - 1, p.standZ);
    assert.equal(
      T_SOLID[floorId],
      1,
      `${kind}: solid block under standing spot (${p.standX},${p.standY - 1},${p.standZ}), got block ${floorId}`,
    );
    const stand0 = snap.getAt(p.standX, p.standY, p.standZ);
    const stand1 = snap.getAt(p.standX, p.standY + 1, p.standZ);
    assert.equal(T_SOLID[stand0], 0, `${kind}: non-solid/open air at standY (${p.standX},${p.standY},${p.standZ}), got ${stand0}`);
    assert.equal(T_SOLID[stand1], 0, `${kind}: non-solid/open air at standY+1 (${p.standX},${p.standY + 1},${p.standZ}), got ${stand1}`);

    // Loot chests: B.chest block + matching chest entity at every p.chests entry
    assert.ok(p.chests.length >= 1, `${kind}: declares >= 1 loot chest`);
    const chestEnts = snap.ents.filter((e) => e.kind === 'chest');
    assert.equal(chestEnts.length, p.chests.length, `${kind}: stamped chest entities match p.chests count`);

    const entKeys = new Set<string>();
    for (const e of snap.ents) {
      const ek = key3(e.x, e.y, e.z);
      assert.equal(entKeys.has(ek), false, `${kind}: no duplicate entities at ${ek}`);
      entKeys.add(ek);
    }

    const normChests = p.chests.map((c) => normalizeChest(c, p.lootTable));
    for (const ch of normChests) {
      assert.equal(ch.table, EXPECTED_LOOT[kind], `${kind}: chest uses ${EXPECTED_LOOT[kind]}`);
      assert.equal(snap.getAt(ch.x, ch.y, ch.z), B.chest, `${kind}: B.chest stamped at (${ch.x},${ch.y},${ch.z})`);
      assert.ok(
        chestEnts.some((e) => e.x === ch.x && e.y === ch.y && e.z === ch.z && e.data === ch.table),
        `${kind}: chest entity stamped at (${ch.x},${ch.y},${ch.z}) with loot table '${ch.table}'`,
      );
    }

    // Archetype-specific features
    if (kind === 'wind_shrine') {
      assert.ok(p.updrafts.length >= 1, 'wind_shrine: declares >= 1 wind updraft zone');
      for (const u of p.updrafts) {
        assert.ok(u.radius > 0 && u.height > 0 && u.boost > 0, 'wind_shrine: updraft has positive radius/height/boost');
        const ux = Math.floor(u.x);
        const uy = Math.floor(u.y);
        const uz = Math.floor(u.z);
        const hasPad =
          snap.getAt(ux, uy, uz) === B.updraft_pad ||
          snap.getAt(ux, uy - 1, uz) === B.updraft_pad;
        assert.equal(
          hasPad,
          true,
          `wind_shrine: B.updraft_pad stamped at updraft center (${ux},${uy},${uz}) (got at y=${snap.getAt(ux, uy, uz)}, y-1=${snap.getAt(ux, uy - 1, uz)})`,
        );
      }
    } else if (kind === 'aether_observatory') {
      assert.ok(p.beacon, 'aether_observatory: has non-null astrolabe beacon anchor');
      assert.equal(p.beacon.tier, 'observatory');
      assert.ok(p.beacon.scale > 0 && p.beacon.y >= p.y, 'aether_observatory: beacon sits at/above deck with positive scale');
    } else if (kind === 'celestial_citadel') {
      assert.ok(p.beacon, 'celestial_citadel: has non-null astrolabe beacon anchor');
      assert.equal(p.beacon.tier, 'citadel');
      assert.ok(p.beacon.scale > 0 && p.beacon.y >= p.y, 'celestial_citadel: beacon sits at/above deck with positive scale');
    }

    // Live genChunk in Overworld stamps sky island blocks and chest entities cleanly
    const standChunk = genChunk(seed, 0, p.standX >> 4, p.standZ >> 4, GEN);
    assert.equal(
      T_SOLID[cell(standChunk, p.standX, p.standY - 1, p.standZ)],
      1,
      `${kind}: live genChunk stamps solid standing floor at (${p.standX},${p.standY - 1},${p.standZ})`,
    );
    assert.equal(
      T_SOLID[cell(standChunk, p.standX, p.standY, p.standZ)],
      0,
      `${kind}: live genChunk leaves standY open`,
    );
    assert.equal(
      T_SOLID[cell(standChunk, p.standX, p.standY + 1, p.standZ)],
      0,
      `${kind}: live genChunk leaves standY+1 open`,
    );

    const firstChest = normChests[0];
    const chCx = firstChest.x >> 4;
    const chCz = firstChest.z >> 4;
    const liveChestChunk = genChunk(seed, 0, chCx, chCz, GEN);
    assert.equal(
      cell(liveChestChunk, firstChest.x, firstChest.y, firstChest.z),
      B.chest,
      `${kind}: live genChunk stamps B.chest at (${firstChest.x},${firstChest.y},${firstChest.z})`,
    );
    assert.ok(
      liveChestChunk.ents.some(
        (e) => e.kind === 'chest' && e.x === firstChest.x && e.y === firstChest.y && e.z === firstChest.z && e.data === firstChest.table,
      ),
      `${kind}: live genChunk stamps chest entity with '${firstChest.table}'`,
    );

    // Gen 2 chunk does not stamp gen-3 sky island chest entities
    const oldChestChunk = genChunk(seed, 0, chCx, chCz, 2);
    assert.equal(
      oldChestChunk.ents.some((e) => e.kind === 'chest' && e.data === firstChest.table),
      false,
      `${kind}: gen 2 genChunk stamps zero '${firstChest.table}' chests`,
    );
  }

  // Citadel beacon scale strictly exceeds observatory beacon scale
  const obs = foundByKind.get('aether_observatory')!;
  const cit = foundByKind.get('celestial_citadel')!;
  assert.ok(obs.beacon && cit.beacon);
  assert.ok(
    cit.beacon.scale > obs.beacon.scale,
    `celestial_citadel beacon scale (${cit.beacon.scale}) > aether_observatory scale (${obs.beacon.scale})`,
  );
});

// ----------------------------------------------------------------------------
// 5. isInsideWindUpdraft Pure Query Helper
// ----------------------------------------------------------------------------

test('isInsideWindUpdraft detects active column from pad center to top and rejects outside radius, below pad, above top, or old gen', () => {
  const seed = 42;
  const shrine = nearestSkyIsland(seed, 0, 0, 'wind_shrine', 24, GEN);
  assert.ok(shrine && shrine.updrafts.length >= 1, 'located wind_shrine with updraft zone');
  const u = shrine.updrafts[0];

  // Positive hits inside column
  const atBase = isInsideWindUpdraft(seed, u.x, u.y + 0.5, u.z, GEN);
  assert.ok(atBase, 'isInsideWindUpdraft truthy near pad center');
  assert.ok(atBase.boost > 0, `updraft boost > 0 (got ${atBase.boost})`);

  const atMid = isInsideWindUpdraft(seed, u.x, u.y + Math.max(1, u.height * 0.5), u.z, GEN);
  assert.ok(atMid && atMid.boost > 0, 'isInsideWindUpdraft truthy mid-column');

  const atUpper = isInsideWindUpdraft(seed, u.x, u.y + Math.max(1, u.height - 0.5), u.z, GEN);
  assert.ok(atUpper && atUpper.boost > 0, 'isInsideWindUpdraft truthy near upper column');

  const offCenterInside = isInsideWindUpdraft(seed, u.x + u.radius * 0.4, u.y + 2, u.z, GEN);
  assert.ok(offCenterInside && offCenterInside.boost > 0, 'isInsideWindUpdraft truthy slightly off-center inside radius');

  // Negative hits outside column
  assert.equal(
    isInsideWindUpdraft(seed, u.x + u.radius + 2.5, u.y + 2, u.z, GEN),
    null,
    'isInsideWindUpdraft returns null outside horizontal radius',
  );
  assert.equal(
    isInsideWindUpdraft(seed, u.x, u.y - 2.5, u.z, GEN),
    null,
    'isInsideWindUpdraft returns null below pad y',
  );
  assert.equal(
    isInsideWindUpdraft(seed, u.x, u.y + u.height + 2.5, u.z, GEN),
    null,
    'isInsideWindUpdraft returns null above y + height',
  );
  assert.equal(
    isInsideWindUpdraft(seed, u.x, u.y + 2, u.z, 2),
    null,
    'isInsideWindUpdraft returns null for gen < SKY_ISLAND_SINCE_GEN',
  );
});

// ----------------------------------------------------------------------------
// 6. /skyisland Cheat Command Integration
// ----------------------------------------------------------------------------

test('/skyisland cheat command handles invalid args and teleports player into Overworld at island standing spot for all archetypes', () => {
  const seed = 42;
  const { sim, p, cl } = setupSim(seed, GEN);
  const [sx, sz] = cl.spawn;

  // Invalid argument returns usage string and does NOT teleport player
  p.body.teleport(sx + 0.5, 80, sz + 0.5);
  const beforeX = p.body.x;
  const beforeY = p.body.y;
  const beforeZ = p.body.z;
  const badReply = cheat(sim, p, 'skyisland unknown_archetype');
  assert.ok(badReply.length > 0, 'invalid skyisland arg returns non-empty usage string');
  assert.ok(
    /wind|observatory|citadel|skyisland/i.test(badReply),
    `invalid skyisland arg mentions valid options (got "${badReply}")`,
  );
  assert.equal(p.body.x, beforeX, 'invalid skyisland arg does not teleport player X');
  assert.equal(p.body.y, beforeY, 'invalid skyisland arg does not teleport player Y');
  assert.equal(p.body.z, beforeZ, 'invalid skyisland arg does not teleport player Z');

  // Valid commands: skyisland, skyisland wind, skyisland observatory, skyisland citadel
  const cases: Array<{ cmd: string; kind?: SkyIslandKind }> = [
    { cmd: 'skyisland wind', kind: 'wind_shrine' },
    { cmd: 'skyisland observatory', kind: 'aether_observatory' },
    { cmd: 'skyisland citadel', kind: 'celestial_citadel' },
    { cmd: 'skyisland', kind: undefined },
  ];

  for (const { cmd, kind } of cases) {
    p.dim = 0;
    p.body.teleport(sx + 0.5, 80, sz + 0.5);
    const startX = p.body.x;
    const startZ = p.body.z;

    const reply = cheat(sim, p, cmd);
    assert.ok(reply.length > 0, `"${cmd}" returns a non-empty reply`);
    assert.equal(p.dim, 0, `"${cmd}" keeps/places player in Overworld (dim === 0)`);

    const expected = nearestSkyIsland(seed, startX, startZ, kind, 24, GEN);
    assert.ok(expected, `nearestSkyIsland finds expected target for "${cmd}"`);
    assert.ok(
      Math.abs(p.body.x - (expected.standX + 0.5)) <= 0.5 &&
        Math.abs(p.body.y - expected.standY) <= 0.5 &&
        Math.abs(p.body.z - (expected.standZ + 0.5)) <= 0.5,
      `"${cmd}" teleports player to (${expected.standX + 0.5}, ${expected.standY}, ${expected.standZ + 0.5}), got (${p.body.x.toFixed(1)}, ${p.body.y.toFixed(1)}, ${p.body.z.toFixed(1)})`,
    );
    assert.ok(
      p.body.y >= SKY_ISLAND_MIN_Y && p.body.y <= 250,
      `"${cmd}" teleports player to high sky altitude (y=${p.body.y})`,
    );
  }

  // Calling from non-Overworld dimension returns player to Overworld at the sky island
  p.dim = 1;
  p.body.teleport(sx + 0.5, 80, sz + 0.5);
  const crossDimReply = cheat(sim, p, 'skyisland citadel');
  assert.ok(crossDimReply.length > 0, 'cross-dim skyisland citadel returns reply');
  assert.equal(p.dim, 0, 'cross-dim skyisland citadel switches player to Overworld (dim === 0)');
  assert.ok(p.body.y >= SKY_ISLAND_MIN_Y, `cross-dim skyisland citadel places player at sky altitude (y=${p.body.y})`);
});
