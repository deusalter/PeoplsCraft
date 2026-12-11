// Dimensional Monolith Sanctuaries (`brimstone_sanctuary` in Hollows dim 1, `astral_monolith_arena` in Skyrift dim 2):
// catalog & loot integrity, determinism & seed diversity, strict dim 1/2 scoping & gen-version gating,
// live makeDimGen architectural verification for both Hollow Brimstone Sanctuary and Rift Astral Monolith Arena,
// and /monolith cheat command integration.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CH, CS, GEN } from '../../src/core/constants';
import { B, T_SOLID } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { cheat } from '../../src/sim/cheats';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { sendTp } from '../../src/sim/travel';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { Climate } from '../../src/world/gen/climate';
import { makeDimGen } from '../../src/world/gen/dims';
import {
  MONOLITH_CELL_CHUNKS,
  MONOLITH_KINDS,
  MONOLITH_SINCE_GEN,
  MONOLITH_SPECS,
  type MonolithColumnPos,
  type MonolithKind,
  type MonolithObeliskAnchor,
  type MonolithPlacement,
  type MonolithSpec,
  monolithAtRegion,
  monolithKindForDim,
  monolithsInRegion,
  nearestMonolith,
  placeMonolithsInChunk,
} from '../../src/world/gen/monoliths';
import { ChunkWriter, type EntInit } from '../../src/world/gen/types';

const key3 = (x: number, y: number, z: number): string => `${x},${y},${z}`;

function countNonZero(buf: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] !== 0) n++;
  }
  return n;
}

interface DimMonolithSnapshot {
  chunks: Map<string, Uint8Array>;
  ents: EntInit[];
  getBlock: (x: number, y: number, z: number) => number;
  cx0: number;
  cx1: number;
  cz0: number;
  cz1: number;
}

function captureDimMonolith(seed: number, dim: 1 | 2, p: MonolithPlacement, gen = GEN): DimMonolithSnapshot {
  const dimGen = makeDimGen(seed, dim, gen);
  const pad = Math.max(p.reach, p.radius) + 4;
  const cx0 = (p.x - pad) >> 4;
  const cx1 = (p.x + pad) >> 4;
  const cz0 = (p.z - pad) >> 4;
  const cz1 = (p.z + pad) >> 4;
  const chunks = new Map<string, Uint8Array>();
  const ents: EntInit[] = [];
  for (let cz = cz0; cz <= cz1; cz++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const out = dimGen.generate(cx, cz);
      chunks.set(`${cx},${cz}`, out.blocks);
      ents.push(...out.ents);
    }
  }
  const getBlock = (x: number, y: number, z: number): number => {
    if (y < 0 || y >= CH) return 0;
    const buf = chunks.get(`${x >> 4},${z >> 4}`);
    if (!buf) return -1;
    return buf[((((z & 15) << 4) | (x & 15)) << 8) | y];
  };
  return { chunks, ents, getBlock, cx0, cx1, cz0, cz1 };
}

function countColumnHeight(
  getBlock: (x: number, y: number, z: number) => number,
  col: MonolithColumnPos,
  baseY: number,
  maxScan = 24,
): number {
  const cx = Math.floor(col.x);
  const cz = Math.floor(col.z);
  let best = 0;
  // Scan small 3x3 neighborhood around col center in case rounded/tapered column shifts by <= 1 block
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      let solid = 0;
      for (let dy = 1; dy <= maxScan; dy++) {
        const id = getBlock(cx + dx, baseY + dy, cz + dz);
        if (id > 0 && T_SOLID[id] === 1) solid++;
      }
      if (solid > best) best = solid;
    }
  }
  return best;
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
    id: 'monolith-test',
    name: 'MonolithTest',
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
  const p = sim.join('p1', 'Riftwalker', null, false);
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
// 1. Catalog, Spec & Loot Table Integrity
// ----------------------------------------------------------------------------

