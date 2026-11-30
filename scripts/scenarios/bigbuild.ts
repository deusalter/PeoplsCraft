// Scenario bigbuild (R9 of 12): one bot places a very large build, block by block through `edit` as a page does, while
// every 10 s one row goes to out/bigbuild.csv: the host's step times since the row before, its memory, its commits (how
// long the last took, and the most any held the thread gathering its records), and the blocks placed so far. The build is
// a grid of towers 9 x 9 wide: the bot fills the layer round its feet, jumps and sets the block under them, and goes on
// up; at the top it is sent to the foot of the next tower.
//
//   npm run scenario -- bigbuild [--blocks 200000] [--csv out/bigbuild.csv]
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { quantilesOf } from '../../src/sim/phases';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { fills, held } from './arena';
import { tx } from '../../src/core/text';

const VIEW = 12, SAMPLE_MS = 10000, BLOCK = 'dirt';
/** Half a tower's width: every cell of a layer is within the page's reach (5) of an eye standing in the middle. */
const R = 4, PITCH = 2 * R + 2, GRID = 5, TOP = 246;
/** Placements a burst, and the ms between bursts: 50 a second, under the 60 of the `seq` bucket (4.1). */
const BURST = 5, BURST_MS = 100;

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const mb = (b: number): number => Math.round(b / 1048576 * 10) / 10;
const f3 = (v: number): string => (Math.round(v * 1000) / 1000).toString();

