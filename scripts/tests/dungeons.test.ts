// Multi-room procedural dungeon complexes: catalog & vault loot integrity,
// rotated 3-chamber architecture & puzzle-sealed vaults, determinism & gen-version gating,
// natural multi-dimension placement, spawn/landmark/structure clearance, and live chunk stamping.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CH, CS, GEN } from '../../src/core/constants';
import { B, T_EMITS, T_REPLACE } from '../../src/data/blocks';
import { ITEMS } from '../../src/data/items';
import { LOOT } from '../../src/data/loot';
import { MOBS } from '../../src/data/mobs';
import { genChunk } from '../../src/sim/genjob';
import { Climate } from '../../src/world/gen/climate';
import {
  DUNGEON_KINDS,
  DUNGEON_SINCE_GEN,
  DUNGEON_SPAWN_CLEAR,
  DUNGEON_SPECS,
  type DungeonKind,
  type DungeonPlacement,
  type DungeonRoomBounds,
  buildDungeon,
  dungeonAt,
  dungeonsNearChunk,
  locateDungeon,
  placeDungeonsInChunk,
} from '../../src/world/gen/dungeons';
import { isLandmarkNear } from '../../src/world/gen/landmarks';
import { isLandmarkBlocked } from '../../src/world/gen/structures';
import { ChunkWriter, type EntInit } from '../../src/world/gen/types';

const key3 = (x: number, y: number, z: number): string => `${x},${y},${z}`;
const cell = (g: { blocks: Uint8Array }, x: number, y: number, z: number): number =>
  g.blocks[((((z & 15) << 4) | (x & 15)) << 8) | y];

interface DungeonSnapshot {
  blocks: Map<string, number>;
  ents: EntInit[];
  minX: number; maxX: number;
  minY: number; maxY: number;
  minZ: number; maxZ: number;
}

class RecordingWriter extends ChunkWriter {
  readonly map = new Map<string, number>();
  minX = Infinity; maxX = -Infinity;
  minY = Infinity; maxY = -Infinity;
  minZ = Infinity; maxZ = -Infinity;

  constructor() {
    super(new Uint8Array(0), 0, 0);
  }

  override inside(_x: number, _y: number, _z: number): boolean {
    return true;
  }

  override get(x: number, y: number, z: number): number {
    return this.map.get(key3(x, y, z)) ?? 0;
  }

  override set(x: number, y: number, z: number, id: number): void {
    if (x < this.minX) this.minX = x;
    if (x > this.maxX) this.maxX = x;
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
    if (z < this.minZ) this.minZ = z;
    if (z > this.maxZ) this.maxZ = z;
    const k = key3(x, y, z);
    if (id === 0) this.map.delete(k);
    else this.map.set(k, id);
  }

  override soft(x: number, y: number, z: number, id: number): void {
    const cur = this.get(x, y, z);
    if (T_REPLACE[cur]) this.set(x, y, z, id);
  }

  override fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number): void {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) this.set(x, y, z, id);
      }
    }
  }

  override ent(x: number, y: number, z: number, kind: string, data = ''): void {
    this.ents.push({ x, y, z, kind, data });
  }
}

function captureDungeon(p: DungeonPlacement): DungeonSnapshot {
  const rw = new RecordingWriter();
  buildDungeon(rw, p);
  return {
    blocks: rw.map,
    ents: rw.ents,
    minX: rw.minX, maxX: rw.maxX,
    minY: rw.minY, maxY: rw.maxY,
    minZ: rw.minZ, maxZ: rw.maxZ,
  };
}

function roomsOverlap(a: DungeonRoomBounds, b: DungeonRoomBounds): boolean {
  return a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0 && a.z0 <= b.z1 && a.z1 >= b.z0;
}

function findPlacementPerDir(kind: DungeonKind, seed = 42): Map<0 | 1 | 2 | 3, DungeonPlacement> {
  const found = new Map<0 | 1 | 2 | 3, DungeonPlacement>();
  for (let rz = -12; rz <= 12 && found.size < 4; rz++) {
    for (let rx = -12; rx <= 12 && found.size < 4; rx++) {
      const p = dungeonAt(kind, rx, rz, seed, null, GEN);
      if (p && !found.has(p.dir)) found.set(p.dir, p);
    }
  }
  return found;
}

