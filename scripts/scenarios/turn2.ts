// Scenario turn2 (docs/rpg/DESIGN.md 7.10): the turn. Ada and Bea (with `--bots 1`, Ada alone); flags to boss:4; a
// townsperson housed and a hollow gate 30 strides from Ada's bed; at night sporelings come up near the frame; both cross to
// the hollow before dusk, and at dusk the night is unsupplied and the householders' standing falls; they come back; flags
// to boss:7; on the dark night a forced raid runs and the deep kind comes up during it.
import { B } from '../../src/data/blocks';
import { DARK_MOON_DAY } from '../../src/sim/clock';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { fills } from './arena';
import { calm, pad, setGate } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const day = (clock: number): number => Math.floor(clock);
/** Commands a bot sends are kept under the host's 5 a second. */
export function paced(q: Bot): Bot { const cmd = q.cmd.bind(q); q.cmd = async (t, ms) => { const r = await cmd(t, ms); await q.wait(230); return r; }; return q; }

/** A closed stone room round a guest bed at (x, g + 1, z - 1), its door on the east; resolves once a townsperson whose
 *  flag is `npc` moved in. */
export async function room(ctx: Ctx, a: Bot, x: number, g: number, z: number, npc: string): Promise<boolean> {
  await fills(ctx, a, [[x - 3, g + 1, z - 3, x + 3, g + 5, z + 3, 'stone'], [x - 2, g + 1, z - 2, x + 2, g + 3, z + 2, 'air'], [x + 3, g + 1, z, x + 3, g + 1, z, 'door_x'], [x + 3, g + 2, z, x + 3, g + 2, z, 'door_x'], [x - 2, g + 3, z - 2, x - 2, g + 3, z - 2, 'torch']]);
  await a.cmd(`tp ${x + 0.5} ${g + 1} ${z + 1.5}`);
  await a.cmd('give guest_bed 1');
  await a.until(() => a.count('guest_bed') > 0, 5000, 'the guest bed');
  if (a.hotbar('guest_bed') < 0) await a.op({ o: 'hotkey', v: [0, a.invc.inv.slots.findIndex((s) => s?.k === 'guest_bed')], i: 7, e: 'guest_bed' });
  await a.op({ o: 'sel', i: a.hotbar('guest_bed') });
  await a.place(x, g + 1, z - 1, 'guest_bed');
  await a.until(() => a.flags.has(npc), 25000, npc).catch(() => {});
  return a.flags.has(npc);
}

