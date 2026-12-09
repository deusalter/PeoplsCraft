// A crash loop (README's unit: Restart=on-failure after exit 2, each run saving once and backing up at its first commit
// and at close) must not rotate away the backups from before it: backups taken within minutes of an older one go first.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { listBackups } from '../../server/backup';
import { DiskStorage } from '../../server/diskstorage';
import type { WorldRecord } from '../../src/sim/storage';

const world = (tick: number): WorldRecord => ({
  format: 2, id: 'w', name: 'W', seed: 1, seedText: '1', created: 0, played: tick, owner: null, palettes: [['air', 'stone']], names: {},
  state: { tick } as unknown as WorldRecord['state'],
});
async function ticks(dir: string): Promise<number[]> {
  const l: number[] = [];
  for (const b of await listBackups(dir)) l.push(JSON.parse(await readFile(join(dir, 'backups', b, 'world.json'), 'utf8')).state.tick);
  return l;
}
/** Twelve healthy backups half an hour apart, the timer stood in for by backup(); then `runs` crash-loop runs. */
async function loop(runs: number): Promise<number[]> {
  const dir = await mkdtemp(join(tmpdir(), 'crashloop-'));
  try {
    let t = Date.UTC(2026, 11, 1, 8, 0, 0);
    const now = () => t;
    let st = new DiskStorage(dir, { log: () => {}, now });
    await st.open();
    for (let i = 1; i <= 12; i++) { t += 1_800_000; await st.commit({ world: world(i), players: [], chunks: [] }); await st.backup(); }
    await st.close();
    assert.deepEqual(await ticks(dir), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], 'half-hour backups rotate as before');
    // tick 100 is the world with the faulting state; each run saves once and exits 2, and is restarted 5 s later
    for (let run = 0; run < runs; run++) {
      t += 6000;
      st = new DiskStorage(dir, { log: () => {}, now });
      await st.open();
      await st.commit({ world: world(100), players: [], chunks: [] });
      await st.close();
    }
    return await ticks(dir);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

test('seven crash-loop restarts keep the backups from before the fault', async () => {
  const l = await loop(7);
  assert.equal(l.length, 12, 'still twelve: ' + l);
  assert.equal(l[0], 100, 'the newest is the last run\'s');
  assert.deepEqual(l.filter((k) => k < 100), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2], 'all but the oldest healthy backup survive: ' + l);
});

test('twelve minutes of crash loop still leave the last healthy backup and most of the history', async () => {
  const l = await loop(120);
  assert.equal(l.length, 12, 'still twelve: ' + l);
  assert.equal(l[0], 100);
  const good = l.filter((k) => k < 100);
  assert.ok(good.includes(12) && good.length >= 9, 'healthy backups left: ' + l);
});
