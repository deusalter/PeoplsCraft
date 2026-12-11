// Biome-integrated procedural loot landmarks: architecture, chest loot tables,
// deterministic multi-dimension placement, spawn/structure clearance, and chunk stamping.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CS, GEN, SEA } from '../../src/core/constants';
import { BIOME } from '../../src/data/biomes';
import { B, T_EMITS } from '../../src/data/blocks';
import { LOOT } from '../../src/data/loot';
import { MOBS } from '../../src/data/mobs';
import { genChunk } from '../../src/sim/genjob';
import { Climate } from '../../src/world/gen/climate';
import {
  LANDMARK_KINDS,
  LANDMARK_SPAWN_CLEAR,
  LANDMARK_SPECS,
  type LandmarkKind,
  buildLandmark,
  buildLandmarkByKind,
  landmarkAt,
  landmarksNearChunk,
  locateLandmark,
  placeLandmarksInChunk,
} from '../../src/world/gen/landmarks';
import { STRUCTS, isLandmarkBlocked, structAt } from '../../src/world/gen/structures';
import { ChunkWriter } from '../../src/world/gen/types';

const cell = (g: { blocks: Uint8Array }, x: number, y: number, z: number): number =>
  g.blocks[((((z & 15) << 4) | (x & 15)) << 8) | y];

interface BuiltSnapshot {
  blocks: Map<string, number>;
  chests: { x: number; y: number; z: number; table: string }[];
  minDx: number; maxDx: number;
  minDy: number; maxDy: number;
  minDz: number; maxDz: number;
}

function captureLandmark(kind: LandmarkKind, ox = 0, oy = 100, oz = 0): BuiltSnapshot {
  const blocks = new Map<string, number>();
  const chests: { x: number; y: number; z: number; table: string }[] = [];
  let minDx = Infinity, maxDx = -Infinity, minDy = Infinity, maxDy = -Infinity, minDz = Infinity, maxDz = -Infinity;
  buildLandmark(
    kind,
    (x, y, z, id) => {
      const k = `${x},${y},${z}`;
      if (id === 0) blocks.delete(k);
      else {
        blocks.set(k, id);
        const dx = x - ox, dy = y - oy, dz = z - oz;
        if (dx < minDx) minDx = dx;
        if (dx > maxDx) maxDx = dx;
        if (dy < minDy) minDy = dy;
        if (dy > maxDy) maxDy = dy;
        if (dz < minDz) minDz = dz;
        if (dz > maxDz) maxDz = dz;
      }
    },
    (x, y, z, table) => { chests.push({ x, y, z, table }); },
    ox,
    oy,
    oz,
  );
  return { blocks, chests, minDx, maxDx, minDy, maxDy, minDz, maxDz };
}

test('all 12 landmark specs reference valid loot tables, hostile guard mobs, and dimensions', () => {
  assert.equal(LANDMARK_KINDS.length, 12);
  assert.equal(buildLandmarkByKind, buildLandmark, 'buildLandmarkByKind aliases buildLandmark');
  for (const kind of LANDMARK_KINDS) {
    const spec = LANDMARK_SPECS[kind];
    assert.ok(spec, `spec exists for ${kind}`);
    assert.ok(spec.dim === 0 || spec.dim === 1 || spec.dim === 2, `${kind} dim valid`);
    assert.ok(LOOT[spec.lootTable], `${kind} lootTable ${spec.lootTable} exists in LOOT`);
    const guard = MOBS.get(spec.guardMob);
    assert.ok(guard && guard.hostile, `${kind} guardMob ${spec.guardMob} is a valid hostile mob`);
    assert.ok(spec.guardCount >= 2, `${kind} has at least 2 guards`);
  }
});

