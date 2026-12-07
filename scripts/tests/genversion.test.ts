// Worlds made before generator versions keep the ground they were made on (docs/multiplayer/ARCHITECTURE.md 13, D61).
// A saved chunk holds only its edits, so the generated ground under them must come out as it did when they were made.
// scripts/fixtures/server-v1 is a server world folder made by the build before versions (scenario basic, seed
// "oldworld"); its expect.json holds, for each edited chunk, the hash of that build's rebuild of it: generated ground,
// then the edits, written as block keys.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { GEN } from '../../src/core/constants';
import { B, BLOCKS } from '../../src/data/blocks';
import { SimHost } from '../../src/net/host';
import { unpackFull, unpackSparse } from '../../src/net/codec';
import type { ChunkSource } from '../../src/sim/chunksource';
import { genChunk, hashBlocks } from '../../src/sim/genjob';
import { type ChunkRecord, type WorldRecord, genOf } from '../../src/sim/storage';
import { STRUCTS, type StructType, structAt } from '../../src/world/gen/structures';
import { Climate } from '../../src/world/gen/climate';
import { storePlan } from '../../src/world/gen/stores';
import { parseWorld } from '../../server/backup';
import { DiskStorage } from '../../server/diskstorage';

const FIX = resolve('scripts/fixtures/server-v1');
const expect = JSON.parse(readFileSync(join(FIX, 'expect.json'), 'utf8')) as { seed: number; chunks: Record<string, number> };
const quiet = { log: () => {} };
const env = { now: () => performance.now(), setTimer: (fn: () => void, ms: number) => setTimeout(fn, ms), clearTimer: (h: unknown) => clearTimeout(h as NodeJS.Timeout), log: () => {} };
const noSource: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
const opts = (seed: number) => ({ id: 'world', name: 'Peopls Craft', seed, seedText: String(seed), cheats: false, password: null, maxPlayers: 8, viewMax: 8, clock: 'manual' as const, saveEvery: 0 });
/** A row of version 2 with a block in every chunk of the living ground. */
const EVERY: StructType = { key: 't_every_chunk', dim: 0, cell: 1, chance: 1, radius: 0, salt: 4101, y: 200, since: 2, build(w, x, y, z) { w.set(x, y, z, B.gold_block); } };
const keys = BLOCKS.map((b) => b.key), enc = new TextEncoder();

/** The chunk as a host rebuilds it for a world of version `gen`: generated ground, then the stored edits. */
function rebuild(world: WorldRecord, r: ChunkRecord, gen: number): number {
  const pal = world.palettes[r.pal], b = genChunk(world.seed, r.dim, r.cx, r.cz, gen).blocks.slice();
  if (r.enc === 1) { const f = unpackFull(r.data)!; for (let i = 0; i < b.length; i++) b[i] = keys.indexOf(pal[f[i]]); }
  else unpackSparse(r.data, (i, id) => { b[i] = keys.indexOf(pal[id]); });
  return hashBlocks(enc.encode(Array.from(b, (id) => keys[id]).join(',')));
}
async function copy(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'genv-'));
  await cp(FIX, dir, { recursive: true });
  return dir;
}

