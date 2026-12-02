// Scenario old (docs/rpg/DESIGN.md 4.10): Ada throws the Wire Net at an Ulūk 10 strides off and the creature mirror shows it
// downed; Bea strikes it while it is down; Ada walks to the net and picks it up; a Kankāl struck by both, with the
// harness forced to fall (cheat `droptest`), gives each bot a harness of its own. With `--bots 1` Ada alone throws the net,
// strikes the downed Ulūk herself and is paid her own harness.
import { MOB_LIST } from '../../src/data/mobs';
import { MS_DOWN } from '../../src/data/states';
import { playerIdOf } from '../../src/sim/identity';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm, pad } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const HOWLER = MOB_LIST.findIndex((m) => m.key === 'lunar_howler'), WARDEN = MOB_LIST.findIndex((m) => m.key === 'b_warden');

export default async function old(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = ctx.bot(new Bot('Ada')), b = solo ? a : ctx.bot(new Bot('Bea')), both = solo ? [a] : [a, b];
  await Promise.all(both.map((q) => q.connect(ctx.url)));
  await Promise.all(both.map((q) => q.loaded()));
  await calm(ctx, both);
  const p = await pad(ctx, a, 12, 10), feet = p.g + 1;
  await a.cmd(`tp ${p.px + 0.5} ${feet} ${p.pz + 0.5}`); if (!solo) await b.cmd(`tp ${p.px + 2.5} ${feet} ${p.pz + 8.5}`);
  await Promise.all(both.map((q) => q.loaded()));
  await a.cmd('give flier_net 1'); await b.cmd('give iron_sword 1');
  await a.until(() => a.invc.inv.slots.some((s) => s?.k === 'flier_net'), 5000, 'the net');
  await b.until(() => b.invc.inv.slots.some((s) => s?.k === 'iron_sword'), 5000, 'the sword');
  await a.op({ o: 'sel', i: a.invc.inv.slots.findIndex((s) => s?.k === 'flier_net') });
  if (!solo) await b.op({ o: 'sel', i: b.invc.inv.slots.findIndex((s) => s?.k === 'iron_sword') });
  await a.cmd('freeze on');
  await a.wait(1200);
  await a.cmd(`spawnat lunar_howler ${p.px + 0.5} ${feet + 1} ${p.pz + 10.5}`);
  await a.until(() => a.mobs.some((m) => m.def === HOWLER), 5000, 'the Ulūk in view');
  const h = a.mobs.find((m) => m.def === HOWLER)!;
  // aimed a stride above it, for the net's fall over 10 strides; the host throws along the look it last heard
  a.lookAt(h.x, h.y + 1.3, h.z);
  await a.wait(400);
  const slot = a.invc.inv.sel;
  a.session.act({ t: 'item', seq: a.invc.nextSeq(), slot });
  await a.until(() => (a.rpg.stateOf(h.id) & MS_DOWN) !== 0, 4000, 'the Ulūk downed').catch(() => {});
  ctx.check((a.rpg.stateOf(h.id) & MS_DOWN) !== 0, 'the creature mirror shows the Ulūk downed');
  ctx.check(!a.invc.inv.slots.some((s) => s?.k === 'flier_net'), 'the net left the pack');
  if (solo) { await a.op({ o: 'sel', i: a.invc.inv.slots.findIndex((s) => s?.k === 'iron_sword') }); await a.cmd(`tp ${h.x} ${feet} ${h.z - 2.5}`); a.lookAt(h.x, h.y + 0.3, h.z); }
  const hp0 = (await ctx.mobs(0)).find((m) => m.id === h.id)?.hp ?? 0;
  b.attack(h.id);
  await b.wait(500);
  const hp1 = (await ctx.mobs(0)).find((m) => m.id === h.id)?.hp ?? 0;
  ctx.check(hp1 < hp0, `Bea strikes it while it is down (${hp0} to ${hp1})`);
  const net = (await ctx.drops(0)).find((d) => d.k === 'flier_net');
  ctx.check(!!net, 'the net lies where it fell');
  if (net) {
    await a.cmd(`tp ${net.x} ${feet} ${net.z}`);
    await a.until(() => a.invc.inv.slots.some((s) => s?.k === 'flier_net'), 6000, 'the net picked up').catch(() => {});
    ctx.check(a.invc.inv.slots.some((s) => s?.k === 'flier_net'), 'Ada picks the net up again');
  }
  await a.cmd('clearmobs');
  await a.wait(1200);

  // ---- Kankāl struck by both, the harness forced: each gets their own ----
  await a.cmd('droptest hunter_harness');
  await a.cmd('give iron_sword 1');
  await a.cmd(`tp ${p.px + 0.5} ${feet} ${p.pz + 0.5}`); if (!solo) await b.cmd(`tp ${p.px + 1.5} ${feet} ${p.pz + 0.5}`);
  await a.wait(1200);
  await a.op({ o: 'sel', i: a.invc.inv.slots.findIndex((s) => s?.k === 'iron_sword') });
  await a.cmd(`spawnat b_warden ${p.px + 0.5} ${feet} ${p.pz + 3}`);
  await a.until(() => both.every((q) => q.mobs.some((m) => m.def === WARDEN)), 5000, 'Kankāl in view');
  const w = a.mobs.find((m) => m.def === WARDEN)!;
  for (const q of both) q.attack(w.id);
  await a.wait(800);
  await a.cmd('kill');
  await a.wait(1500);
  const ida = playerIdOf(a.token)!, idb = playerIdOf(b.token)!;
  const drops = (await ctx.drops(0)).filter((d) => d.k === 'hunter_harness');
  const players = await ctx.players();
  const has = (id: string): boolean => drops.some((d) => d.owner === id) || (players.find((q) => q.id === id)?.items.hunter_harness ?? 0) > 0;
  ctx.check(has(ida) && has(idb), `each has a harness of their own (${drops.map((d) => d.owner).join(', ')})`);
  await a.cmd('droptest off');
  ctx.check(both.every((q) => !q.counts.errors.length), 'no bot was sent an error');
}