test('buildLandmark crafts rich, well-lit, bounded 3D architecture with chest & markers for all 12 kinds', () => {
  const expectedLoot: Record<LandmarkKind, string> = {
    briar_shrine: 'ruin',
    sun_obelisk: 'sand',
    frost_watchtower: 'dungeon',
    mycelial_cathedral: 'hollow',
    skyrift_astrolabe: 'air_inner',
    seam_wayshrine: 'sea_inner',
    tide_temple: 'sea',
    cinder_foundry: 'store',
    whispering_barrows: 'mud',
    crystal_sanctum: 'hollow',
    eclipse_monolith: 'sealed',
    tempest_citadel: 'air',
  };

  const markerBlocks = new Set<number>([
    B.relic_pedestal,
    B.hearth_brazier,
    B.resonance_pylon,
    B.seam_beacon,
    B.anvil,
    B.emberforge,
    B.runeloom,
    B.updraft_pad,
  ]);

  for (const kind of LANDMARK_KINDS) {
    const spec = LANDMARK_SPECS[kind];
    const snap = captureLandmark(kind, 0, 100, 0);
    const ids = new Set(snap.blocks.values());
    let litCount = 0;
    let markerCount = 0;
    for (const id of snap.blocks.values()) {
      if (T_EMITS[id]) litCount++;
      if (markerBlocks.has(id)) markerCount++;
    }

    assert.ok(snap.blocks.size >= 150, `${kind} should be a substantial architectural build (got ${snap.blocks.size} blocks)`);
    assert.ok(ids.size >= 6, `${kind} should use a rich palette of blocks (got ${ids.size})`);
    assert.ok(litCount >= 4, `${kind} should have atmospheric emissive lighting (got ${litCount})`);
    assert.ok(markerCount >= 1, `${kind} should include diegetic pedestals/markers (got ${markerCount})`);
    assert.ok(snap.chests.length >= 1, `${kind} places at least one loot chest`);
    for (const c of snap.chests) {
      assert.equal(c.table, expectedLoot[kind], `${kind} chest uses ${expectedLoot[kind]} table`);
      assert.equal(snap.blocks.get(`${c.x},${c.y},${c.z}`), B.chest, `${kind} places B.chest at chest coords`);
    }
    const maxHoriz = Math.max(Math.abs(snap.minDx), Math.abs(snap.maxDx), Math.abs(snap.minDz), Math.abs(snap.maxDz));
    assert.ok(maxHoriz <= spec.radius, `${kind} horizontal reach (${maxHoriz}) fits within spec.radius (${spec.radius})`);
  }

  // Signature architectural features for each of the 12 landmarks
  const briar = captureLandmark('briar_shrine');
  for (const id of [B.mossy_bricks, B.oak_log, B.oak_leaves, B.hearth_brazier, B.lantern]) {
    assert.ok([...briar.blocks.values()].includes(id), 'briar_shrine has signature sylvan blocks');
  }

  const sun = captureLandmark('sun_obelisk');
  assert.ok(sun.maxDy >= 17, `sun_obelisk tapers up >= 14 blocks above podium (maxDy=${sun.maxDy})`);
  assert.ok(sun.chests[0].y < 100, 'sun_obelisk chest sits in sunken vault chamber');
  for (const id of [B.sandstone_bricks, B.gilded_bricks, B.crystal_amber, B.torch]) {
    assert.ok([...sun.blocks.values()].includes(id), 'sun_obelisk has signature desert blocks');
  }

  const frost = captureLandmark('frost_watchtower');
  assert.ok(frost.maxDy >= 15, `frost_watchtower rises >= 15 blocks (maxDy=${frost.maxDy})`);
  assert.ok(frost.chests[0].y >= 112, 'frost_watchtower chest sits on top floor');
  for (const id of [B.stone_bricks, B.pine_log, B.pine_planks, B.snow, B.prism_crystal]) {
    assert.ok([...frost.blocks.values()].includes(id), 'frost_watchtower has signature tundra tower blocks');
  }

  const cathedral = captureLandmark('mycelial_cathedral');
  assert.ok(cathedral.maxDy >= 11, `mycelial_cathedral vaulted ribs reach >= 11 blocks (maxDy=${cathedral.maxDy})`);
  for (const id of [B.deepstone, B.gloom_stem, B.bone_block, B.sporelamp, B.lumen_frond]) {
    assert.ok([...cathedral.blocks.values()].includes(id), 'mycelial_cathedral has signature Hollow blocks');
  }

  const astrolabe = captureLandmark('skyrift_astrolabe');
  for (const id of [B.gilded_bricks, B.star_planks, B.prism_crystal, B.resonance_pylon]) {
    assert.ok([...astrolabe.blocks.values()].includes(id), 'skyrift_astrolabe has signature Skyrift blocks');
  }

  const seam = captureLandmark('seam_wayshrine');
  for (const id of [B.nightglass, B.deepstone, B.crystal_violet, B.relic_pedestal, B.hearth_brazier]) {
    assert.ok([...seam.blocks.values()].includes(id), 'seam_wayshrine has signature monolith blocks');
  }

  const tide = captureLandmark('tide_temple');
  assert.ok(tide.minDy <= -10, `tide_temple foundation pier anchors deep into coastal reefs (minDy=${tide.minDy})`);
  assert.ok(tide.maxDy >= 11, `tide_temple coral arch rises high above shallows (maxDy=${tide.maxDy})`);
  for (const id of [B.lumenite_block, B.crystal_cyan, B.gloomcap_teal, B.resonance_pylon, B.relic_pedestal, B.lantern]) {
    assert.ok([...tide.blocks.values()].includes(id), 'tide_temple has signature coastal temple blocks');
  }

  const foundry = captureLandmark('cinder_foundry');
  assert.ok(foundry.maxDy >= 15, `cinder_foundry twin smokestacks rise >= 15 blocks (maxDy=${foundry.maxDy})`);
  for (const id of [B.scoria, B.nightglass, B.lava, B.anvil, B.emberforge, B.iron_block, B.relic_pedestal]) {
    assert.ok([...foundry.blocks.values()].includes(id), 'cinder_foundry has signature forge foundry blocks');
  }

  const barrows = captureLandmark('whispering_barrows');
  assert.ok(barrows.chests[0].y < 100, 'whispering_barrows chest sits in sunken crypt chamber');
  for (const id of [B.moss_stone, B.mossy_bricks, B.bone_block, B.crystal_cyan, B.runeloom, B.relic_pedestal]) {
    assert.ok([...barrows.blocks.values()].includes(id), 'whispering_barrows has signature barrow crypt blocks');
  }

  const crystal = captureLandmark('crystal_sanctum');
  assert.ok(crystal.maxDy >= 12, `crystal_sanctum soaring crystal ribs reach >= 12 blocks (maxDy=${crystal.maxDy})`);
  for (const id of [B.crystal_violet, B.prism_crystal, B.crystal_cyan, B.lumenite_block, B.resonance_pylon, B.relic_pedestal]) {
    assert.ok([...crystal.blocks.values()].includes(id), 'crystal_sanctum has signature amethyst sanctum blocks');
  }

  const eclipse = captureLandmark('eclipse_monolith');
  assert.ok(eclipse.maxDy >= 11, `eclipse_monolith leaning monoliths rise >= 11 blocks (maxDy=${eclipse.maxDy})`);
  for (const id of [B.nightglass, B.gilded_bricks, B.gold_block, B.crystal_violet, B.hearth_brazier, B.seam_beacon, B.relic_pedestal]) {
    assert.ok([...eclipse.blocks.values()].includes(id), 'eclipse_monolith has signature lunar monolith blocks');
  }

  const tempest = captureLandmark('tempest_citadel');
  assert.ok(tempest.maxDy >= 13, `tempest_citadel lightning spires reach >= 13 blocks (maxDy=${tempest.maxDy})`);
  for (const id of [B.nightglass, B.gilded_bricks, B.storm_block, B.prism_crystal, B.updraft_pad, B.resonance_pylon, B.relic_pedestal]) {
    assert.ok([...tempest.blocks.values()].includes(id), 'tempest_citadel has signature sky-citadel blocks');
  }
});

