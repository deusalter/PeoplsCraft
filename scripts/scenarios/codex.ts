// Scenario codex (plan D): what the crew knows is shared. Ada comes on a village, kills Kinva to each step of the
// bestiary and is told of each; Bram, who did none of it, has every flag as she does, and reads in Known the text of a
// found thing he carries. Cyd joins late and is welcomed with all of it. The server is stopped and started again: the
// steps and the count of kills are still there, and Ada and Bram come back to them.
import { hasText, tx } from '../../src/core/text';
import { cxFlag } from '../../src/data/codex';
import { codexModel } from '../../src/ui/models/codex';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm } from './site';

const KINVA_HABIT = 12;
const WANT = [cxFlag('site:village', 'seen'), cxFlag('gelcap', 'sight'), cxFlag('gelcap', 'kill'), cxFlag('gelcap', 'habit'), cxFlag('gelcap', 'once'), cxFlag('old:pot_crystal', 'seen')];
const has = (q: Bot): boolean => WANT.every((f) => q.flags.has(f));
const missing = (q: Bot): string => WANT.filter((f) => !q.flags.has(f)).join(' ') || 'none';

export default async function codex(ctx: Ctx): Promise<void> {
  const a = ctx.bot(new Bot('Ada')), b = ctx.bot(new Bot('Bram'));
  await Promise.all([a.connect(ctx.url), b.connect(ctx.url)]);
  await Promise.all([a.loaded(), b.loaded()]);
  await calm(ctx, [a, b]);
  ctx.check(!WANT.some((f) => a.flags.has(f) || b.flags.has(f)), 'a new world: none of the steps is open');

  // ---- Ada comes on a village: within 12 strides of its well ----
  const at = /at (-?\d+) (-?\d+) (-?\d+)/.exec(await a.cmd('locate village'));
  ctx.check(!!at, 'a village to go to');
  if (!at) return;
  const [x, y, z] = [+at[1], +at[2], +at[3]];
  ctx.check((await a.cmd(`tp ${x + 0.5} ${y + 2} ${z + 3.5}`)).length > 0, `Ada goes to the village at ${x} ${z}`);
  await a.loaded();
  // the host sends a flag to every socket in one step; each bot reads its own socket in its own time
  await Promise.all([a, b].map((q) => q.until(() => q.flags.has(cxFlag('site:village', 'seen')), 20000, 'the village seen').catch(() => {})));
  ctx.check(b.flags.has(cxFlag('site:village', 'seen')), 'Bram, far off, has the village Ada came on');
  ctx.check(a.flags.has(cxFlag('site:village', 'seen')) && [...a.flags].some((f) => f.startsWith('cx:site:village.at:')), 'with the region it was first seen in');
  await calm(ctx, [a]);

  // ---- Kinva killed beside Ada, one at a time, to each step ----
  for (let i = 0; i < KINVA_HABIT; i++) {
    ctx.check((await a.cmd('spawn gelcap')) === tx('cmd:spawned'), `Kinva ${i + 1} comes up beside Ada`);
    if (i === 0) await a.until(() => a.flags.has(cxFlag('gelcap', 'sight')), 5000, 'first sight').catch(() => {});
    await a.cmd('kill');
    // a client has five commands a second (RATE.cmd): two to a Kinva, and the rest of the second to spare
    await a.wait(450);
    if (i === 0) {
      await b.until(() => b.flags.has(cxFlag('gelcap', 'kill')), 5000, 'first kill').catch(() => {});
      ctx.check(b.flags.has(cxFlag('gelcap', 'sight')) && b.flags.has(cxFlag('gelcap', 'kill')), 'the first sight and the first kill are open for Bram too');
    }
    if (i === KINVA_HABIT - 2) ctx.check(!a.flags.has(cxFlag('gelcap', 'habit')), `no habit at ${KINVA_HABIT - 1} kills`);
  }
  await Promise.all([a, b].map((q) => q.until(() => q.flags.has(cxFlag('gelcap', 'habit')), 5000, 'many kills').catch(() => {})));
  ctx.check(a.flags.has(cxFlag('gelcap', 'habit')) && b.flags.has(cxFlag('gelcap', 'habit')), `the habit opens at ${KINVA_HABIT} kills, for both`);
  // the jelly went into the first bait: the step the Guide marks when the likeness is held
  ctx.check((await a.cmd('flag had:idol')) === tx('cmd:flag'), 'the first bait is made');
  await Promise.all([a, b].map((q) => q.until(() => q.flags.has(cxFlag('gelcap', 'once')), 5000, 'seen once').catch(() => {})));

  // ---- Bram carries a found thing and reads it ----
  ctx.check((await b.cmd('give pot_crystal 1')).startsWith('gave'), 'Bram has a Crystal Jar');
  await Promise.all([a, b].map((q) => q.until(() => q.flags.has(cxFlag('old:pot_crystal', 'seen')), 5000, 'the jar').catch(() => {})));
  const page = codexModel(b.flags), jar = page.lists[1].subjects.find((s) => s.key === 'old:pot_crystal');
  ctx.check(!!jar && jar.steps[0].text === tx('codex.seen:old:pot_crystal') && jar.steps[1].text === null, `Bram reads the jar's first step and the second is not known yet`);
  ctx.check(hasText('item.desc:pot_crystal'), 'the jar has its description');
  const kinva = page.lists[0].subjects.find((s) => s.key === 'gelcap');
  ctx.check(!!kinva && kinva.steps.every((s) => s.text !== null), 'every step of Kinva reads in Known');
  ctx.check(has(a) && has(b), `both have every step (Ada missing: ${missing(a)}; Bram missing: ${missing(b)})`);
  const sh = await ctx.shared();
  ctx.check(WANT.every((f) => sh.flags.includes(f)), 'the host holds them as the world\'s flags');

  // ---- Cyd joins late ----
  const c = ctx.bot(new Bot('Cyd'));
  await c.connect(ctx.url); await c.loaded();
  ctx.check(has(c), `Cyd is welcomed with every step (missing: ${missing(c)})`);
  c.bye();

  // ---- a server restart ----
  const w0 = [a.counts.welcomes, b.counts.welcomes];
  const rc = await ctx.restart({ samePort: true, downMs: 1500 });
  ctx.check(rc === 0, `the server stopped and started again (${rc})`);
  const s2 = await ctx.shared();
  ctx.check(WANT.every((f) => s2.flags.includes(f)), 'the restarted host has every step');
  await Promise.all([a.until(() => a.counts.welcomes > w0[0], 30000, 'Ada back'), b.until(() => b.counts.welcomes > w0[1], 30000, 'Bram back')]);
  await Promise.all([a.loaded(), b.loaded()]);
  ctx.check(has(a) && has(b), `Ada and Bram come back to every step (Ada missing: ${missing(a)}; Bram missing: ${missing(b)})`);
  // the count was saved with the world: the habit does not open again, and one more kill counts on from 12
  await calm(ctx, [a]);
  await a.cmd('spawn gelcap'); await a.cmd('kill'); await a.wait(300);
  const s3 = await ctx.shared();
  ctx.check(s3.kills?.gelcap === KINVA_HABIT + 1, `the count of Kinva went on from ${KINVA_HABIT} (${s3.kills?.gelcap})`);
}
