// Underground Set-Piece Caverns (`quartz`, `magma`, `fungal`):
// catalog & loot integrity, handcrafted architecture & safe standing spots,
// determinism & gen-version gating, surface safety & spawn/site clearance,
// live genChunk stamping, and /cavern cheat command integration.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CH, CS, GEN } from '../../src/core/constants';
import { B, T_EMITS, T_REPLACE, T_SOLID } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { MOBS } from '../../src/data/mobs';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import { genChunk } from '../../src/sim/genjob';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import {
  CAVERN_KINDS,
  CAVERN_SINCE_GEN,
  CAVERN_SPAWN_CLEAR,
  CAVERN_SPECS,
  type CavernKind,
  type CavernPlacement,
  buildCavern,
  cavernAt,
  cavernsNearChunk,
  locateCavern,
  placeCavernsInChunk,
} from '../../src/world/gen/caverns';
import { Climate } from '../../src/world/gen/climate';
import { dungeonsNearChunk } from '../../src/world/gen/dungeons';
import { isLandmarkNear, landmarksNearChunk } from '../../src/world/gen/landmarks';
import { isLandmarkBlocked } from '../../src/world/gen/structures';
import { ChunkWriter, type EntInit } from '../../src/world/gen/types';

const key3 = (x: number, y: number, z: number): string => `${x},${y},${z}`;
const cell = (g: { blocks: Uint8Array }, x: number, y: number, z: number): number =>
  g.blocks[((((z & 15) << 4) | (x & 15)) << 8) | y];

interface CavernSnapshot {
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
 * Chunk-scoped RecordingWriter that faithfully mirrors `ChunkWriter` clipping to [ox, ox+15] x [oz, oz+15]
 * while merging writes across all chunks overlapping a cavern and simulating ambient underground stone.
 */
class RecordingWriter extends ChunkWriter {
  constructor(
    ox: number,
    oz: number,
    private readonly ambientTopY: number,
    readonly written: Map<string, number>,
    readonly nonAir: Map<string, number>,
    private readonly bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number },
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
    const k = key3(x, y, z);
    const hit = this.written.get(k);
    if (hit !== undefined) return hit;
    return y >= 1 && y <= this.ambientTopY ? B.stone : 0;
  }