test('catalog & loot integrity: MONOLITH_KINDS, MONOLITH_SPECS, LOOT.hollow_obelisk and LOOT.rift_monolith are valid and reference real ITEMS', () => {
  assert.deepEqual([...MONOLITH_KINDS], ['brimstone_sanctuary', 'astral_monolith_arena']);
  assert.equal(MONOLITH_SINCE_GEN, 3);
  assert.equal(MONOLITH_CELL_CHUNKS, 14);

  const expectedByKind: Record<
    MonolithKind,
    { dim: 1 | 2; lootTable: string; minY: number; maxY: number; columnCount: number }
  > = {
    brimstone_sanctuary: { dim: 1, lootTable: 'hollow_obelisk', minY: 104, maxY: 122, columnCount: 6 },
    astral_monolith_arena: { dim: 2, lootTable: 'rift_monolith', minY: 194, maxY: 206, columnCount: 8 },
  };

  for (const kind of MONOLITH_KINDS) {
    const spec: MonolithSpec = MONOLITH_SPECS[kind];
    const exp = expectedByKind[kind];
    assert.ok(spec, `MONOLITH_SPECS.${kind} exists`);
    assert.equal(spec.dim, exp.dim, `${kind} dim === ${exp.dim}`);
    assert.equal(spec.cell, MONOLITH_CELL_CHUNKS, `${kind} cell === ${MONOLITH_CELL_CHUNKS}`);
    assert.ok(spec.chance > 0 && spec.chance <= 1, `${kind} chance in (0, 1]`);
    assert.ok(spec.radius > 0 && spec.reach >= spec.radius, `${kind} radius > 0 and reach >= radius`);
    assert.ok(spec.minY >= exp.minY && spec.maxY <= exp.maxY && spec.minY <= spec.maxY, `${kind} Y range within [${exp.minY}, ${exp.maxY}]`);
    assert.equal(spec.columnCount, exp.columnCount, `${kind} columnCount === ${exp.columnCount}`);
    assert.ok(spec.columnRadius > 0 && spec.columnRadius <= spec.reach, `${kind} columnRadius valid`);
    assert.ok(Number.isFinite(spec.salt), `${kind} salt is finite`);
    assert.equal(spec.lootTable, exp.lootTable, `${kind} lootTable === '${exp.lootTable}'`);

    const table = LOOT[exp.lootTable];
    assert.ok(table, `LOOT.${exp.lootTable} exists`);
    assert.ok(table.rolls[0] >= 1 && table.rolls[1] >= table.rolls[0], `${exp.lootTable} positive rolls`);
    assert.ok(table.coins[0] >= 0 && table.coins[1] > 0 && table.coins[1] >= table.coins[0], `${exp.lootTable} positive coins`);
    assert.ok(table.mod >= 0 && table.mod <= 1, `${exp.lootTable} mod chance in [0, 1]`);
    assert.ok(table.entries.length > 0, `${exp.lootTable} has entries`);

    for (const [itemKey, min, max] of table.always ?? []) {
      assert.ok(ITEMS.has(itemKey), `${exp.lootTable}.always item '${itemKey}' exists in ITEMS`);
      assert.ok(min >= 1 && max >= min, `${exp.lootTable}.always '${itemKey}' valid count range`);
    }
    for (const [itemKey, weight, min, max] of table.entries) {
      assert.ok(ITEMS.has(itemKey), `${exp.lootTable}.entries item '${itemKey}' exists in ITEMS`);
      assert.ok(weight > 0, `${exp.lootTable}.entries '${itemKey}' weight > 0`);
      assert.ok(min >= 1 && max >= min, `${exp.lootTable}.entries '${itemKey}' valid count range`);
    }
  }
});

// ----------------------------------------------------------------------------
// 2. Determinism, Seed Diversity, Strict Dim Scoping & Gen Gating
// ----------------------------------------------------------------------------

