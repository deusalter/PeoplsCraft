// Scenario sites (plan A.1, the first rule of the plan): a site is built from the seed and the climate alone, so the
// host and every client hold the same cells and nothing about it goes on the wire. Ada and Bram stand at the origin
// of five rows of different kinds, the first five of ROWS that `locate` finds, and the nine chunks round each hash
// the same on both bots and on the host.
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm, sameWorld } from './site';

const ROWS = ['village', 'fold', 'fire_ring', 'shaft', 'arena1', 'prints', 'crossing', 'column', 'pan', 'quarry', 'ruin', 'arena2'];
/** A client has five commands a second (RATE.cmd). */
const PACE = 250;

export default async function sites(ctx: Ctx): Promise<void> {
  const a = ctx.bot(new Bot('Ada')), b = ctx.bot(new Bot('Bram'));
  await Promise.all([a.connect(ctx.url), b.connect(ctx.url)]);
  await Promise.all([a.loaded(), b.loaded()]);
  await calm(ctx, [a, b]);
  let done = 0;
  for (const key of ROWS) {
    if (done === 5) break;
    const at = /at (-?\d+) (-?\d+) (-?\d+)/.exec(await a.cmd(`locate ${key}`));
    await a.wait(PACE);
    if (!at) { ctx.log(`no ${key} within reach of locate`); continue; }
    const [x, y, z] = [+at[1], +at[2], +at[3]], cx = x >> 4, cz = z >> 4;
    for (const q of [a, b]) await q.cmd(`tp ${x + 0.5} ${y + 8} ${z + 0.5}`);
    await a.wait(PACE);
    await Promise.all([a.loaded(), b.loaded()]);
    await Promise.all([a, b].map((q) => q.until(() => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (q.chunkHash(cx + i, cz + j) === null) return false;
      return true;
    }, 20000, 'the nine chunks').catch(() => {})));
    // the host builds the chunks round a player in its own steps
    for (let t = 0; t < 40 && Object.values(await ctx.hash(0, cx - 1, cz - 1, cx + 1, cz + 1)).includes('-'); t++) await a.wait(250);
    ctx.check((await sameWorld(ctx, [a, b], 0, x, z)) === 9, `${key} at ${x} ${y} ${z}: the nine chunks round it hash the same on Ada, Bram and the host`);
    done++;
  }
  ctx.check(done === 5, `five rows found (${done})`);
}