export default async function turn2(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = paced(ctx.bot(new Bot('Ada'))), b = solo ? a : paced(ctx.bot(new Bot('Bea'))), crew = solo ? [a] : [a, b];
  await Promise.all(crew.map((q) => q.connect(ctx.url)));
  await Promise.all(crew.map((q) => q.loaded()));
  await calm(ctx, crew);
  for (const n of [1, 2, 3, 4]) await a.cmd(`flag boss:${n}`);
  await a.until(() => a.flags.has('boss:4'), 5000, 'boss:4');
  ctx.check(crew.every((q) => q.flags.has('boss:4')), 'the crew has the flags to boss:4');

  // ---- a bed, a housed townsperson beside it, and a hollow gate 30 strides off ----
  const p = await pad(ctx, a, 10, 10), x = p.px, z = p.pz, g = p.g;
  ctx.check(await room(ctx, a, x - 4, g, z, 'npc:wayfinder'), 'Desik moved into the guest bed');
  await a.cmd(`tp ${x + 6.5} ${g + 1} ${z + 6.5}`);
  await a.cmd('give bedroll 1');
  await a.until(() => a.count('bedroll') > 0, 5000, 'the bedroll');
  if (a.hotbar('bedroll') < 0) await a.op({ o: 'hotkey', v: [0, a.invc.inv.slots.findIndex((s) => s?.k === 'bedroll')], i: 6, e: 'bedroll' });
  await a.op({ o: 'sel', i: a.hotbar('bedroll') });
  await a.place(x + 6, g + 1, z + 8, 'bedroll');
  await a.use(x + 6, g + 1, z + 8);
  await a.wait(500);
  const me = (await ctx.players()).find((q) => q.name === 'Ada');
  ctx.check(!!me?.bed, `Ada's bed is set (${me?.bed?.join(' ')})`);
  const gx = x + 36;
  await a.cmd(`tp ${gx + 0.5} ${g + 12} ${z + 8.5}`);
  await a.loaded();
  const gp = await pad(ctx, a, 4, 8, { px: gx, pz: z + 8, g });
  await a.cmd(`tp ${gx + 0.5} ${g + 1} ${gp.pz - 2.5}`);
  await setGate(ctx, a, 'hollow_gate_kit', gx, g + 1, gp.pz, true);
  await a.until(() => a.vox.getBlock(gx, g + 2, gp.pz) === B.hollow_portal, 5000, 'the gate').catch(() => {});
  // a gate set with a kit is in no registry: the host finds it by its sheet
  const gate = a.vox.getBlock(gx, g + 2, gp.pz) === B.hollow_portal ? { x: gx, z: gp.pz } : null;
  ctx.check(!!gate && Math.abs(Math.hypot(gate.x - (x + 6), gate.z - (z + 8)) - 30) < 1, 'a hollow gate 30 strides from the bed');

  // ---- at night the hollow kinds come up near the frame ----
  // they stand by the frame, out of the reach of Desik's hearth, whose ward keeps the night off
  for (const q of crew) await q.cmd(`tp ${gx - 7.5} ${g + 1} ${gp.pz + 0.5}`);
  await a.cmd('time 0.6');
  let near = 0;
  for (let i = 0; i < 180 && !near; i++) {
    await a.wait(500);
    const ms = await ctx.mobs(0);
    near = ms.filter((m) => m.key === 'sporeling' && gate && Math.hypot(m.x - gate.x, m.z - gate.z) <= 51).length;
    // what the night brought otherwise fills the cap the frame adds: it is taken away now and then
    if (!near && i % 6 === 5 && ms.some((m) => !m.key.startsWith('n_'))) await a.cmd('clearmobs');
  }
  ctx.check(near > 0, `sporelings come up within 48 of the frame at night (${near})`);
  await a.cmd('clearmobs');

  // ---- the crew crosses to the hollow before dusk: the night is unsupplied ----
  await a.cmd('time 1.3');
  // first light passed on the way: its standing is moved by the standing job within the second
  await a.wait(2500);
  const h0 = (await ctx.shared()).standing.h;
  for (const q of crew) { await q.cmd('dim 1'); }
  await Promise.all(crew.map((q) => q.until(() => q.dim === 1 && q.ready, 40000, `${q.name} in the hollow`).catch(() => {})));
  ctx.check(crew.every((q) => q.dim === 1), 'the crew is in the hollow');
  await a.cmd('time 0.4995');
  let s = await ctx.shared();
  for (let i = 0; i < 40 && !(s.night && s.night.day === day(s.clock) && s.night.uns); i++) { await a.wait(250); s = await ctx.shared(); }
  ctx.check(!!s.night?.uns && s.clock % 1 >= 0.5, `the night is unsupplied (${JSON.stringify(s.night)})`);
  ctx.check(s.standing.h - h0 === -3, `the householders' standing falls 3 for the one housed (${h0} to ${s.standing.h})`);
  for (const q of crew) await q.cmd('dim 0');
  await Promise.all(crew.map((q) => q.until(() => q.dim === 0 && q.ready, 40000, `${q.name} back`).catch(() => {})));
  ctx.check(crew.every((q) => q.dim === 0), 'the crew is back on the living ground');

  // ---- boss:7: a forced raid on the dark night brings up the deep kind ----
  for (const n of [5, 6, 7]) await a.cmd(`flag boss:${n}`);
  await a.until(() => a.flags.has('boss:7'), 5000, 'boss:7');
  for (const q of crew) await q.cmd(`tp ${x + 0.5} ${g + 1} ${z + 0.5}`);
  const d = day((await ctx.shared()).clock), on = ((DARK_MOON_DAY - d) % 8 + 8) % 8 || 8;
  await a.cmd(`time ${on + 0.6}`);
  await a.wait(500);
  ctx.check((await a.cmd('event raid')).length > 0, 'a raid is forced');
  s = await ctx.shared();
  ctx.check(day(s.clock) % 8 === DARK_MOON_DAY && s.event.a === 'raid', `the dark night's raid runs (day ${day(s.clock)}, ${s.event.a})`);
  let deep = 0;
  for (let i = 0; i < 160 && !deep; i++) {
    await a.wait(500);
    const ms = await ctx.mobs(0);
    deep = ms.filter((m) => m.key === 'moonspawn').length;
    if (!deep && ms.length >= 12 && i % 8 === 7) await a.cmd('clearmobs');
  }
  ctx.check(deep > 0, 'a moonspawn comes up during the raid');
  ctx.check((await ctx.shared()).event.a === 'raid', 'while the raid still runs');
  await a.cmd('clearmobs');
}
