// Scenario rework (docs/rpg/DESIGN.md 3.10): Ada builds a Maruhar Bench and works an Antar sword with a second bar; Bea at
// the same bench works a Jalit helm with a crystal; both see the workings fall 12, 11, 10; each piece's setting is the
// host's; after a restart the bench keeps 10; a Dull iron sword left in a chest low down for a round of the moon comes
// out plain, with the toast. With `--bots 1` Ada alone does both workings and opens the chest herself.
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import type { S2COf } from '../../src/net/protocol';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm, pad } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
let lastLay = '';
/** Move the first stack of `key` in the pack into slot `j` of the open box. */
async function lay(q: Bot, key: string, j: number): Promise<boolean> {
  const i = q.invc.inv.slots.findIndex((s) => s?.k === key);
  if (i < 0) { lastLay = `${q.name}: no ${key}`; return false; }
  const up = await q.op({ o: 'click', v: [0, i], r: false, e: key }), down = up && (await q.op({ o: 'click', v: [4, j], r: false, e: '' }));
  lastLay = `${q.name} ${key}: up ${up} down ${down} box ${q.invc.box?.kind ?? 'none'}`;
  return down;
}
const benchU = (q: Bot): number => { const b = q.invc.box; return b && b.kind === 'bench' ? b.u : -1; };