test('catalog integrity: all 4 DUNGEON_KINDS have valid specs, unique salts >= 700, reach 28, and valid loot tables', () => {
  assert.deepEqual(
    [...DUNGEON_KINDS],
    ['seam_catacomb', 'sun_reliquary', 'ashen_sanctum', 'celestial_citadel'],
  );
  assert.equal(DUNGEON_SPAWN_CLEAR, 88);
  assert.equal(DUNGEON_SINCE_GEN, 3);

  const expectedDim: Record<DungeonKind, 0 | 1 | 2> = {
    seam_catacomb: 0,
    sun_reliquary: 0,
    ashen_sanctum: 1,
    celestial_citadel: 2,
  };
  const expectedVaultLoot: Record<DungeonKind, string> = {
    seam_catacomb: 'dungeon_catacomb',
    sun_reliquary: 'dungeon_reliquary',
    ashen_sanctum: 'dungeon_sanctum',
    celestial_citadel: 'dungeon_citadel',
  };

  const salts = new Set<number>();
  for (const kind of DUNGEON_KINDS) {
    const spec = DUNGEON_SPECS[kind];
    assert.ok(spec, `spec exists for ${kind}`);
    assert.equal(spec.kind, kind);
    assert.equal(spec.dim, expectedDim[kind], `${kind} targets dim ${expectedDim[kind]}`);
    assert.equal(spec.reach, 28, `${kind} reach is 28`);
    assert.ok(spec.cell > 0, `${kind} cell > 0`);
    assert.ok(spec.chance > 0 && spec.chance <= 1, `${kind} chance within (0, 1]`);
    assert.ok(spec.salt >= 700, `${kind} salt (${spec.salt}) >= 700`);
    assert.equal(salts.has(spec.salt), false, `${kind} salt (${spec.salt}) is unique`);
    salts.add(spec.salt);
    assert.equal(spec.vaultLoot, expectedVaultLoot[kind], `${kind} vaultLoot matches ${expectedVaultLoot[kind]}`);
    assert.ok(LOOT[spec.vaultLoot], `${kind} vaultLoot (${spec.vaultLoot}) exists in LOOT`);
    assert.ok(LOOT[spec.supplyLoot], `${kind} supplyLoot (${spec.supplyLoot}) exists in LOOT`);
  }
});

test('vault loot integrity: all 4 dungeon vault loot tables contain valid ITEMS and guarantee a Skill Scroll', () => {
  const vaultTables = ['dungeon_catacomb', 'dungeon_reliquary', 'dungeon_sanctum', 'dungeon_citadel'] as const;
  for (const tableKey of vaultTables) {
    const table = LOOT[tableKey];
    assert.ok(table, `LOOT.${tableKey} exists`);
    assert.ok(table.rolls[0] >= 4 && table.rolls[1] >= table.rolls[0], `${tableKey} has generous roll count`);
    assert.ok(table.coins[0] > 0 && table.coins[1] >= table.coins[0], `${tableKey} grants coins`);
    assert.ok(table.mod > 0 && table.mod <= 1, `${tableKey} has valid modifier chance`);

    let guaranteedScrolls = 0;
    for (const [itemKey, min, max] of table.always ?? []) {
      const def = ITEMS.get(itemKey);
      assert.ok(def, `${tableKey}.always item '${itemKey}' exists in ITEMS`);
      assert.ok(min >= 1 && max >= min, `${tableKey}.always '${itemKey}' count range valid`);
      if (def.use === 'skill_scroll') guaranteedScrolls++;
    }

    let entryScrolls = 0;
    let highWeightScrolls = 0;
    for (const [itemKey, weight, min, max] of table.entries) {
      const def = ITEMS.get(itemKey);
      assert.ok(def, `${tableKey}.entries item '${itemKey}' exists in ITEMS`);
      assert.ok(weight > 0, `${tableKey}.entries '${itemKey}' weight > 0`);
      assert.ok(min >= 1 && max >= min, `${tableKey}.entries '${itemKey}' count range valid`);
      if (def.use === 'skill_scroll') {
        entryScrolls++;
        if (weight >= 1.0) highWeightScrolls++;
      }
    }

    assert.ok(
      guaranteedScrolls >= 1 || highWeightScrolls >= 1,
      `${tableKey} guarantees at least one Skill Scroll in always or high-weight entries`,
    );
    assert.ok(guaranteedScrolls >= 1, `${tableKey} guarantees a Skill Scroll in always (got ${guaranteedScrolls})`);
    assert.ok(entryScrolls >= 5, `${tableKey} includes a rich pool of Skill Scrolls in entries (got ${entryScrolls})`);
  }
});