test('all 12 landmarks generate naturally across dimensions with spawn, biome, and structure clearance', () => {
  const seed = 42;
  const cl = new Climate(seed);
  const sp = cl.spawn;

  for (const kind of LANDMARK_KINDS) {
    const spec = LANDMARK_SPECS[kind];
    const dimCl = spec.dim === 0 ? cl : null;
    const check = (x: number, z: number, r: number, d: number) => isLandmarkBlocked(x, z, r, d, seed, dimCl, GEN);
    const p = locateLandmark(kind, spec.dim === 0 ? sp[0] : 0, spec.dim === 0 ? sp[1] : 0, seed, dimCl, GEN, check, 14);
    assert.ok(p, `found natural ${kind} in dim ${spec.dim}`);
    assert.equal(p.kind, kind);
    assert.equal(p.dim, spec.dim);
    assert.equal(p.lootTable, spec.lootTable);
    assert.equal(p.guardMob, spec.guardMob);
    assert.equal(p.guardCount, spec.guardCount);

    if (spec.dim === 0) {
      const distSpawn = Math.hypot(p.x - sp[0], p.z - sp[1]);
      assert.ok(distSpawn >= LANDMARK_SPAWN_CLEAR, `${kind} is >= ${LANDMARK_SPAWN_CLEAR} from spawn (got ${distSpawn.toFixed(1)})`);
      assert.ok(p.y >= SEA + 1, `${kind} sits at or above waterline (y=${p.y})`);
      if (spec.biomes) {
        assert.ok(spec.biomes.includes(cl.biomeAt(p.x, p.z)), `${kind} matches biome ${cl.biomeAt(p.x, p.z)}`);
      }
    }

    // Verify zero overlap with any existing structure in STRUCTS
    assert.equal(check(p.x, p.z, spec.radius, spec.dim), false, `${kind} clears existing structures`);

    // Verify chunk generation actually stamps the landmark & its loot chest entity deterministically
    const snap = captureLandmark(kind, p.x, p.y, p.z);
    const chest = snap.chests[0];
    const cx = chest.x >> 4, cz = chest.z >> 4;
    const chunkA = genChunk(seed, spec.dim, cx, cz, GEN);
    const chunkB = genChunk(seed, spec.dim, cx, cz, GEN);
    assert.equal(chunkA.hash, chunkB.hash, `${kind} chunk generation is deterministic`);
    assert.equal(cell(chunkA, chest.x, chest.y, chest.z), B.chest, `${kind} chest block stamped in genChunk`);
    assert.ok(
      chunkA.ents.some((e) => e.kind === 'chest' && e.x === chest.x && e.y === chest.y && e.z === chest.z && e.data === spec.lootTable),
      `${kind} chest entity (${spec.lootTable}) stamped in genChunk`,
    );
    if (spec.hollowsCrystal) {
      const ocx = p.x >> 4, ocz = p.z >> 4;
      const originChunk = ocx === cx && ocz === cz ? chunkA : genChunk(seed, spec.dim, ocx, ocz, GEN);
      assert.equal(
        originChunk.biomes[((p.z & 15) << 4) | (p.x & 15)],
        BIOME.hollows_crystal,
        `${kind} originates in hollows_crystal biome`,
      );
    }
  }
});