export default async function bigbuild(ctx: Ctx): Promise<void> {
  const want = Math.floor(Number(flag(ctx.args, '--blocks', '200000'))), csv = resolve(flag(ctx.args, '--csv', 'out/bigbuild.csv'));
  if (!(want >= 1)) throw new Error('--blocks takes a whole number above 0');
  const q = ctx.bot(new Bot('Ada'));
  q.view = VIEW;
  await q.connect(ctx.url, undefined, VIEW);
  await q.loaded(120000);
  const ox = Math.floor(q.body.x), oz = Math.floor(q.body.z), g = Math.round(q.body.y) - 1;
  if (g + 1 >= TOP) throw new Error(`no height to build on at ${g}`);
  for (const c of ['caps 0 0', 'clearmobs', 'time day', 'god on']) { await q.cmd(c); await q.wait(250); }
  const perTower = (TOP - g) * (2 * R + 1) ** 2;
  if (perTower * GRID * GRID < want) throw new Error(`${GRID * GRID} towers of ${perTower} hold fewer than ${want} blocks`);
  await held(ctx, ox - R, oz - R, ox + GRID * PITCH, oz + GRID * PITCH, 60000);
  ctx.log(`Ada builds ${want} blocks of ${BLOCK} in towers from y ${g + 1} to ${TOP}, ${perTower} a tower`);

  const refill = async (): Promise<void> => {
    if (q.count(BLOCK) >= 1200 && q.hotbar(BLOCK) >= 0) return;
    await q.settle(10000);
    await q.cmd(`give ${BLOCK} 1500`);
    await q.until(() => q.hotbar(BLOCK) >= 0 && q.count(BLOCK) >= 1200, 10000, 'blocks');
  };
  await refill();

  mkdirSync(dirname(csv), { recursive: true });
  writeFileSync(csv, 'tower,t_s,steps,step_p50,step_p99,step_max,rss_mb,heap_mb,skips,saves,save_ms,save_sync_max_ms,placed,rej\n');
  const rej0 = q.counts.rej, first = await ctx.stats();
  let steps = first.steps, placed = 0, refusedHere = 0, tower = 0, lost = 0, stop = false;
  const all: number[] = [], rows: { t: number; rss: number; saveMs: number }[] = [], t0 = performance.now();
  const sampler = (async () => {
    for (let next = t0 + SAMPLE_MS; !stop; next += SAMPLE_MS) {
      await sleep(Math.max(0, next - performance.now()));
      const st = await ctx.statsSince(steps), fresh = st.steps - steps, raw = (st.raw ?? []).slice(0, fresh);
      if (fresh > raw.length) lost += fresh - raw.length;
      all.push(...raw); steps = st.steps;
      const s = quantilesOf(Float64Array.from(raw).sort()), t = (performance.now() - t0) / 1000;
      rows.push({ t, rss: st.rss, saveMs: st.saveMs });
      appendFileSync(csv, [tower, t.toFixed(1), fresh, f3(s.p50), f3(s.p99), f3(s.max), mb(st.rss), mb(st.heap), st.skips - first.skips,
        st.saves, f3(st.saveMs), f3(st.saveSyncMs), placed, q.counts.rej - rej0].join(',') + '\n');
      if (rows.length % 6 === 0) ctx.log(`${t.toFixed(0)} s: ${placed} placed, step p99 ${s.p99.toFixed(2)} max ${s.max.toFixed(2)} ms, rss ${mb(st.rss)} MB, last commit ${st.saveMs.toFixed(0)} ms (thread ${st.saveSyncMs.toFixed(1)} ms at most)`);
    }
  })();

  try {
    for (; placed < want; tower++) {
      if (tower >= GRID * GRID) throw new Error('out of towers');
      const cx = ox + (tower % GRID) * PITCH, cz = oz + Math.floor(tower / GRID) * PITCH;
      await fills(ctx, q, [[cx - R, g, cz - R, cx + R, g, cz + R, 'stone'], [cx - R, g + 1, cz - R, cx + R, TOP + 3, cz + R, 'air']]);
      ctx.check((await q.cmd(`tp ${cx + 0.5} ${g + 1.01} ${cz + 0.5}`)) === tx('cmd:teleported'), `Ada goes to the foot of tower ${tower + 1}`);
      await q.until(() => q.ready && q.body.onGround && Math.abs(q.body.x - cx - 0.5) < 0.2, 10000, 'the foot of the tower');
      for (let f = g + 1; f <= TOP && placed < want; f++) {
        await q.until(() => q.body.onGround && Math.round(q.body.y) === f, 5000, `standing on layer ${f - 1}`);
        let burst = 0;
        for (let dx = -R; dx <= R && placed < want; dx++) for (let dz = -R; dz <= R && placed < want; dz++) {
          if (!dx && !dz) continue;
          if (q.put(cx + dx, f, cz + dz, BLOCK)) placed++; else refusedHere++;
          if (++burst === BURST) { burst = 0; await q.wait(BURST_MS); }
        }
        if (placed >= want) break;
        await q.wait(BURST_MS);
        await refill();
        if (f < TOP) { await q.pillar(1, BLOCK); placed++; }
      }
    }
    await q.settle(20000);
  } finally {
    stop = true;
    await sampler;
  }
  const secs = (performance.now() - t0) / 1000;
  // two commits after the last block: the one under way may have been gathered before it
  const s0 = (await ctx.stats()).saves;
  for (let i = 0; i < 180 && (await ctx.stats()).saves < s0 + 2; i++) await sleep(1000);
  const end = await ctx.stats();

  const hashes = async (): Promise<string[]> => {
    const mine = [...q.vox.chunks.values()].filter((c) => c.state === 2 && c.blocks), bad: string[] = [];
    const xs = mine.map((c) => c.cx), zs = mine.map((c) => c.cz);
    const host = await ctx.hash(q.dim, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
    for (const c of mine) { const h = q.chunkHash(c.cx, c.cz), k = `${c.cx},${c.cz}`; if (h !== host[k]) bad.push(`${k}: ${h} host ${host[k]}`); }
    return mine.length ? bad : ['no chunk'];
  };
  const unequal = await hashes();
  const w = quantilesOf(Float64Array.from(all).sort()), rej = q.counts.rej - rej0;
  const peak = Math.max(...rows.map((r) => r.rss)), commits = rows.map((r) => r.saveMs);
  ctx.log(`${placed} placed in ${secs.toFixed(0)} s on ${tower} towers (${refusedHere} the bot found it could not); rej ${rej}; host refused ${JSON.stringify(end.refused)}`);
  ctx.log(`steps ${all.length}${lost ? ` (${lost} unread)` : ''}: p50 ${w.p50.toFixed(2)} p99 ${w.p99.toFixed(2)} max ${w.max.toFixed(2)} ms; skips ${end.skips - first.skips}`);
  ctx.log(`rss peak ${mb(peak)} MB, at the end ${mb(end.rss)} MB, heap ${mb(end.heap)} MB`);
  ctx.log(`${end.saves - first.saves} commits; the last ${end.saveMs.toFixed(1)} ms; the most the rows saw ${Math.max(...commits, end.saveMs).toFixed(1)} ms; at most ${end.saveSyncMs.toFixed(1)} ms holding the thread`);
  ctx.check(placed >= want && rej === 0, `${placed} blocks placed with ${rej} rej`);
  ctx.check(!unequal.length, `the bot's chunks hash as the host's${unequal.length ? ': ' + unequal.slice(0, 6).join('; ') : ''}`);
}