test('multi-room architecture & puzzle-sealed vaults hold invariants for all 4 kinds across all 4 rotations (dir 0..3)', () => {
  for (const kind of DUNGEON_KINDS) {
    const spec = DUNGEON_SPECS[kind];
    const byDir = findPlacementPerDir(kind, 42);
    assert.equal(byDir.size, 4, `${kind} produced all 4 rotations (dir 0..3)`);

    for (const dir of [0, 1, 2, 3] as const) {
      const p = byDir.get(dir)!;
      const snap = captureDungeon(p);

      // Horizontal reach & vertical world bounds
      const maxHoriz = Math.max(
        Math.abs(snap.minX - p.x),
        Math.abs(snap.maxX - p.x),
        Math.abs(snap.minZ - p.z),
        Math.abs(snap.maxZ - p.z),
      );
      assert.ok(
        maxHoriz <= spec.reach,
        `${kind} dir=${dir} horizontal extent (${maxHoriz}) fits strictly within ±${spec.reach}`,
      );
      assert.ok(
        snap.minY >= 1 && snap.maxY <= CH - 5,
        `${kind} dir=${dir} vertical extent [${snap.minY}, ${snap.maxY}] stays within [1, 251]`,
      );

      // 3 distinct, non-overlapping rooms
      assert.equal(p.rooms.length, 3, `${kind} dir=${dir} defines 3 rooms`);
      assert.deepEqual(
        p.rooms.map((r) => r.id),
        ['entry', 'nave', 'vault'],
        `${kind} dir=${dir} rooms follow entry -> nave -> vault progression`,
      );
      for (const r of p.rooms) {
        assert.ok(r.x0 < r.x1 && r.y0 < r.y1 && r.z0 < r.z1, `${kind} dir=${dir} room ${r.id} has non-empty bounds`);
      }
      assert.equal(roomsOverlap(p.rooms[0], p.rooms[1]), false, `${kind} dir=${dir} entry and nave do not overlap`);
      assert.equal(roomsOverlap(p.rooms[1], p.rooms[2]), false, `${kind} dir=${dir} nave and vault do not overlap`);
      assert.equal(roomsOverlap(p.rooms[0], p.rooms[2]), false, `${kind} dir=${dir} entry and vault do not overlap`);

      // Puzzle-sealed fitted_stone vault gate & trial_altar centerpiece
      const [vx, vy, vz] = p.vaultDoor;
      assert.equal(
        snap.blocks.get(key3(vx, vy, vz)),
        B.fitted_stone,
        `${kind} dir=${dir} stamps B.fitted_stone at vaultDoor`,
      );
      let fittedCount = 0;
      let litCount = 0;
      const palette = new Set<number>();
      for (const id of snap.blocks.values()) {
        palette.add(id);
        if (id === B.fitted_stone) fittedCount++;
        if (T_EMITS[id]) litCount++;
      }
      assert.ok(fittedCount >= 9, `${kind} dir=${dir} seals vault gate with >= 9 B.fitted_stone blocks (got ${fittedCount})`);

      const [ax, ay, az] = p.altarPos;
      assert.equal(
        snap.blocks.get(key3(ax, ay, az)),
        B.trial_altar,
        `${kind} dir=${dir} stamps B.trial_altar at altarPos`,
      );
      const vaultRoom = p.rooms[2];
      assert.ok(
        ax >= vaultRoom.x0 && ax <= vaultRoom.x1 && ay >= vaultRoom.y0 && ay <= vaultRoom.y1 && az >= vaultRoom.z0 && az <= vaultRoom.z1,
        `${kind} dir=${dir} trial_altar sits inside vault room`,
      );

      // Rich architectural palette & interior emissive lighting
      assert.ok(snap.blocks.size >= 500, `${kind} dir=${dir} is a substantial multi-room build (got ${snap.blocks.size} blocks)`);
      assert.ok(palette.size >= 6, `${kind} dir=${dir} uses >= 6 distinct non-air block types (got ${palette.size})`);
      assert.ok(litCount >= 6, `${kind} dir=${dir} has interior emissive lighting (got ${litCount} lit blocks)`);

      // Vault chests, supply crates, mob nests, and zero entity/block mismatches
      const chestEnts = snap.ents.filter((e) => e.kind === 'chest');
      const crateEnts = snap.ents.filter((e) => e.kind === 'crate');
      const nestEnts = snap.ents.filter((e) => e.kind === 'nest');

      assert.ok(p.chests.length >= 2, `${kind} dir=${dir} metadata declares >= 2 vault chests`);
      assert.ok(chestEnts.length >= 2, `${kind} dir=${dir} places >= 2 vault chest entities`);
      assert.equal(chestEnts.length, p.chests.length, `${kind} dir=${dir} chest entities match placement metadata`);
      for (const [cx, cy, cz, table] of p.chests) {
        assert.equal(table, spec.vaultLoot, `${kind} dir=${dir} metadata chest uses ${spec.vaultLoot}`);
        assert.ok(
          chestEnts.some((e) => e.x === cx && e.y === cy && e.z === cz && e.data === spec.vaultLoot),
          `${kind} dir=${dir} vault chest entity stamped at metadata coords`,
        );
      }

      assert.ok(crateEnts.length >= 2, `${kind} dir=${dir} places >= 2 supply crates`);
      assert.ok(nestEnts.length >= 2, `${kind} dir=${dir} places >= 2 brood nests`);

      const entByPos = new Map<string, EntInit>();
      for (const e of snap.ents) {
        const k = key3(e.x, e.y, e.z);
        assert.equal(entByPos.has(k), false, `${kind} dir=${dir} has no duplicate entity at ${k}`);
        entByPos.set(k, e);
        const blockId = snap.blocks.get(k);
        if (e.kind === 'chest') {
          assert.equal(blockId, B.chest, `${kind} dir=${dir} chest entity sits on B.chest at ${k}`);
          assert.equal(e.data, spec.vaultLoot, `${kind} dir=${dir} chest uses vaultLoot ${spec.vaultLoot}`);
        } else if (e.kind === 'crate') {
          assert.equal(blockId, B.crate, `${kind} dir=${dir} crate entity sits on B.crate at ${k}`);
          assert.ok(LOOT[e.data], `${kind} dir=${dir} crate loot table '${e.data}' exists in LOOT`);
        } else if (e.kind === 'nest') {
          assert.equal(blockId, B.brood_nest, `${kind} dir=${dir} nest entity sits on B.brood_nest at ${k}`);
          const mob = MOBS.get(e.data);
          assert.ok(mob && mob.hostile, `${kind} dir=${dir} nest mob '${e.data}' is a valid hostile mob`);
        } else {
          assert.fail(`${kind} dir=${dir} unexpected entity kind '${e.kind}' at ${k}`);
        }
      }

      // Reverse check: every chest, crate, or brood_nest block has its exact matching entity
      for (const [posKey, blockId] of snap.blocks) {
        if (blockId === B.chest) {
          assert.equal(entByPos.get(posKey)?.kind, 'chest', `${kind} dir=${dir} B.chest at ${posKey} has chest entity`);
        } else if (blockId === B.crate) {
          assert.equal(entByPos.get(posKey)?.kind, 'crate', `${kind} dir=${dir} B.crate at ${posKey} has crate entity`);
        } else if (blockId === B.brood_nest) {
          assert.equal(entByPos.get(posKey)?.kind, 'nest', `${kind} dir=${dir} B.brood_nest at ${posKey} has nest entity`);
        }
      }
    }
  }
});