test('determinism, strict dim 1/2 scoping, and gen gating: identical seeds match, distinct seeds diverge, dim 0 / invalid dims / gen < 3 yield zero monoliths', () => {
  // monolithKindForDim mapping
  assert.equal(monolithKindForDim(1), 'brimstone_sanctuary');
  assert.equal(monolithKindForDim(2), 'astral_monolith_arena');
  assert.equal(monolithKindForDim(0), null);
  assert.equal(monolithKindForDim(-1), null);
  assert.equal(monolithKindForDim(3), null);

  const seedA = 42;
  const seedB = 13379;

  for (const dim of [1, 2] as const) {
    const expectedKind: MonolithKind = dim === 1 ? 'brimstone_sanctuary' : 'astral_monolith_arena';
    const expectedLoot = dim === 1 ? 'hollow_obelisk' : 'rift_monolith';
    const expectedVariant: MonolithObeliskAnchor['variant'] = dim === 1 ? 'hollow_brimstone' : 'rift_astral';

    const hitA1 = nearestMonolith(seedA, dim, 0, 0, 16, GEN);
    const hitA2 = nearestMonolith(seedA, dim, 0, 0, 16, GEN);
    assert.ok(hitA1, `dim ${dim}: nearestMonolith locates a monolith on seed ${seedA}`);
    assert.deepEqual(hitA2, hitA1, `dim ${dim}: nearestMonolith is deterministic`);

    const atRegion = monolithAtRegion(seedA, dim, hitA1.rx, hitA1.rz, GEN);
    assert.deepEqual(atRegion, hitA1, `dim ${dim}: monolithAtRegion matches nearestMonolith`);

    const cx = hitA1.x >> 4;
    const cz = hitA1.z >> 4;
    const regA1 = monolithsInRegion(seedA, dim, cx - 28, cz - 28, cx + 28, cz + 28, GEN);
    const regA2 = monolithsInRegion(seedA, dim, cx - 28, cz - 28, cx + 28, cz + 28, GEN);
    assert.deepEqual(regA2, regA1, `dim ${dim}: monolithsInRegion is deterministic`);
    assert.ok(regA1.length >= 1, `dim ${dim}: monolithsInRegion finds >= 1 monolith`);
    assert.ok(
      regA1.some((m) => m.x === hitA1.x && m.y === hitA1.y && m.z === hitA1.z && m.kind === hitA1.kind),
      `dim ${dim}: monolithsInRegion includes nearestMonolith`,
    );

    for (const m of regA1) {
      assert.equal(m.kind, expectedKind, `dim ${dim}: only yields ${expectedKind}`);
      assert.equal(m.dim, dim, `dim ${dim}: placement.dim === ${dim}`);
      assert.equal(m.lootTable, expectedLoot, `dim ${dim}: lootTable === '${expectedLoot}'`);
      assert.equal(m.obelisk.variant, expectedVariant, `dim ${dim}: obelisk.variant === '${expectedVariant}'`);
      assert.ok(
        Number.isFinite(m.obelisk.x) && Number.isFinite(m.obelisk.y) && Number.isFinite(m.obelisk.z),
        `dim ${dim}: obelisk anchor has finite coordinates`,
      );
    }

    // Distinct seed yields distinct layout
    const regB = monolithsInRegion(seedB, dim, -42, -42, 42, 42, GEN);
    const regAOrigin = monolithsInRegion(seedA, dim, -42, -42, 42, 42, GEN);
    assert.ok(regAOrigin.length >= 1 && regB.length >= 1, `dim ${dim}: both seeds generate monoliths`);
    const sigA = regAOrigin.map((m) => `${m.x},${m.y},${m.z}`).join('|');
    const sigB = regB.map((m) => `${m.x},${m.y},${m.z}`).join('|');
    assert.notEqual(sigA, sigB, `dim ${dim}: different seeds yield distinct monolith layouts`);

    // Gen gating: gen < MONOLITH_SINCE_GEN returns null / [] and stamps 0 blocks
    for (const oldGen of [1, 2] as const) {
      assert.equal(monolithAtRegion(seedA, dim, hitA1.rx, hitA1.rz, oldGen), null, `dim ${dim}: monolithAtRegion null in gen ${oldGen}`);
      assert.deepEqual(
        monolithsInRegion(seedA, dim, cx - 28, cz - 28, cx + 28, cz + 28, oldGen),
        [],
        `dim ${dim}: monolithsInRegion empty in gen ${oldGen}`,
      );
      assert.equal(nearestMonolith(seedA, dim, 0, 0, 16, oldGen), null, `dim ${dim}: nearestMonolith null in gen ${oldGen}`);

      const buf = new Uint8Array(CS * CS * CH);
      const w = new ChunkWriter(buf, cx * CS, cz * CS);
      placeMonolithsInChunk(w, dim, cx, cz, seedA, oldGen);
      assert.equal(countNonZero(buf), 0, `dim ${dim}: placeMonolithsInChunk stamps 0 blocks in gen ${oldGen}`);
      assert.equal(w.ents.length, 0, `dim ${dim}: placeMonolithsInChunk stamps 0 entities in gen ${oldGen}`);
    }
  }

  // Strict dim 0 & invalid dim exclusion
  for (const badDim of [0, -1, 3, 99]) {
    assert.equal(monolithAtRegion(seedA, badDim, 0, 0, GEN), null, `dim ${badDim}: monolithAtRegion returns null`);
    assert.deepEqual(monolithsInRegion(seedA, badDim, -40, -40, 40, 40, GEN), [], `dim ${badDim}: monolithsInRegion returns []`);
    assert.equal(nearestMonolith(seedA, badDim, 0, 0, 16, GEN), null, `dim ${badDim}: nearestMonolith returns null`);

    const buf = new Uint8Array(CS * CS * CH);
    const w = new ChunkWriter(buf, 0, 0);
    placeMonolithsInChunk(w, badDim, 0, 0, seedA, GEN);
    assert.equal(countNonZero(buf), 0, `dim ${badDim}: placeMonolithsInChunk stamps 0 blocks`);
    assert.equal(w.ents.length, 0, `dim ${badDim}: placeMonolithsInChunk stamps 0 entities`);
  }
});