test('a server folder of the build before versions is a world of version 1, rebuilt as that build rebuilt it', async () => {
  const dir = await copy();
  try {
    const st = new DiskStorage(dir, quiet), world = (await st.open())!;
    assert.equal(world.seed, expect.seed);
    assert.equal(world.gen, undefined);
    assert.equal(genOf(world), 1);
    STRUCTS.push(EVERY);
    try {
      for (const [k, h] of Object.entries(expect.chunks)) {
        const [d, cx, cz] = k.split(',').map(Number), rec = (await st.loadChunk(d, cx, cz))!;
        assert.ok(rec, `chunk ${k} has edits`);
        assert.equal(rebuild(world, rec, genOf(world)), h, `chunk ${k} as the old build had it, with a row of version 2 in the table`);
        assert.notEqual(rebuild(world, rec, 2), h, `chunk ${k} would change under version 2`);
      }
    } finally { STRUCTS.splice(STRUCTS.indexOf(EVERY), 1); }
    await st.close();

    const host = new SimHost(env, new DiskStorage(dir, quiet), noSource, opts(1));
    await host.start();
    assert.equal(host.sim.gen, 1, 'the host runs it at version 1');
    assert.equal(host.sim.seed, expect.seed, 'and on its own seed, not the one it was started with');
    const tick = host.sim.tick;
    await host.stepManual(3);
    await host.stop();
    const back = JSON.parse(await readFile(join(dir, 'world.json'), 'utf8')) as WorldRecord;
    assert.equal(back.state.tick, tick + 3, 'the record was written back');
    assert.equal(back.gen, undefined, 'the record written back still has no version');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('a world made now is of the newest version, and keeps it', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'genv-'));
  try {
    let host = new SimHost(env, new DiskStorage(join(dir, 'w'), quiet), noSource, opts(5));
    await host.start();
    assert.equal(host.sim.gen, GEN);
    await host.save();
    await host.stop();
    assert.equal((JSON.parse(await readFile(join(dir, 'w', 'world.json'), 'utf8')) as WorldRecord).gen, GEN);
    host = new SimHost(env, new DiskStorage(join(dir, 'w'), quiet), noSource, opts(5));
    await host.start();
    assert.equal(host.sim.gen, GEN);
    await host.stop();
  } finally { await rm(dir, { recursive: true, force: true }); }
});

const FIX2 = resolve('scripts/fixtures/server-v2');
const expect2 = JSON.parse(readFileSync(join(FIX2, 'expect.json'), 'utf8')) as { seed: number; gen: number; chunks: Record<string, number> };