export default async function rework(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = ctx.bot(new Bot('Ada')), b = solo ? a : ctx.bot(new Bot('Bea')), both = solo ? [a] : [a, b];
  await Promise.all(both.map((q) => q.connect(ctx.url)));
  await Promise.all(both.map((q) => q.loaded()));
  await calm(ctx, both);
  await a.cmd('flag boss:2');
  const p = await pad(ctx, a, 8, 6), feet = p.g + 1, bx = p.px + 2, bz = p.pz;
  if (!solo) { await b.cmd(`tp ${p.px - 1.5} ${feet} ${p.pz + 1.5}`); await b.loaded(); }
  await a.cmd('give bench2 1'); await a.cmd('give umbrite_sword 1'); await a.cmd('give umbrite_bar 2');
  await a.wait(1200);
  await a.cmd('give coal 2'); await b.cmd('give cinder_melee_0 1'); await b.cmd('give cinder_bar 2'); await b.cmd('give coal 1');
  await b.wait(1200);
  await b.cmd('give mana_crystal 1');
  await b.until(() => ['cinder_melee_0', 'cinder_bar', 'coal', 'mana_crystal'].every((k) => b.invc.inv.slots.some((q) => q?.k === k)), 5000, 'Bea\'s things');
  await a.until(() => a.invc.inv.slots.some((s) => s?.k === 'bench2'), 5000, 'the bench item');
  await a.place(bx, feet, bz, 'bench2');
  await a.until(() => a.vox.getBlock(bx, feet, bz) === B.bench2, 5000, 'the bench placed');
  await a.use(bx, feet, bz);
  await a.until(() => benchU(a) === 12, 5000, 'Ada\'s bench window').catch(() => {});
  ctx.check(benchU(a) === 12, `the new bench has 12 workings (${benchU(a)})`);
  ctx.check(await lay(a, 'umbrite_sword', 0) && await lay(a, 'umbrite_bar', 1) && await lay(a, 'coal', 2), 'Ada lays the sword, the bars and the coal');
  // the second bar of the same metal, the quench
  await a.cmd('give umbrite_bar 1');
  await a.until(() => a.invc.inv.slots.some((s) => s?.k === 'umbrite_bar'), 5000, 'the second bar');
  ctx.check(await lay(a, 'umbrite_bar', 3), `Ada lays a second bar as the quench (${lastLay})`);
  ctx.check(await a.op({ o: 'work' }), 'Ada works it');
  await a.until(() => benchU(a) === 11, 5000, 'eleven left').catch(() => {});
  ctx.check(benchU(a) === 11, `11 left (${benchU(a)})`);
  // the sword back into the pack, its setting the host's
  const sw = a.invc.box && a.invc.box.kind === 'bench' ? a.invc.box.s[0] : null, hs = (await ctx.ent(0, bx, feet, bz))?.data.s[0];
  ctx.check(!!sw && sw.k === 'umbrite_sword', 'the sword lies worked in the bench');
  ctx.check(!!sw && !!hs && sw.m === hs.m, `Ada's sword carries the setting the host drew (${sw?.m ?? 'plain'}, host ${hs?.m ?? 'plain'})`);
  ctx.check(!a.invc.box || a.invc.box.kind !== 'bench' || a.invc.box.s[3] === null, 'the quench was spent');
  // the sword and what is left of Ada's bars and coal back into her pack
  for (let i = 0; i < 4; i++) { const it = a.invc.box && a.invc.box.kind === 'bench' ? a.invc.box.s[i] : null; if (it) await a.op({ o: 'quick', v: [4, i], e: it.k }); }
  if (!solo) await b.use(bx, feet, bz);
  await b.until(() => benchU(b) === 11, 5000, 'Bea\'s bench window').catch(() => {});
  ctx.check(await lay(b, 'cinder_melee_0', 0) && await lay(b, 'cinder_bar', 1) && await lay(b, 'coal', 2) && await lay(b, 'mana_crystal', 3), `Bea lays the helm, the bar, the coal and a crystal (${lastLay})`);
  ctx.check(await b.op({ o: 'work' }), 'Bea works it');
  await b.until(() => benchU(b) === 10, 5000, 'ten left').catch(() => {});
  ctx.check(benchU(b) === 10, `10 left (${benchU(b)})`);
  await a.until(() => benchU(a) === 10, 5000, 'Ada sees ten').catch(() => {});
  ctx.check(benchU(a) === 10, `Ada, at the same bench, sees 10 (${benchU(a)})`);
  const host = await ctx.ent(0, bx, feet, bz), helm = b.invc.box && b.invc.box.kind === 'bench' ? b.invc.box.s[0] : null;
  ctx.check(host?.kind === 'bench' && host.data.u === 10, `the host's bench has 10 (${host?.data.u})`);
  ctx.check(!!helm && helm.k === 'cinder_melee_0' && helm.m === host?.data.s[0]?.m, `Bea's helm carries the setting the host drew (${helm?.m ?? 'plain'})`);
  await b.wait(3500);
  const w0 = both.map((q) => q.counts.welcomes);
  await ctx.restart({ samePort: true, downMs: 500 });
  // the bots come back by themselves
  await Promise.all(both.map((q, i) => q.until(() => q.counts.welcomes > w0[i], 20000, `${q.name} back`)));
  await Promise.all(both.map((q) => q.loaded()));
  const after = await ctx.ent(0, bx, feet, bz);
  ctx.check(after?.kind === 'bench' && after.data.u === 10, `after the restart the bench keeps 10 (${after?.data.u})`);

  // ---- a plain sword left a round of the moon in a chest low down ----
  const a2 = a, b2 = b;
  const toasts: string[] = [];
  b2.on('fx', (m: S2COf<'fx'>) => { for (const e of m.l) if (e[0] === 't') toasts.push(String(e[1])); });
  const low = 10;
  await a2.cmd(`fill ${p.px - 4} ${low - 1} ${p.pz + 3} ${p.px - 2} ${low - 1} ${p.pz + 5} stone`);
  await a2.cmd(`fill ${p.px - 4} ${low} ${p.pz + 3} ${p.px - 2} ${low + 2} ${p.pz + 5} air`);
  await a2.cmd(`tp ${p.px - 2.5} ${low} ${p.pz + 3.5}`); if (!solo) await b2.cmd(`tp ${p.px - 3.5} ${low} ${p.pz + 3.5}`);
  await Promise.all(both.map((q) => q.loaded()));
  await a2.cmd('give chest 1'); await a2.cmd('give iron_sword 1 dull');
  await a2.wait(1200);
  await a2.place(p.px - 3, low, p.pz + 5, 'chest');
  await a2.use(p.px - 3, low, p.pz + 5);
  await a2.until(() => a2.invc.box?.kind === 'chest', 5000, 'the chest open');
  ctx.check(a2.invc.inv.slots.some((s) => s?.k === 'iron_sword' && s.m === 'dull'), 'Ada has a Dull iron sword');
  ctx.check(await lay(a2, 'iron_sword', 0), 'Ada leaves it in the chest');
  // `time n` sets the clock to this day plus n
  await a2.cmd('time 9.3');
  // the chest shut, then opened again a round of the moon later
  if (solo) { await a2.op({ o: 'close' }); await a2.until(() => !a2.invc.box, 3000, 'the chest shut'); }
  await b2.use(p.px - 3, low, p.pz + 5);
  await b2.until(() => b2.invc.box?.kind === 'chest', 5000, 'Bea opens it');
  const s0 = b2.invc.box && b2.invc.box.kind === 'chest' ? b2.invc.box.s[0] : null;
  ctx.check(!!s0 && s0.k === 'iron_sword', 'the sword is there');
  ctx.check(!!s0 && !s0.m, `the Dull sword has settled to plain (${s0?.m ?? 'plain'})`);
  await b2.until(() => toasts.includes(tx('toast:settled')), 3000, 'the toast').catch(() => {});
  ctx.check(toasts.includes(tx('toast:settled')), 'Bea is told the gear has settled');
}