// ----------------------------------------------------------------------------
// 3. Hollow Brimstone Sanctuary Architecture (Live makeDimGen(seed, 1, GEN))
// ----------------------------------------------------------------------------

test('Hollow Brimstone Sanctuary architecture: vaulted chamber, 6 basalt columns, recessed magma channels, raised dais, safe stand spot, and hollow_obelisk chests', () => {
  const seed = 42;
  const p = nearestMonolith(seed, 1, 0, 0, 16, GEN);
  assert.ok(p, 'located Hollow Brimstone Sanctuary on seed 42');
  assert.equal(p.kind, 'brimstone_sanctuary');
  assert.equal(p.dim, 1);
  assert.equal(p.lootTable, 'hollow_obelisk');
  assert.equal(p.obelisk.variant, 'hollow_brimstone');
  assert.ok(p.y >= 104 && p.y <= 122, `Hollow monolith y=${p.y} within [104, 122]`);
  assert.equal(p.columns.length, 6, `Hollow monolith declares 6 ringed basalt columns (got ${p.columns.length})`);

  const snap = captureDimMonolith(seed, 1, p, GEN);

  // Safe stand spot: solid non-lava floor at standY-1, open air (not lava, not solid) at standY and standY+1
  const floorId = snap.getBlock(p.standX, p.standY - 1, p.standZ);
  const stand0 = snap.getBlock(p.standX, p.standY, p.standZ);
  const stand1 = snap.getBlock(p.standX, p.standY + 1, p.standZ);
  assert.equal(T_SOLID[floorId], 1, `Hollow stand floor (${p.standX},${p.standY - 1},${p.standZ}) must be solid (got ${floorId})`);
  assert.notEqual(floorId, B.lava, 'Hollow stand floor must not be lava');
  assert.equal(stand0, 0, `Hollow standY (${p.standX},${p.standY},${p.standZ}) must be open air (got ${stand0})`);
  assert.equal(stand1, 0, `Hollow standY+1 (${p.standX},${p.standY + 1},${p.standZ}) must be open air (got ${stand1})`);

  // Central altar dais solid and raised above chamber floor p.y
  const daisCenterBase = snap.getBlock(p.x, p.y, p.z);
  const daisCenterRaised = snap.getBlock(p.x, p.y + 1, p.z);
  assert.equal(T_SOLID[daisCenterBase], 1, `Hollow central dais base at (${p.x},${p.y},${p.z}) is solid`);
  assert.equal(T_SOLID[daisCenterRaised], 1, `Hollow central dais is raised solid at (${p.x},${p.y + 1},${p.z})`);
  assert.notEqual(daisCenterBase, B.lava, 'Hollow central dais base must not be lava');
  assert.notEqual(daisCenterRaised, B.lava, 'Hollow central dais raised layer must not be lava');

  // Vaulted chamber open air above central dais & plaza (obelisk floats in open vaulted chamber)
  let openAboveCenter = 0;
  for (let dy = 3; dy <= 14; dy++) {
    if (snap.getBlock(p.x, p.y + dy, p.z) === 0) openAboveCenter++;
  }
  assert.ok(
    openAboveCenter >= 8,
    `Hollow vaulted chamber provides tall open air above central dais (found ${openAboveCenter} open air blocks in y+3..y+14)`,
  );

  // Also verify substantial open plaza volume above the floor around the dais
  let openPlazaCells = 0;
  for (let dz = -8; dz <= 8; dz++) {
    for (let dx = -8; dx <= 8; dx++) {
      const r = Math.hypot(dx, dz);
      if (r < 4 || r > 8) continue;
      if (snap.getBlock(p.x + dx, p.y + 3, p.z + dz) === 0 && snap.getBlock(p.x + dx, p.y + 6, p.z + dz) === 0) {
        openPlazaCells++;
      }
    }
  }
  assert.ok(openPlazaCells >= 40, `Hollow vaulted chamber has broad open air plaza (got ${openPlazaCells} open columns)`);

  // 6 ringed basalt columns actually stamped with solid blocks rising multiple blocks high
  for (let i = 0; i < p.columns.length; i++) {
    const col = p.columns[i];
    const h = countColumnHeight(snap.getBlock, col, p.y, 20);
    assert.ok(
      h >= 5,
      `Hollow basalt column #${i} at (${col.x},${col.z}) rises >= 5 solid blocks above floor y=${p.y} (got ${h})`,
    );
  }

  // Recessed magma/ember channels (B.lava) present around plaza without overlapping stand spot or central dais
  let lavaCount = 0;
  const scanR = Math.max(p.radius, 14);
  for (let dz = -scanR; dz <= scanR; dz++) {
    for (let dx = -scanR; dx <= scanR; dx++) {
      for (let dy = -2; dy <= 1; dy++) {
        const bx: number = p.x + dx;
        const by: number = p.y + dy;
        const bz: number = p.z + dz;
        if (snap.getBlock(bx, by, bz) === B.lava) {
          lavaCount++;
          assert.equal(
            bx === p.standX && bz === p.standZ,
            false,
            `Hollow magma channel at (${bx},${by},${bz}) must not overlap safe stand column`,
          );
          assert.equal(
            bx === p.x && bz === p.z,
            false,
            `Hollow magma channel at (${bx},${by},${bz}) must not overlap central dais center`,
          );
        }
      }
    }
  }
  assert.ok(lavaCount >= 8, `Hollow sanctuary stamps recessed magma channels with B.lava (found ${lavaCount} lava blocks)`);

  // hollow_obelisk treasure chests stamped with B.chest + chest entities using 'hollow_obelisk'
  const hollowChests = snap.ents.filter((e) => e.kind === 'chest' && e.data === 'hollow_obelisk');
  assert.ok(hollowChests.length >= 1, `Hollow sanctuary stamps >= 1 hollow_obelisk chest entity (got ${hollowChests.length})`);
  for (const ch of hollowChests) {
    assert.equal(
      snap.getBlock(ch.x, ch.y, ch.z),
      B.chest,
      `Hollow sanctuary stamps B.chest block at chest entity (${ch.x},${ch.y},${ch.z})`,
    );
  }

  // Gen 2 Hollows chunk does NOT stamp hollow_obelisk chests
  const firstChest = hollowChests[0];
  const oldGenOut = makeDimGen(seed, 1, 2).generate(firstChest.x >> 4, firstChest.z >> 4);
  assert.equal(
    oldGenOut.ents.some((e) => e.kind === 'chest' && e.data === 'hollow_obelisk'),
    false,
    'gen 2 Hollows generator stamps zero hollow_obelisk chests',
  );
});

