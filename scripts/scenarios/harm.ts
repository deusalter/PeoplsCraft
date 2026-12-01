// Scenario harm (docs/rpg/DESIGN.md 2.12, part 1's half): kinds of harm and matter reach the players. Ada holds an iron sword,
// Bea an iron pick; each strikes a stonegnawer once, and the numbers each bot is shown say Bea's blow went in more than twice
// as far as Ada's, Ada's in the colour of a turned blow. Then an Angār's ember sets Ada burning, her own `stats` says so,
// and stepping into water puts it out. Part 2 adds the spore half.
import { FLOAT_TURNED, FLOAT_YIELDS } from '../../src/data/harm';
import { MOB_LIST } from '../../src/data/mobs';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { fills } from './arena';
import { calm, pad } from './site';

const GNAWER = MOB_LIST.findIndex((m) => m.key === 'stonegnawer'), WISP = MOB_LIST.findIndex((m) => m.key === 'cinder_wisp');
const CRIT = '#ffd34a';

export default async function harm(ctx: Ctx): Promise<void> {
  const a = ctx.bot(new Bot('Ada')), b = ctx.bot(new Bot('Bea'));
  await Promise.all([a.connect(ctx.url), b.connect(ctx.url)]);
  await Promise.all([a.loaded(), b.loaded()]);
  await calm(ctx, [a, b]);
  const p = await pad(ctx, a, 10, 8), feet = p.g + 1;
  await b.cmd(`tp ${p.px + 3.5} ${feet} ${p.pz + 0.5}`); await a.cmd(`tp ${p.px - 2.5} ${feet} ${p.pz + 0.5}`);
  await Promise.all([a.loaded(), b.loaded()]);
  await a.cmd('give iron_sword 1'); await b.cmd('give iron_pickaxe 1');
  await a.until(() => a.invc.inv.slots.some((s) => s?.k === 'iron_sword'), 5000, 'the sword');
  await b.until(() => b.invc.inv.slots.some((s) => s?.k === 'iron_pickaxe'), 5000, 'the pick');
  await a.op({ o: 'sel', i: a.invc.inv.slots.findIndex((s) => s?.k === 'iron_sword') });
  await b.op({ o: 'sel', i: b.invc.inv.slots.findIndex((s) => s?.k === 'iron_pickaxe') });
  await a.cmd('freeze on');

  // ---- one blow each on a stonegnawer between them; a crit would hide the colour, so one is struck again ----
  let ada: Bot['floaters'][number] | null = null, bea: Bot['floaters'][number] | null = null;
  for (let tryN = 0; tryN < 4 && !(ada && bea && ada.color !== CRIT && bea.color !== CRIT); tryN++) {
    await a.cmd('clearmobs');
    ctx.check((await a.cmd(`spawnat stonegnawer ${p.px + 0.5} ${feet} ${p.pz + 0.5}`)).length > 0, `a stonegnawer between them (try ${tryN + 1})`);
    await a.until(() => a.mobs.some((m) => m.def === GNAWER) && b.mobs.some((m) => m.def === GNAWER), 5000, 'the gnawer in view');
    const id = a.mobs.find((m) => m.def === GNAWER)!.id;
    const fa = a.floaters.length;
    a.attack(id);
    await a.until(() => a.floaters.length > fa, 5000, 'Ada\'s number');
    ada = a.floaters[fa];
    await b.wait(600);
    const fb = b.floaters.length;
    b.attack(id);
    await b.until(() => b.floaters.length > fb, 5000, 'Bea\'s number');
    bea = b.floaters[b.floaters.length - 1];
  }
  ctx.check(!!ada && !!bea, `both blows landed: Ada ${ada?.text} ${ada?.color}, Bea ${bea?.text} ${bea?.color}`);
  if (!ada || !bea) return;
  ctx.check(Number(bea.text) > 2 * Number(ada.text), `the pick went in more than twice as far as the sword (${bea.text} against ${ada.text})`);
  ctx.check(ada.color === FLOAT_TURNED && !ada.big, `Ada's number is in the turned colour (${ada.color})`);
  ctx.check(bea.color === FLOAT_YIELDS && bea.big, `Bea's number is in the colour of a blow that goes in (${bea.color})`);
  await a.cmd('clearmobs');

  // ---- an ember sets Ada burning; water puts it out ----
  // a client has five commands a second (RATE.cmd): the rest of this second is let go by
  await a.wait(1200);
  await a.cmd('god off'); await a.cmd('heal'); await a.cmd('freeze off');
  await a.wait(1200);
  let burning = false;
  for (let tryN = 0; tryN < 3 && !burning; tryN++) {
    await a.cmd(`spawnat cinder_wisp ${p.px - 2.5} ${feet + 4} ${p.pz + 6.5}`);
    try { await a.until(() => a.ps.some((s) => s[0] === 'burn'), 20000, 'Ada burning'); burning = true; } catch { /* the wisp missed; another comes */ }
    await a.cmd('clearmobs');
    await a.wait(600);
  }
  ctx.check(burning, `an ember sets Ada burning, and her stats say so (${JSON.stringify(a.ps)})`);
  const host = (await ctx.players()).find((q) => q.name === 'Ada')!;
  ctx.check(host.ps.some((s) => s[0] === 'burn') || !burning, 'the host has her burning too');
  await a.cmd('god on');
  await a.wait(1200);
  await fills(ctx, a, [[p.px + 6, p.g - 1, p.pz - 2, p.px + 8, p.g, p.pz, 'water']]);
  await a.wait(300);
  await a.cmd(`tp ${p.px + 7.5} ${p.g - 0.9} ${p.pz - 0.5}`);
  const t0 = performance.now();
  await a.until(() => !a.ps.some((s) => s[0] === 'burn'), 3000, 'the burning put out').catch(() => {});
  const took = performance.now() - t0;
  ctx.check(!a.ps.some((s) => s[0] === 'burn'), `in the water the burning ends (${took.toFixed(0)} ms after the step in)`);
  ctx.check(!a.ps.some((s) => s[0] === 'burn') && took < 1200, 'within a moment of stepping in (0.2 s of the host, and the trip there and back)');
  ctx.check(!a.counts.errors.length && !b.counts.errors.length, 'no bot was sent an error');
}