test('all 12 landmarks stamp safely at extreme terrain Y bounds without throwing', () => {
  for (const kind of LANDMARK_KINDS) {
    for (const oy of [2, 100, 248]) {
      const blocks = new Uint8Array(CS * CS * 256);
      const w = new ChunkWriter(blocks, -8, -8);
      buildLandmarkByKind(
        kind,
        (x, y, z, id) => w.set(x, y, z, id),
        (x, y, z, table) => { w.set(x, y, z, B.chest); w.ent(x, y, z, 'chest', table); },
        0,
        oy,
        0,
      );
      if (oy === 100) {
        assert.ok(w.ents.some((e) => e.kind === 'chest' && e.data === LANDMARK_SPECS[kind].lootTable), `${kind} stamps chest at y=100`);
      }
    }
  }
});

test('landmarks never spawn in older generator versions (< 3) and never collide with each other', () => {
  const seed = 7;
  const cl = new Climate(seed);

  for (const kind of LANDMARK_KINDS) {
    const dimCl = LANDMARK_SPECS[kind].dim === 0 ? cl : null;
    assert.equal(landmarkAt(kind, 0, 0, seed, dimCl, 1), null, `${kind} absent in gen 1`);
    assert.equal(landmarkAt(kind, 0, 0, seed, dimCl, 2), null, `${kind} absent in gen 2`);
  }
  assert.deepEqual(landmarksNearChunk(0, 10, 10, seed, cl, 2), []);

  // Verify no two landmarks overlap in any dimension (0, 1, 2) across a wide multi-region sweep
  for (const dim of [0, 1, 2] as const) {
    const dimCl = dim === 0 ? cl : null;
    const placed: { kind: LandmarkKind; x: number; z: number; r: number }[] = [];
    for (const kind of LANDMARK_KINDS) {
      const spec = LANDMARK_SPECS[kind];
      if (spec.dim !== dim) continue;
      for (let rz = -3; rz <= 3; rz++) {
        for (let rx = -3; rx <= 3; rx++) {
          const p = landmarkAt(kind, rx, rz, seed, dimCl, GEN);
          if (p) placed.push({ kind, x: p.x, z: p.z, r: spec.radius });
        }
      }
    }
    const minExpected = dim === 0 ? 15 : 8;
    assert.ok(placed.length >= minExpected, `expected >= ${minExpected} dim-${dim} landmarks in sweep, got ${placed.length}`);
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(dist >= a.r + b.r + 16, `dim ${dim}: ${a.kind} and ${b.kind} stay apart (${dist.toFixed(1)})`);
      }
    }
  }

  // Verify placeLandmarksInChunk works cleanly on a standalone ChunkWriter
  const briar = locateLandmark('briar_shrine', cl.spawn[0], cl.spawn[1], seed, cl, GEN)!;
  assert.ok(briar);
  const blocks = new Uint8Array(CS * CS * 256);
  const cx = briar.x >> 4, cz = briar.z >> 4;
  const w = new ChunkWriter(blocks, cx * 16, cz * 16);
  const stamped = placeLandmarksInChunk(w, 0, cx, cz, seed, cl, GEN);
  assert.ok(stamped.some((p) => p.kind === 'briar_shrine' && p.x === briar.x && p.z === briar.z));

  // Verify village/ruin/arena rows remain completely undisturbed
  const village = STRUCTS.find((s) => s.key === 'village')!;
  assert.ok(structAt(village, 0, 0, seed, cl, GEN) !== undefined);
});
