// Scenario turn (plan F): the two changes of the world, at boss:3 and boss:8, set by the cheat on a harness server and
// seen by a crew of two, with a third who joins after each flag. Before boss:3 the dark night is a night like another;
// after it the moon event falls on it, the deep kind's flier is undone at dawn, and the first dawn after it opens
// `eight.loss` of Kankāl for everyone. After boss:8 the gnawer comes with a raid, and the dawn that ends the eighth night
// from the kill opens `eight.loss` of Nihān. Every change is read from the shared flags and state, the same for each.
import { cxFlag } from '../../src/data/codex';
import { DARK_MOON_DAY } from '../../src/sim/clock';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';

/** The `time` command sets the clock to the start of the current day plus its number. */
const dayOf = (clock: number): number => Math.floor(clock);

export default async function turn(ctx: Ctx): Promise<void> {
  const a = ctx.bot(new Bot('Ada')), b = ctx.bot(new Bot('Bram'));
  await Promise.all([a.connect(ctx.url), b.connect(ctx.url)]);
  await Promise.all([a.loaded(), b.loaded()]);
  for (const q of [a, b]) { await q.cmd('god on'); await q.cmd('caps 0 0'); await q.wait(250); }
  await a.cmd('clearmobs');
  const both = (f: string, ms = 8000): Promise<unknown> => Promise.all([a, b].map((q) => q.until(() => q.flags.has(f), ms, f).catch(() => {})));
  /** Set the clock to `t` of the next day whose number modulo 8 is `m`, at least one day on. */
  const goTo = async (m: number, t: number): Promise<number> => {
    const d = dayOf((await ctx.shared()).clock), on = ((m - d) % 8 + 8) % 8 || 8;
    await a.cmd(`time ${on + t}`); await a.wait(400);
    return d + on;
  };

  // ---- before the turn: a dark night is a night like another ----
  await goTo(DARK_MOON_DAY, 0.6);
  await a.wait(1500);
  ctx.check((await ctx.shared()).event.a !== 'moon', 'without boss:3 the dark night brings no moon event');

  // ---- boss:3 ----
  ctx.check((await a.cmd('flag boss:3')).length > 0, 'Kankāl is dead (boss:3 by the cheat)');
  await both('boss:3');
  ctx.check(a.flags.has('boss:3') && b.flags.has('boss:3'), 'both have the flag');
  const dark = await goTo(DARK_MOON_DAY, 0.6);
  let s = await ctx.shared();
  for (let i = 0; i < 20 && s.event.a !== 'moon'; i++) { await a.wait(250); s = await ctx.shared(); }
  ctx.check(s.event.a === 'moon' && dayOf(s.clock) % 8 === DARK_MOON_DAY, `the dark night is the moon's now (day ${dayOf(s.clock)}, event ${s.event.a})`);
  ctx.check(!a.flags.has(cxFlag('b_warden', 'loss')), 'the loss of Kankāl is not known before the dawn');

  // the deep kind's flier is up by night and undone by the sun at dawn
  ctx.check((await a.cmd('spawn lunar_howler')).length > 0, 'an Ulūk comes up by Ada');
  await a.wait(1500);
  const up = (await ctx.mobs(0)).filter((m) => m.key === 'lunar_howler').length;
  // the moon brings its own up as well, past the cap the crew set, since the dark night presses harder
  ctx.check(up >= 1, `it is up by night, with any the moon brought (${up})`);

  // Cyd joins in the dark night: the flag is there for him
  const c = ctx.bot(new Bot('Cyd'));
  await c.connect(ctx.url); await c.loaded();
  ctx.check(c.flags.has('boss:3'), 'Cyd, joining late, has boss:3');

  // ---- the first dawn after the first dark night ----
  await a.cmd('time 1.25');
  const dawn = dayOf((await ctx.shared()).clock);
  ctx.check(dawn === dark + 1, `the clock is at the next day's morning (${dawn})`);
  await Promise.all([a, b, c].map((q) => q.until(() => q.flags.has(cxFlag('b_warden', 'loss')), 8000, 'the loss').catch(() => {})));
  ctx.check([a, b, c].every((q) => q.flags.has(cxFlag('b_warden', 'loss'))), 'the loss of Kankāl opens at that dawn, for all three');
  ctx.check((await ctx.shared()).event.a !== 'moon', 'the moon event ends at dawn');
  let left = 1;
  for (let i = 0; i < 60 && left; i++) { await a.wait(500); left = (await ctx.mobs(0)).filter((m) => m.key === 'lunar_howler').length; }
  ctx.check(left === 0, 'the sun undid the flier');
  c.bye();
  await a.wait(300);

  // ---- boss:8 ----
  const kill = dayOf((await ctx.shared()).clock);
  ctx.check((await a.cmd(`flag bossday:8:${kill}`)).length > 0 && (await a.cmd('flag boss:8')).length > 0, `Nihān is dead (boss:8 and its day ${kill} by the cheat)`);
  await both('boss:8');
  ctx.check(b.flags.has('boss:8') && b.flags.has(`bossday:8:${kill}`), 'Bram has the flag and the day of the kill');
  // a raid at night: the gnawer comes with it now
  await a.cmd('time 0.6'); await a.wait(300);
  ctx.check((await a.cmd('event raid')).length > 0, 'a raid begins');
  let gnaw = 0;
  for (let i = 0; i < 120 && !gnaw; i++) {
    await a.wait(500);
    const ms = await ctx.mobs(0);
    gnaw = ms.filter((m) => m.key === 'stonegnawer').length;
    if (!gnaw && ms.length >= 8 && i % 6 === 5) await a.cmd('kill');
  }
  ctx.check(gnaw > 0, 'a Silahādak comes up with the raid');
  await a.cmd('kill'); await a.wait(300);

  // the eighth night from the kill: nothing before its dawn
  await a.cmd(`time ${kill + 7.9 - dayOf((await ctx.shared()).clock)}`);
  await a.wait(2500);
  ctx.check(!a.flags.has(cxFlag('b_sovereign', 'loss')), 'the loss of Nihān is not known on the eighth night');
  await a.cmd('time 1.2');
  const d8 = dayOf((await ctx.shared()).clock);
  ctx.check(d8 === kill + 8, `the dawn after the eighth night (day ${d8})`);
  const e = ctx.bot(new Bot('Eda'));
  await e.connect(ctx.url); await e.loaded();
  await Promise.all([a, b, e].map((q) => q.until(() => q.flags.has(cxFlag('b_sovereign', 'loss')), 8000, 'the loss').catch(() => {})));
  ctx.check([a, b, e].every((q) => q.flags.has(cxFlag('b_sovereign', 'loss'))), 'the loss of Nihān opens at that dawn, for the crew and one who joined after it');
  ctx.check(e.flags.has('boss:8'), 'Eda, joining late, has boss:8: her client draws the base broken from it');
}