// ----------------------------------------------------------------------------
// 4. Rift Astral Monolith Arena Architecture (Live makeDimGen(seed, 2, GEN))
// ----------------------------------------------------------------------------

test('Rift Astral Monolith Arena architecture: flat combat floor r=4..14, open sky, 8 tall obsidian pylons, central dais, safe stand spot, and rift_monolith chests', () => {
  const seed = 42;
  const p = nearestMonolith(seed, 2, 0, 0, 16, GEN);
  assert.ok(p, 'located Rift Astral Monolith Arena on seed 42');
  assert.equal(p.kind, 'astral_monolith_arena');
  assert.equal(p.dim, 2);
  assert.equal(p.lootTable, 'rift_monolith');
  assert.equal(p.obelisk.variant, 'rift_astral');
  assert.ok(p.y >= 194 && p.y <= 206, `Rift monolith y=${p.y} within [194, 206]`);
  assert.equal(p.columns.length, 8, `Rift monolith declares 8 peripheral obsidian pylons (got ${p.columns.length})`);

  const snap = captureDimMonolith(seed, 2, p, GEN);

  // Collect rift_monolith chest coordinates first so floor clearance check accounts for chest blocks at y+1
  const riftChests = snap.ents.filter((e) => e.kind === 'chest' && e.data === 'rift_monolith');
  assert.ok(riftChests.length >= 1, `Rift arena stamps >= 1 rift_monolith chest entity (got ${riftChests.length})`);
  const chestCoordSet = new Set<string>();
  for (const ch of riftChests) {
    chestCoordSet.add(key3(ch.x, ch.y, ch.z));
    assert.equal(
      snap.getBlock(ch.x, ch.y, ch.z),
      B.chest,
      `Rift arena stamps B.chest block at chest entity (${ch.x},${ch.y},${ch.z})`,
    );
  }

  // Wide flat combat-ready dark-slate floor (r = 4..14) at p.y with open Rift sky above (y+1..y+12)
  let checkedCombatCells = 0;
  for (let dz = -14; dz <= 14; dz++) {
    for (let dx = -14; dx <= 14; dx++) {
      const r = Math.hypot(dx, dz);
      if (r < 4 || r > 14) continue;
      checkedCombatCells++;
      const bx: number = p.x + dx;
      const bz: number = p.z + dz;
      const floorId = snap.getBlock(bx, p.y, bz);
      assert.equal(
        T_SOLID[floorId],
        1,
        `Rift combat ring floor at (${bx},${p.y},${bz}) [r=${r.toFixed(1)}] must be solid (got ${floorId})`,
      );
      for (let dy = 1; dy <= 12; dy++) {
        const aboveId = snap.getBlock(bx, p.y + dy, bz);
        if (dy === 1 && chestCoordSet.has(key3(bx, p.y + 1, bz))) {
          assert.equal(aboveId, B.chest);
          continue;
        }
        assert.equal(
          aboveId,
          0,
          `Rift combat ring sky at (${bx},${p.y + dy},${bz}) [r=${r.toFixed(1)}] must be open air (got ${aboveId})`,
        );
      }
    }
  }
  assert.ok(checkedCombatCells >= 400, `checked wide flat combat ring cells (checked ${checkedCombatCells})`);

  // 8 peripheral obsidian monolith pylons stamped around r ~= 16, rising tall (>= 9 blocks)
  for (let i = 0; i < p.columns.length; i++) {
    const col = p.columns[i];
    const dist = Math.hypot(col.x - p.x, col.z - p.z);
    assert.ok(
      dist >= 14 && dist <= 18.5,
      `Rift pylon #${i} at (${col.x},${col.z}) sits on outer ring around r=16 (got r=${dist.toFixed(1)})`,
    );
    const h = countColumnHeight(snap.getBlock, col, p.y, 24);
    assert.ok(
      h >= 9,
      `Rift obsidian pylon #${i} at (${col.x},${col.z}) rises >= 9 solid blocks above y=${p.y} (got ${h})`,
    );
  }

  // Central boss-summon dais raised cleanly at center
  assert.equal(T_SOLID[snap.getBlock(p.x, p.y, p.z)], 1, `Rift central dais base at (${p.x},${p.y},${p.z}) is solid`);
  assert.equal(T_SOLID[snap.getBlock(p.x, p.y + 1, p.z)], 1, `Rift central dais is raised solid at (${p.x},${p.y + 1},${p.z})`);

  // Safe standing spot on solid floor with open sky above
  const standFloor = snap.getBlock(p.standX, p.standY - 1, p.standZ);
  assert.equal(T_SOLID[standFloor], 1, `Rift stand floor (${p.standX},${p.standY - 1},${p.standZ}) is solid (got ${standFloor})`);
  for (let dy = 0; dy <= 12; dy++) {
    assert.equal(
      snap.getBlock(p.standX, p.standY + dy, p.standZ),
      0,
      `Rift stand column open sky at (${p.standX},${p.standY + dy},${p.standZ})`,
    );
  }

  // Gen 2 Rift chunk does NOT stamp rift_monolith chests
  const firstChest = riftChests[0];
  const oldGenOut = makeDimGen(seed, 2, 2).generate(firstChest.x >> 4, firstChest.z >> 4);
  assert.equal(
    oldGenOut.ents.some((e) => e.kind === 'chest' && e.data === 'rift_monolith'),
    false,
    'gen 2 Rift generator stamps zero rift_monolith chests',
  );
});