test('determinism & generator version gating: gen < 3 spawns zero dungeons and gen 3 chunks are order-independent', () => {
  const seed = 42;
  const cl = new Climate(seed);
  const sp = cl.spawn;
  const blocked = (x: number, z: number, r: number, d: number) => isLandmarkBlocked(x, z, r, d, seed, d === 0 ? cl : null, GEN);

  // Locate a real dungeon in each dimension to probe both gen < 3 gating and gen 3 determinism
  const catacomb = locateDungeon('seam_catacomb', sp[0], sp[1], seed, cl, 3, blocked, 14)!;
  const sanctum = locateDungeon('ashen_sanctum', 0, 0, seed, null, 3, blocked, 14)!;
  const citadel = locateDungeon('celestial_citadel', 0, 0, seed, null, 3, blocked, 14)!;
  assert.ok(catacomb && sanctum && citadel, 'located real dungeons across all 3 dimensions on seed 42');

  // gen < 3 produces zero dungeons anywhere
  for (const oldGen of [1, 2] as const) {
    for (const kind of DUNGEON_KINDS) {
      const dimCl = DUNGEON_SPECS[kind].dim === 0 ? cl : null;
      assert.equal(dungeonAt(kind, 0, 0, seed, dimCl, oldGen), null, `${kind} absent in gen ${oldGen}`);
      assert.equal(locateDungeon(kind, sp[0], sp[1], seed, dimCl, oldGen, undefined, 4), null, `${kind} locateDungeon null in gen ${oldGen}`);
    }
    const [ax, ay, az] = catacomb.altarPos;
    const acx = ax >> 4, acz = az >> 4;
    assert.deepEqual(dungeonsNearChunk(0, acx, acz, seed, cl, oldGen), [], `dungeonsNearChunk empty in gen ${oldGen}`);
    const oldChunk = genChunk(seed, 0, acx, acz, oldGen);
    assert.notEqual(cell(oldChunk, ax, ay, az), B.trial_altar, `gen ${oldGen} does not stamp trial_altar`);
    assert.equal(
      oldChunk.ents.some((e) => e.kind === 'chest' && e.data === catacomb.vaultLoot),
      false,
      `gen ${oldGen} does not stamp dungeon vault chests`,
    );
  }

  // Determinism across repeated & reversed chunk generation order for gen 3 across dims 0, 1, 2
  for (const p of [catacomb, sanctum, citadel]) {
    const coords = new Map<string, [number, number]>();
    for (const [wx, , wz] of [p.vaultDoor, p.altarPos, ...p.chests.map(([x, y, z]) => [x, y, z] as const), [p.x, p.y, p.z] as const]) {
      const cx = wx >> 4, cz = wz >> 4;
      coords.set(`${cx},${cz}`, [cx, cz]);
    }
    const list = [...coords.values()];
    const forward = list.map(([cx, cz]) => genChunk(seed, p.dim, cx, cz, 3));
    const reverse = [...list].reverse().map(([cx, cz]) => genChunk(seed, p.dim, cx, cz, 3)).reverse();

    for (let i = 0; i < list.length; i++) {
      const [cx, cz] = list[i];
      assert.equal(forward[i].hash, reverse[i].hash, `${p.kind} chunk (${cx},${cz}) block hash deterministic regardless of order`);
      assert.deepEqual(forward[i].ents, reverse[i].ents, `${p.kind} chunk (${cx},${cz}) entity list deterministic regardless of order`);
    }
  }
});