test('a server folder of the step 4 build is a world of version 2, rebuilt as that build rebuilt it under the version 3 code', async () => {
  assert.equal(GEN, 3, 'a new world is made with the stores of step 5 (design 0.5)');
  const dir = await mkdtemp(join(tmpdir(), 'genv2-'));
  await cp(FIX2, dir, { recursive: true });
  try {
    const st = new DiskStorage(dir, quiet), world = (await st.open())!;
    assert.equal(world.seed, expect2.seed);
    assert.equal(genOf(world), 2);
    for (const [k, h] of Object.entries(expect2.chunks)) {
      const [d, cx, cz] = k.split(',').map(Number), rec = (await st.loadChunk(d, cx, cz))!;
      assert.ok(rec, `chunk ${k} has edits`);
      assert.equal(rebuild(world, rec, genOf(world)), h, `chunk ${k} as the step 4 build had it`);
    }
    await st.close();
    const host = new SimHost(env, new DiskStorage(dir, quiet), noSource, opts(1));
    await host.start();
    assert.equal(host.sim.gen, 2, 'the host runs it at version 2');
    await host.stepManual(3);
    await host.stop();
    const back = JSON.parse(await readFile(join(dir, 'world.json'), 'utf8')) as WorldRecord;
    assert.equal(back.gen, 2, 'the record written back keeps its version');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('each version is written in a format the build before it refuses as newer: version 3 in 4, version 2 in 3, version 1 in 2', async () => {
  // what the builds before versions (964b8ee and earlier) ask of world.json, solo and on a server
  const oldServerOpens = (w: { format?: unknown }): boolean => w.format === 2;
  const oldSoloOpens = (w: { format?: unknown }): boolean => w.format === undefined || w.format === 2;
  // what the step 4 build (b3a69cf) asks of it: server/backup.ts parseWorld, src/storage/idb.ts open
  const step4ServerOpens = (w: { format?: unknown }): boolean => w.format === 2 || w.format === 3;
  const step4SoloOpens = (w: { format?: unknown }): boolean => w.format === undefined || w.format === 2 || w.format === 3;
  const dir = await mkdtemp(join(tmpdir(), 'genv-'));
  try {
    const host = new SimHost(env, new DiskStorage(join(dir, 'w'), quiet), noSource, opts(5));
    await host.start(); await host.save(); await host.stop();
    const made = JSON.parse(await readFile(join(dir, 'w', 'world.json'), 'utf8')) as WorldRecord;
    assert.equal(made.gen, 3);
    assert.ok(!oldServerOpens(made) && !oldSoloOpens(made), `a world made now is refused by a build from before versions (format ${made.format})`);
    assert.ok(!step4ServerOpens(made) && !step4SoloOpens(made), `a world made now is refused by the step 4 build (format ${made.format})`);
    assert.equal(parseWorld(JSON.stringify(made)).gen, GEN, 'and opened by this one');
    // a record of version 3 written in format 3, by a build of step 5 before the format was raised, is opened and
    // written back in format 4
    await writeFile(join(dir, 'w', 'world.json'), JSON.stringify({ ...made, format: 3 }));
    const again = new SimHost(env, new DiskStorage(join(dir, 'w'), quiet), noSource, opts(5));
    await again.start(); await again.save(); await again.stop();
    assert.equal((JSON.parse(await readFile(join(dir, 'w', 'world.json'), 'utf8')) as WorldRecord).format, 4);
    assert.throws(() => parseWorld(JSON.stringify({ ...made, format: 5 })), (e: unknown) => (e as { kind?: string }).kind === 'version');
  } finally { await rm(dir, { recursive: true, force: true }); }
  const v2 = await mkdtemp(join(tmpdir(), 'genv2-'));
  await cp(FIX2, v2, { recursive: true });
  try {
    const host = new SimHost(env, new DiskStorage(v2, quiet), noSource, opts(1));
    await host.start(); await host.stepManual(1); await host.stop();
    const back = JSON.parse(await readFile(join(v2, 'world.json'), 'utf8')) as WorldRecord;
    assert.equal(back.format, 3, 'a world of version 2 is written in format 3');
    assert.ok(step4ServerOpens(back) && !oldServerOpens(back), 'which the step 4 build opens and a build from before versions refuses');
  } finally { await rm(v2, { recursive: true, force: true }); }
  const old = await copy();
  try {
    const host = new SimHost(env, new DiskStorage(old, quiet), noSource, opts(1));
    await host.start(); await host.stepManual(1); await host.stop();
    const back = JSON.parse(await readFile(join(old, 'world.json'), 'utf8')) as WorldRecord;
    assert.ok(oldServerOpens(back), `a world of version 1 still opens in the build it was made by (format ${back.format})`);
  } finally { await rm(old, { recursive: true, force: true }); }
});

test('version 3: the chunk of a Sealed Store\'s fitted room differs from version 2 there, and the five stores stand only from version 3', () => {
  const t = STRUCTS.find((q) => q.key === 'dungeon')!;
  let n = 0;
  for (const seed of [1, 42, 20261129]) {
    const cl = new Climate(seed);
    for (let rz = -2; rz <= 2 && n < 6; rz++) for (let rx = -2; rx <= 2 && n < 6; rx++) {
      const o = structAt(t, rx, rz, seed, cl, 3), plan = storePlan('dungeon', rx, rz, seed, cl, 3);
      if (!o || !plan) continue;
      const q = plan.rooms.find((r) => r.fitted)!, cx = (q.x - 1) >> 4, cz = (q.z - 1) >> 4;
      const a = genChunk(seed, 0, cx, cz, 2), b = genChunk(seed, 0, cx, cz, 3);
      assert.notEqual(hashBlocks(a.blocks), hashBlocks(b.blocks), `seed ${seed} region ${rx},${rz}: the fitted room changes its chunk`);
      assert.equal(b.blocks[((((q.z - 1) & 15) << 4 | ((q.x - 1) & 15)) << 8) | (q.y - 1)], B.fitted_stone, 'its corner is fitted stone');
      n++;
    }
  }
  assert.ok(n >= 3, `${n} Sealed Stores`);
  for (const k of ['sea_store', 'mud_store', 'quarry_store', 'sand_store', 'air_store']) {
    const row = STRUCTS.find((q) => q.key === k)!;
    assert.equal(row.since, 3, `${k} is built from version 3`);
    assert.equal(structAt(row, 0, 0, 1, new Climate(1), 2), null, `${k} has no origin in a world of version 2`);
  }
});