  override set(x: number, y: number, z: number, id: number): void {
    if (!this.inside(x, y, z)) return;
    if (x < this.bounds.minX) this.bounds.minX = x;
    if (x > this.bounds.maxX) this.bounds.maxX = x;
    if (y < this.bounds.minY) this.bounds.minY = y;
    if (y > this.bounds.maxY) this.bounds.maxY = y;
    if (z < this.bounds.minZ) this.bounds.minZ = z;
    if (z > this.bounds.maxZ) this.bounds.maxZ = z;
    const k = key3(x, y, z);
    this.written.set(k, id);
    if (id === 0) this.nonAir.delete(k);
    else this.nonAir.set(k, id);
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

function captureCavern(p: CavernPlacement, seed = 42): CavernSnapshot {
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
      const rw = new RecordingWriter(cx * CS, cz * CS, p.minSurfaceY, written, nonAir, bounds);
      buildCavern(rw, p, seed);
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
    getAt: (x, y, z) => {
      const hit = written.get(key3(x, y, z));
      if (hit !== undefined) return hit;
      return y >= 1 && y <= p.minSurfaceY ? B.stone : 0;
    },
  };
}

function countBlocks(map: Map<string, number>, ids: readonly number[]): number {
  let n = 0;
  for (const v of map.values()) {
    if (ids.includes(v)) n++;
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
    id: 'cavern-test',
    name: 'CavernTest',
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
      rnd: 8888,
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
  const p = sim.join('p1', 'Delver', null, false);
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

test('catalog & loot integrity: all 3 CAVERN_KINDS have valid specs, unique salts, dim === 0, and valid LOOT/ITEMS', () => {
  assert.deepEqual([...CAVERN_KINDS], ['quartz', 'magma', 'fungal']);
  assert.equal(CAVERN_SINCE_GEN, 3);
  assert.equal(CAVERN_SPAWN_CLEAR, 80);

  const expectedLoot: Record<CavernKind, string> = {
    quartz: 'cavern_quartz',
    magma: 'cavern_magma',
    fungal: 'cavern_fungal',
  };

  const salts = new Set<number>();
  for (const kind of CAVERN_KINDS) {
    const spec = CAVERN_SPECS[kind];
    assert.ok(spec, `CAVERN_SPECS.${kind} exists`);
    assert.equal(spec.kind, kind);
    assert.equal(spec.dim, 0, `${kind} targets Overworld (dim === 0)`);
    assert.ok(spec.cell > 0, `${kind} cell > 0`);
    assert.ok(spec.chance > 0 && spec.chance <= 1, `${kind} chance in (0, 1]`);
    assert.ok(spec.radius >= 8, `${kind} radius >= 8 (got ${spec.radius})`);
    assert.ok(spec.height >= 8, `${kind} height >= 8 (got ${spec.height})`);
    assert.ok(spec.reach >= spec.radius, `${kind} reach (${spec.reach}) >= radius (${spec.radius})`);
    assert.equal(salts.has(spec.salt), false, `${kind} salt (${spec.salt}) is unique`);
    salts.add(spec.salt);

    assert.equal(spec.lootTable, expectedLoot[kind], `${kind} lootTable matches ${expectedLoot[kind]}`);
    const table = LOOT[spec.lootTable];
    assert.ok(table, `LOOT.${spec.lootTable} exists`);
    assert.ok(table.rolls[0] >= 1 && table.rolls[1] >= table.rolls[0], `${spec.lootTable} rolls range valid`);
    assert.ok(table.coins[0] >= 0 && table.coins[1] >= table.coins[0], `${spec.lootTable} coins range valid`);
    assert.ok(table.mod >= 0 && table.mod <= 1, `${spec.lootTable} mod chance valid`);
    assert.ok(table.entries.length > 0, `${spec.lootTable} has loot entries`);

    for (const [itemKey, min, max] of table.always ?? []) {
      assert.ok(ITEMS.has(itemKey), `${spec.lootTable}.always item '${itemKey}' exists in ITEMS`);
      assert.ok(min >= 1 && max >= min, `${spec.lootTable}.always '${itemKey}' count range valid`);
    }
    for (const [itemKey, weight, min, max] of table.entries) {
      assert.ok(ITEMS.has(itemKey), `${spec.lootTable}.entries item '${itemKey}' exists in ITEMS`);
      assert.ok(weight > 0, `${spec.lootTable}.entries '${itemKey}' weight > 0`);
      assert.ok(min >= 1 && max >= min, `${spec.lootTable}.entries '${itemKey}' count range valid`);
    }
  }
});

// ----------------------------------------------------------------------------
// 2. Handcrafted Architecture Verification
// ----------------------------------------------------------------------------

test('handcrafted architecture: quartz, magma, and fungal caverns build signature palettes, loot chests, nests, and safe standing spots', () => {
  const seed = 42;
  const cl = new Climate(seed);
  const sp = cl.spawn;
  const blocked = (x: number, z: number, r: number, d: number) =>
    isLandmarkBlocked(x, z, r, d, seed, cl, GEN) || isLandmarkNear(x, z, r, d, seed, cl, GEN);

  for (const kind of CAVERN_KINDS) {
    const spec = CAVERN_SPECS[kind];
    const p = locateCavern(kind, sp[0], sp[1], seed, cl, GEN, blocked, 18);
    assert.ok(p, `located ${kind} cavern on seed ${seed}`);

    const snap = captureCavern(p, seed);

    // Bounded horizontal reach and underground vertical range
    const maxHoriz = Math.max(
      Math.abs(snap.minX - p.x),
      Math.abs(snap.maxX - p.x),
      Math.abs(snap.minZ - p.z),
      Math.abs(snap.maxZ - p.z),
    );
    assert.ok(
      maxHoriz <= p.reach,
      `${kind}: horizontal footprint (${maxHoriz}) fits within ±${p.reach}`,
    );
    assert.ok(
      snap.minY >= 1 && snap.maxY <= p.minSurfaceY - 6,
      `${kind}: vertical footprint [${snap.minY}, ${snap.maxY}] stays strictly underground (minSurfaceY=${p.minSurfaceY})`,
    );

    // Substantial volume, air cavity, rich palette & interior emissive lighting
    let airCarved = 0;
    let litCount = 0;
    const palette = new Set<number>();
    for (const id of snap.written.values()) {
      if (id === 0) airCarved++;
      else {
        palette.add(id);
        if (T_EMITS[id]) litCount++;
      }
    }
    assert.ok(airCarved >= 200, `${kind}: carves a spacious underground chamber (got ${airCarved} air cells)`);
    assert.ok(palette.size >= 4, `${kind}: uses >= 4 distinct non-air block types (got ${palette.size})`);
    assert.ok(litCount >= 6, `${kind}: has rich atmospheric emissive lighting (got ${litCount} lit blocks)`);

    // Safe standing spot: solid non-lava floor at standY - 1, clear air at standY, standY + 1, standY + 2
    const floorBlock = snap.getAt(p.standX, p.standY - 1, p.standZ);
    assert.equal(T_SOLID[floorBlock], 1, `${kind}: standing spot has solid floor at (${p.standX},${p.standY - 1},${p.standZ}), got block ${floorBlock}`);
    assert.notEqual(floorBlock, B.lava, `${kind}: standing spot floor must never be lava`);
    for (let dy = 0; dy <= 2; dy++) {
      const above = snap.getAt(p.standX, p.standY + dy, p.standZ);
      assert.equal(
        above,
        0,
        `${kind}: standing headroom at (${p.standX},${p.standY + dy},${p.standZ}) must be air (got block ${above})`,
      );
    }

    // Chest & Nest entities match blocks and metadata cleanly
    const chestEnts = snap.ents.filter((e) => e.kind === 'chest');
    const nestEnts = snap.ents.filter((e) => e.kind === 'nest');
    assert.ok(p.chests.length >= 1, `${kind}: placement metadata declares >= 1 chest`);
    assert.ok(chestEnts.length >= 1, `${kind}: buildCavern stamps >= 1 chest entity`);
    assert.equal(chestEnts.length, p.chests.length, `${kind}: chest entities match p.chests metadata`);

    for (const [cx, cy, cz, table] of p.chests) {
      assert.equal(table, spec.lootTable, `${kind}: chest metadata uses ${spec.lootTable}`);
      assert.equal(snap.getAt(cx, cy, cz), B.chest, `${kind}: B.chest stamped at (${cx},${cy},${cz})`);
      assert.ok(
        chestEnts.some((e) => e.x === cx && e.y === cy && e.z === cz && e.data === spec.lootTable),
        `${kind}: chest entity stamped at (${cx},${cy},${cz}) with ${spec.lootTable}`,
      );
    }

    const entPos = new Set<string>();
    for (const e of snap.ents) {
      const k = key3(e.x, e.y, e.z);
      assert.equal(entPos.has(k), false, `${kind}: no duplicate entities at ${k}`);
      entPos.add(k);
      if (e.kind === 'chest') {
        assert.equal(snap.getAt(e.x, e.y, e.z), B.chest, `${kind}: chest entity sits on B.chest at ${k}`);
        assert.equal(e.data, spec.lootTable, `${kind}: chest entity uses ${spec.lootTable}`);
      } else if (e.kind === 'nest') {
        assert.equal(snap.getAt(e.x, e.y, e.z), B.brood_nest, `${kind}: nest entity sits on B.brood_nest at ${k}`);
        const mob = MOBS.get(e.data);
        assert.ok(mob && mob.hostile, `${kind}: nest mob '${e.data}' is a valid hostile mob`);
      }
    }

    // Kind-specific handcrafted features
    if (kind === 'quartz') {
      assert.ok(countBlocks(snap.nonAir, [B.prism_crystal]) >= 6, 'quartz: contains prism_crystal formations');
      assert.ok(countBlocks(snap.nonAir, [B.lumenite_ore]) >= 2, 'quartz: contains lumenite_ore veins');
      assert.ok(countBlocks(snap.nonAir, [B.water]) >= 6, 'quartz: contains crystal pool water floor');
      assert.ok(
        countBlocks(snap.nonAir, [B.stone, B.deepstone]) >= 10,
        'quartz: contains stone/deepstone stalactites & stalagmites',
      );
    } else if (kind === 'magma') {
      assert.ok(
        countBlocks(snap.nonAir, [B.deepstone, B.scoria, B.nightglass]) >= 20,
        'magma: contains volcanic deepstone/scoria/nightglass masonry',
      );
      assert.ok(countBlocks(snap.nonAir, [B.lava]) >= 6, 'magma: contains lava rim basins');
      assert.ok(
        countBlocks(snap.nonAir, [B.cindrite_ore, B.gold_ore, B.eclipsium_ore, B.crystal_amber]) >= 4,
        'magma: contains glowing volcanic ore seams',
      );
      assert.ok(p.nests.length >= 1, 'magma: declares >= 1 guardian brood_nest');
      assert.ok(nestEnts.length >= 1, 'magma: stamps >= 1 guardian brood_nest entity');
      assert.equal(nestEnts.length, p.nests.length, 'magma: nest entities match p.nests metadata');
      for (const [nx, ny, nz, mobKey] of p.nests) {
        assert.ok(MOBS.has(mobKey), `magma: nest mob '${mobKey}' exists in MOBS`);
        assert.equal(snap.getAt(nx, ny, nz), B.brood_nest, `magma: B.brood_nest placed at (${nx},${ny},${nz})`);
      }
    } else if (kind === 'fungal') {
      assert.ok(countBlocks(snap.nonAir, [B.gloom_stem]) >= 6, 'fungal: contains giant gloom_stem trunks');
      assert.ok(
        countBlocks(snap.nonAir, [B.gloomcap_teal, B.gloomcap_violet]) >= 10,
        'fungal: contains gloomcap_teal / gloomcap_violet canopies',
      );
      assert.ok(countBlocks(snap.nonAir, [B.sporelamp]) >= 2, 'fungal: contains sporelamp lighting');
      assert.ok(countBlocks(snap.nonAir, [B.moss_stone, B.mycel]) >= 10, 'fungal: contains moss_stone / mycel floor');
      assert.ok(countBlocks(snap.nonAir, [B.glowshroom]) >= 3, 'fungal: contains glowshroom flora');
    }
  }
});

// ----------------------------------------------------------------------------
// 3. Determinism, Gen-Version Gating & Dimension Filtering
// ----------------------------------------------------------------------------

test('determinism & gen-version gating: gen < 3 spawns zero caverns, non-Overworld dims return [], and repeated builds are identical', () => {
  const seed = 42;
  const cl = new Climate(seed);
  const sp = cl.spawn;
  const blocked = (x: number, z: number, r: number, d: number) =>
    isLandmarkBlocked(x, z, r, d, seed, cl, GEN);

  const quartz = locateCavern('quartz', sp[0], sp[1], seed, cl, GEN, blocked, 18);
  assert.ok(quartz, 'located quartz cavern on seed 42');
  const qSpec = CAVERN_SPECS.quartz;
  const qRx = Math.floor((quartz.x >> 4) / qSpec.cell);
  const qRz = Math.floor((quartz.z >> 4) / qSpec.cell);
  const qCx = quartz.x >> 4;
  const qCz = quartz.z >> 4;

  // gen < CAVERN_SINCE_GEN (gen 1 and gen 2) returns null / []
  for (const oldGen of [1, 2] as const) {
    for (const kind of CAVERN_KINDS) {
      assert.equal(cavernAt(kind, qRx, qRz, seed, cl, oldGen), null, `${kind} cavernAt null in gen ${oldGen}`);
      assert.equal(
        locateCavern(kind, sp[0], sp[1], seed, cl, oldGen, undefined, 6),
        null,
        `${kind} locateCavern null in gen ${oldGen}`,
      );
    }
    assert.deepEqual(
      cavernsNearChunk(0, qCx, qCz, seed, cl, oldGen),
      [],
      `cavernsNearChunk empty in gen ${oldGen}`,
    );
  }

  // Non-Overworld dimensions (dim = 1, dim = 2) return [] and stamp nothing
  for (const nonOverworld of [1, 2] as const) {
    assert.deepEqual(
      cavernsNearChunk(nonOverworld, qCx, qCz, seed, null, GEN),
      [],
      `cavernsNearChunk empty in dim ${nonOverworld}`,
    );
    const buf = new Uint8Array(CS * CS * CH);
    const w = new ChunkWriter(buf, qCx * CS, qCz * CS);
    assert.deepEqual(
      placeCavernsInChunk(w, nonOverworld, qCx, qCz, seed, null, GEN),
      [],
      `placeCavernsInChunk empty in dim ${nonOverworld}`,
    );
    assert.equal(w.ents.length, 0);
  }

  // isBlocked returning true suppresses placement
  assert.equal(
    locateCavern('quartz', sp[0], sp[1], seed, cl, GEN, () => true, 4),
    null,
    'isBlocked returning true prevents cavern placement',
  );

  // Determinism across repeated locateCavern & buildCavern calls
  const quartzAgain = locateCavern('quartz', sp[0], sp[1], seed, cl, GEN, blocked, 18);
  assert.deepEqual(quartzAgain, quartz, 'locateCavern is deterministic on the same seed');

  const snapA = captureCavern(quartz, seed);
  const snapB = captureCavern(quartz, seed);
  assert.deepEqual(snapA.written, snapB.written, 'buildCavern produces identical blocks on repeated calls');
  assert.deepEqual(snapA.ents, snapB.ents, 'buildCavern produces identical entities on repeated calls');

  // Determinism across forward vs reversed genChunk generation order
  const coords = new Map<string, [number, number]>();
  coords.set(`${qCx},${qCz}`, [qCx, qCz]);
  for (const [cxw, , czw] of quartz.chests) {
    const cx = cxw >> 4;
    const cz = czw >> 4;
    coords.set(`${cx},${cz}`, [cx, cz]);
  }
  const chunkList = [...coords.values()];
  const fwd = chunkList.map(([cx, cz]) => genChunk(seed, 0, cx, cz, GEN));
  const rev = [...chunkList].reverse().map(([cx, cz]) => genChunk(seed, 0, cx, cz, GEN)).reverse();
  for (let i = 0; i < chunkList.length; i++) {
    assert.equal(fwd[i].hash, rev[i].hash, `chunk (${chunkList[i]}) hash is order-independent`);
    assert.deepEqual(fwd[i].ents, rev[i].ents, `chunk (${chunkList[i]}) entities are order-independent`);
  }
});

// ----------------------------------------------------------------------------
// 4. Surface Safety, Clearance & Live Overworld Chunk Stamping
// ----------------------------------------------------------------------------

test('surface safety & live genChunk stamping: underground caverns preserve surface terrain across seeds 42 and 1337', () => {
  const signatureBlocks: Record<CavernKind, readonly number[]> = {
    quartz: [B.prism_crystal, B.lumenite_ore],
    magma: [B.lava, B.scoria, B.cindrite_ore, B.brood_nest],
    fungal: [B.gloom_stem, B.gloomcap_teal, B.gloomcap_violet, B.sporelamp],
  };

  for (const seed of [42, 1337]) {
    const cl = new Climate(seed);
    const sp = cl.spawn;
    const blocked = (x: number, z: number, r: number, d: number) =>
      isLandmarkBlocked(x, z, r, d, seed, cl, GEN) || isLandmarkNear(x, z, r, d, seed, cl, GEN);

    for (const kind of CAVERN_KINDS) {
      const p = locateCavern(kind, sp[0], sp[1], seed, cl, GEN, blocked, 18);
      assert.ok(p, `seed ${seed}: located ${kind} cavern`);
      assert.equal(p.kind, kind);

      // Spawn clearance
      const spawnDist = Math.hypot(p.x - sp[0], p.z - sp[1]);
      assert.ok(
        spawnDist >= CAVERN_SPAWN_CLEAR,
        `seed ${seed} ${kind}: clears spawn by >= ${CAVERN_SPAWN_CLEAR} (got ${spawnDist.toFixed(1)})`,
      );

      // Underground depth & surface ceiling clearance
      assert.ok(p.y >= 6, `seed ${seed} ${kind}: floor y (${p.y}) >= 6`);
      assert.ok(
        p.y + p.height <= p.minSurfaceY - 10,
        `seed ${seed} ${kind}: roof (${p.y + p.height}) <= minSurfaceY - 10 (${p.minSurfaceY - 10})`,
      );
      const expectedSurface = cl.heightAt(p.x, p.z);
      assert.ok(
        Math.abs(p.surfaceY - expectedSurface) <= 1,
        `seed ${seed} ${kind}: surfaceY (${p.surfaceY}) matches Climate.heightAt (${expectedSurface})`,
      );

      // Generate live chunks spanning the cavern center and chests
      const chunkCache = new Map<string, ReturnType<typeof genChunk>>();
      const getGen3 = (cx: number, cz: number) => {
        const k = `${cx},${cz}`;
        let g = chunkCache.get(k);
        if (!g) {
          g = genChunk(seed, 0, cx, cz, GEN);
          chunkCache.set(k, g);
        }
        return g;
      };

      const centerCx = p.x >> 4;
      const centerCz = p.z >> 4;
      const centerChunk = getGen3(centerCx, centerCz);

      // Verify cavern signature blocks exist underground across chunks intersecting the cavern
      let undergroundSignatureCount = 0;
      const sigIds = signatureBlocks[kind];
      const minCx = (p.x - p.radius) >> 4;
      const maxCx = (p.x + p.radius) >> 4;
      const minCz = (p.z - p.radius) >> 4;
      const maxCz = (p.z + p.radius) >> 4;
      for (let cz = minCz; cz <= maxCz; cz++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const g = getGen3(cx, cz);
          for (let lz = 0; lz < CS; lz++) {
            for (let lx = 0; lx < CS; lx++) {
              const base = ((lz << 4) | lx) << 8;
              const topY = Math.min(p.minSurfaceY - 6, CH - 1);
              for (let y = Math.max(1, p.y - 4); y <= topY; y++) {
                if (sigIds.includes(g.blocks[base + y])) undergroundSignatureCount++;
              }
            }
          }
        }
      }
      assert.ok(
        undergroundSignatureCount >= 4,
        `seed ${seed} ${kind}: stamped signature underground blocks in live genChunk (got ${undergroundSignatureCount})`,
      );

      // Verify every chest metadata entry was stamped in live genChunk, and absent in gen 1 & gen 2
      for (const [chx, chy, chz, table] of p.chests) {
        const cx = chx >> 4;
        const cz = chz >> 4;
        const g3 = getGen3(cx, cz);
        assert.equal(cell(g3, chx, chy, chz), B.chest, `seed ${seed} ${kind}: B.chest stamped in live chunk`);
        assert.ok(
          g3.ents.some((e) => e.kind === 'chest' && e.x === chx && e.y === chy && e.z === chz && e.data === table),
          `seed ${seed} ${kind}: chest entity (${table}) stamped in live chunk`,
        );

        for (const oldGen of [1, 2] as const) {
          const oldChunk = genChunk(seed, 0, cx, cz, oldGen);
          assert.equal(
            oldChunk.ents.some((e) => e.kind === 'chest' && e.data === table),
            false,
            `seed ${seed} ${kind}: gen ${oldGen} stamps zero cavern chests (${table})`,
          );
        }
      }

      // Verify surface above cavern center is completely undisturbed
      const hasSurfaceOverlap =
        landmarksNearChunk(0, centerCx, centerCz, seed, cl, GEN).length > 0 ||
        dungeonsNearChunk(0, centerCx, centerCz, seed, cl, GEN).length > 0;
      if (!hasSurfaceOverlap) {
        const gen2Center = genChunk(seed, 0, centerCx, centerCz, 2);
        const checkFromY = Math.max(1, p.minSurfaceY - 5);
        for (let y = checkFromY; y < CH; y++) {
          assert.equal(
            cell(centerChunk, p.x, y, p.z),
            cell(gen2Center, p.x, y, p.z),
            `seed ${seed} ${kind}: surface column (${p.x},${y},${p.z}) above minSurfaceY-5 is identical to gen 2`,
          );
        }
      }

      // No cavern blocks anywhere in centerChunk above minSurfaceY - 6
      const cavernOnlyIds = [B.prism_crystal, B.gloom_stem, B.gloomcap_teal, B.gloomcap_violet, B.sporelamp, B.lava];
      if (!hasSurfaceOverlap) {
        for (let lz = 0; lz < CS; lz++) {
          for (let lx = 0; lx < CS; lx++) {
            const base = ((lz << 4) | lx) << 8;
            for (let y = Math.max(1, p.minSurfaceY - 5); y < CH; y++) {
              assert.equal(
                cavernOnlyIds.includes(centerChunk.blocks[base + y]),
                false,
                `seed ${seed} ${kind}: no cavern block above minSurfaceY-5 at local (${lx},${y},${lz})`,
              );
            }
          }
        }
      }

      // Standalone placeCavernsInChunk stamps cavern into a fresh ChunkWriter
      const [firstChX, firstChY, firstChZ] = p.chests[0];
      const fCx = firstChX >> 4;
      const fCz = firstChZ >> 4;
      const raw = new Uint8Array(CS * CS * CH);
      const w = new ChunkWriter(raw, fCx * CS, fCz * CS);
      const hits = placeCavernsInChunk(w, 0, fCx, fCz, seed, cl, GEN, blocked);
      assert.ok(
        hits.some((h) => h.kind === kind && h.x === p.x && h.z === p.z),
        `seed ${seed} ${kind}: placeCavernsInChunk reports cavern at chest chunk (${fCx},${fCz})`,
      );
      assert.equal(w.get(firstChX, firstChY, firstChZ), B.chest);
    }
  }
});

// ----------------------------------------------------------------------------
// 5. /cavern Cheat Command Integration
// ----------------------------------------------------------------------------

test('/cavern cheat command validates arguments and teleports player to valid underground cavern coordinates', () => {
  const seed = 42;
  const { sim, p, cl } = setupSim(seed, GEN);
  const [sx, sz] = cl.spawn;

  // Invalid / missing arguments return usage listing all 3 cavern kinds without teleporting
  for (const badCmd of ['cavern', 'cavern unknown_kind']) {
    p.body.teleport(sx + 0.5, 80, sz + 0.5);
    const beforeX = p.body.x;
    const beforeY = p.body.y;
    const beforeZ = p.body.z;
    const reply = cheat(sim, p, badCmd);
    assert.ok(reply.includes('quartz'), `"${badCmd}" usage includes 'quartz' (got "${reply}")`);
    assert.ok(reply.includes('magma'), `"${badCmd}" usage includes 'magma' (got "${reply}")`);
    assert.ok(reply.includes('fungal'), `"${badCmd}" usage includes 'fungal' (got "${reply}")`);
    assert.equal(p.body.x, beforeX, `"${badCmd}" does not teleport player`);
    assert.equal(p.body.y, beforeY, `"${badCmd}" does not teleport player`);
    assert.equal(p.body.z, beforeZ, `"${badCmd}" does not teleport player`);
  }

  // Valid /cavern <kind> locates and teleports player to genuine underground cavern coordinates
  for (const kind of CAVERN_KINDS) {
    p.body.teleport(sx + 0.5, 80, sz + 0.5);
    const reply = cheat(sim, p, `cavern ${kind}`);
    assert.ok(reply.length > 0, `cavern ${kind} returns a reply`);
    assert.equal(
      reply.includes('quartz') && reply.includes('magma') && reply.includes('fungal'),
      false,
      `cavern ${kind} succeeds instead of returning usage string (got "${reply}")`,
    );

    const spec = CAVERN_SPECS[kind];
    const tx = p.body.x;
    const ty = p.body.y;
    const tz = p.body.z;
    assert.ok(Number.isFinite(tx) && Number.isFinite(ty) && Number.isFinite(tz), `cavern ${kind}: finite coords`);
    assert.ok(Math.hypot(tx - (sx + 0.5), tz - (sz + 0.5)) >= 1, `cavern ${kind}: player teleported away from spawn`);

    // Match the teleported position against locateCavern and cavernAt in surrounding region cells
    const blocked = (x: number, z: number, r: number, d: number) =>
      isLandmarkBlocked(x, z, r, d, seed, cl, GEN);
    const expected = locateCavern(kind, sx + 0.5, sz + 0.5, seed, cl, GEN, blocked);
    assert.ok(expected, `cavern ${kind}: locateCavern finds expected cavern`);
    assert.ok(
      Math.abs(tx - (expected.standX + 0.5)) <= 0.5 &&
        Math.abs(ty - expected.standY) <= 0.5 &&
        Math.abs(tz - (expected.standZ + 0.5)) <= 0.5,
      `cavern ${kind}: teleported pos (${tx.toFixed(1)}, ${ty.toFixed(1)}, ${tz.toFixed(1)}) matches locateCavern standing spot (${expected.standX + 0.5}, ${expected.standY}, ${expected.standZ + 0.5})`,
    );

    const rx0 = Math.floor((tx >> 4) / spec.cell);
    const rz0 = Math.floor((tz >> 4) / spec.cell);
    let matched: CavernPlacement | null = null;
    for (let dz = -1; dz <= 1 && !matched; dz++) {
      for (let dx = -1; dx <= 1 && !matched; dx++) {
        const cand = cavernAt(kind, rx0 + dx, rz0 + dz, seed, cl, GEN, blocked);
        if (
          cand &&
          Math.abs(tx - (cand.standX + 0.5)) <= 1.5 &&
          Math.abs(ty - cand.standY) <= 1.5 &&
          Math.abs(tz - (cand.standZ + 0.5)) <= 1.5
        ) {
          matched = cand;
        }
      }
    }
    assert.ok(
      matched,
      `cavern ${kind}: teleported pos (${tx.toFixed(1)}, ${ty.toFixed(1)}, ${tz.toFixed(1)}) matches a valid cavernAt('${kind}') standing spot`,
    );
    assert.ok(matched.y >= 6 && matched.y + matched.height <= matched.minSurfaceY - 10, `cavern ${kind}: underground bounds valid`);
    assert.ok(ty < matched.minSurfaceY - 6 && ty >= 6, `cavern ${kind}: player Y (${ty}) is strictly underground`);
  }
});