test('natural world placement, spawn clearance, zero overlap, and live genChunk stamping across seeds', () => {
  for (const seed of [42, 7]) {
    const cl = new Climate(seed);
    const sp = cl.spawn;

    for (const kind of DUNGEON_KINDS) {
      const spec = DUNGEON_SPECS[kind];
      const dimCl = spec.dim === 0 ? cl : null;
      const check = (x: number, z: number, r: number, d: number) => isLandmarkBlocked(x, z, r, d, seed, dimCl, GEN);
      const p = locateDungeon(kind, spec.dim === 0 ? sp[0] : 0, spec.dim === 0 ? sp[1] : 0, seed, dimCl, GEN, check, 14);
      assert.ok(p, `seed ${seed}: locateDungeon found ${kind} in dim ${spec.dim}`);
      assert.equal(p.kind, kind);
      assert.equal(p.dim, spec.dim);
      assert.equal(p.reach, spec.reach);
      assert.equal(p.vaultLoot, spec.vaultLoot);

      if (spec.dim === 0) {
        const distSpawn = Math.hypot(p.x - sp[0], p.z - sp[1]);
        assert.ok(
          distSpawn >= DUNGEON_SPAWN_CLEAR,
          `seed ${seed} ${kind} clears spawn by >= ${DUNGEON_SPAWN_CLEAR} (got ${distSpawn.toFixed(1)})`,
        );
        if (spec.biomes) {
          assert.ok(
            spec.biomes.includes(cl.biomeAt(p.x, p.z)),
            `seed ${seed} ${kind} sits in allowed biome (${cl.biomeAt(p.x, p.z)})`,
          );
        }
      }

      // Zero overlap with existing structures/sites and biome landmarks
      assert.equal(
        isLandmarkBlocked(p.x, p.z, spec.reach, spec.dim, seed, dimCl, 3),
        false,
        `seed ${seed} ${kind} clears existing structures`,
      );
      assert.equal(
        isLandmarkNear(p.x, p.z, spec.reach, spec.dim, seed, dimCl, 3),
        false,
        `seed ${seed} ${kind} clears all biome landmarks`,
      );

      // Verify stamped live chunks via genChunk(..., 3)
      const chunkCache = new Map<string, ReturnType<typeof genChunk>>();
      const getChunk = (wx: number, wz: number) => {
        const cx = wx >> 4, cz = wz >> 4, k = `${cx},${cz}`;
        let g = chunkCache.get(k);
        if (!g) { g = genChunk(seed, spec.dim, cx, cz, 3); chunkCache.set(k, g); }
        return g;
      };

      const [vx, vy, vz] = p.vaultDoor;
      assert.equal(
        cell(getChunk(vx, vz), vx, vy, vz),
        B.fitted_stone,
        `seed ${seed} ${kind} stamps B.fitted_stone door in live chunk`,
      );

      const [ax, ay, az] = p.altarPos;
      assert.equal(
        cell(getChunk(ax, az), ax, ay, az),
        B.trial_altar,
        `seed ${seed} ${kind} stamps B.trial_altar in live chunk`,
      );

      for (const [chx, chy, chz, table] of p.chests) {
        const g = getChunk(chx, chz);
        assert.equal(cell(g, chx, chy, chz), B.chest, `seed ${seed} ${kind} stamps B.chest in live chunk`);
        assert.ok(
          g.ents.some((e) => e.kind === 'chest' && e.x === chx && e.y === chy && e.z === chz && e.data === table),
          `seed ${seed} ${kind} stamps vault chest entity (${table}) in live chunk`,
        );
      }
    }
  }

  // Multi-region sibling non-overlap sweep in overworld (seam_catacomb + sun_reliquary)
  const seed = 7;
  const cl = new Climate(seed);
  const placed: DungeonPlacement[] = [];
  for (const kind of ['seam_catacomb', 'sun_reliquary'] as const) {
    for (let rz = -3; rz <= 3; rz++) {
      for (let rx = -3; rx <= 3; rx++) {
        const p = dungeonAt(kind, rx, rz, seed, cl, GEN);
        if (p) placed.push(p);
      }
    }
  }
  assert.ok(placed.length >= 6, `expected >= 6 overworld dungeons in multi-region sweep, got ${placed.length}`);
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i], b = placed[j];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(
        dist >= a.reach + b.reach + 24,
        `overworld dungeons ${a.kind} and ${b.kind} keep clear (${dist.toFixed(1)})`,
      );
    }
  }

  // Standalone ChunkWriter stamping via placeDungeonsInChunk
  const target = placed[0];
  const [ax, ay, az] = target.altarPos;
  const cx = ax >> 4, cz = az >> 4;
  const blocks = new Uint8Array(CS * CS * CH);
  const w = new ChunkWriter(blocks, cx * 16, cz * 16);
  const hits = placeDungeonsInChunk(w, 0, cx, cz, seed, cl, GEN);
  assert.ok(hits.some((h) => h.kind === target.kind && h.x === target.x && h.z === target.z));
  assert.equal(w.get(ax, ay, az), B.trial_altar);
});