// ----------------------------------------------------------------------------
// 5. /monolith Cheat Command Integration
// ----------------------------------------------------------------------------

test('/monolith cheat command switches dimension, teleports to standX/Y/Z for hollow & rift, and rejects invalid arguments cleanly', () => {
  const seed = 42;
  const { sim, p, cl } = setupSim(seed, GEN);
  const [sx, sz] = cl.spawn;

  // Invalid argument does NOT switch dim or teleport player
  p.dim = 0;
  p.body.teleport(sx + 0.5, 80, sz + 0.5);
  const beforeX = p.body.x;
  const beforeY = p.body.y;
  const beforeZ = p.body.z;
  const badReply = cheat(sim, p, 'monolith invalid');
  assert.ok(badReply.length > 0, 'invalid monolith arg returns non-empty usage string');
  assert.ok(
    /hollow|rift|brimstone|astral|monolith/i.test(badReply),
    `invalid monolith arg mentions valid options (got "${badReply}")`,
  );
  assert.equal(p.dim, 0, 'invalid monolith arg does not switch dimension');
  assert.equal(p.body.x, beforeX, 'invalid monolith arg does not move player X');
  assert.equal(p.body.y, beforeY, 'invalid monolith arg does not move player Y');
  assert.equal(p.body.z, beforeZ, 'invalid monolith arg does not move player Z');

  // /monolith hollow -> dim 1 at nearest Hollow Brimstone Sanctuary stand spot
  {
    const startX = p.body.x;
    const startZ = p.body.z;
    const expected = nearestMonolith(seed, 1, startX, startZ, 16, GEN);
    assert.ok(expected, 'nearestMonolith finds Hollow monolith target');

    const reply = cheat(sim, p, 'monolith hollow');
    assert.ok(reply.length > 0, '"monolith hollow" returns non-empty reply');
    assert.equal(p.dim, 1, '"monolith hollow" switches player to Hollows (dim 1)');
    assert.ok(
      Math.abs(p.body.x - (expected.standX + 0.5)) <= 0.5 &&
        Math.abs(p.body.y - expected.standY) <= 0.5 &&
        Math.abs(p.body.z - (expected.standZ + 0.5)) <= 0.5,
      `"monolith hollow" teleports to (${expected.standX + 0.5}, ${expected.standY}, ${expected.standZ + 0.5}), got (${p.body.x.toFixed(1)}, ${p.body.y.toFixed(1)}, ${p.body.z.toFixed(1)})`,
    );
    assert.ok(
      reply.includes(String(expected.standX)) &&
        reply.includes(String(expected.standY)) &&
        reply.includes(String(expected.standZ)),
      `"monolith hollow" reply includes target stand coordinates (got "${reply}")`,
    );
  }

  // /monolith rift -> dim 2 at nearest Rift Astral Monolith Arena stand spot
  {
    p.body.teleport(sx + 0.5, 80, sz + 0.5);
    const startX = p.body.x;
    const startZ = p.body.z;
    const expected = nearestMonolith(seed, 2, startX, startZ, 16, GEN);
    assert.ok(expected, 'nearestMonolith finds Rift monolith target');

    const reply = cheat(sim, p, 'monolith rift');
    assert.ok(reply.length > 0, '"monolith rift" returns non-empty reply');
    assert.equal(p.dim, 2, '"monolith rift" switches player to Skyrift (dim 2)');
    assert.ok(
      Math.abs(p.body.x - (expected.standX + 0.5)) <= 0.5 &&
        Math.abs(p.body.y - expected.standY) <= 0.5 &&
        Math.abs(p.body.z - (expected.standZ + 0.5)) <= 0.5,
      `"monolith rift" teleports to (${expected.standX + 0.5}, ${expected.standY}, ${expected.standZ + 0.5}), got (${p.body.x.toFixed(1)}, ${p.body.y.toFixed(1)}, ${p.body.z.toFixed(1)})`,
    );
    assert.ok(
      reply.includes(String(expected.standX)) &&
        reply.includes(String(expected.standY)) &&
        reply.includes(String(expected.standZ)),
      `"monolith rift" reply includes target stand coordinates (got "${reply}")`,
    );
  }
});
