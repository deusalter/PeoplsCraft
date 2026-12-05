// Scenario asks (docs/rpg/DESIGN.md 5.10): Ada and Bea; the first two kills' flags set and two guest beds placed in rooms,
// so Desik and Vāhak move in; standing set to notch 2; at the next dawn both bots' `asks` mirrors show two asks and the
// journal model lists them from each; Ada gives Vāhak what he asks at his shop; Bea does what Desik asks where he names it
// (breaks the nest, stands at the stone, stocks the house, or kills the older animal); both asks show met; at the next
// dawn two new asks; a restart keeps them. With `--bots 1` Ada does all of it alone.
import { GEN } from '../../src/core/constants';
import { ASKS } from '../../src/data/asks';
import { T_LIQUID, T_SOLID } from '../../src/data/blocks';
import { MOB_LIST, MOBS } from '../../src/data/mobs';
import { NPCS } from '../../src/data/npcs';
import { asksModel } from '../../src/ui/models/asks';
import { Climate } from '../../src/world/gen/climate';
import { structRow, villageHouses } from '../../src/world/gen/structures';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { fills } from './arena';
import { calm, pad } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const idx = (k: string): number => MOB_LIST.findIndex((m) => m.key === k);
const npcAt = (k: string): number => NPCS.findIndex((n) => n.key === k);
function paced(q: Bot): Bot { const cmd = q.cmd.bind(q); q.cmd = async (t, ms) => { const r = await cmd(t, ms); await q.wait(230); return r; }; return q; }
/** The feet of the highest standing place in the column at (x, z), from 96 above `y` down to 96 below, as the bot holds it. */
function feet(q: Bot, x: number, y: number, z: number): number {
  const bx = Math.floor(x), bz = Math.floor(z), open = (h: number): boolean => { const id = q.vox.getBlock(bx, h, bz); return !T_SOLID[id] && !T_LIQUID[id]; };
  for (let h = Math.round(y) + 96; h > y - 96; h--) if (T_SOLID[q.vox.getBlock(bx, h - 1, bz)] && open(h) && open(h + 1)) return h;
  return Math.round(y);
}

export default async function asks(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = paced(ctx.bot(new Bot('Ada'))), b = solo ? a : paced(ctx.bot(new Bot('Bea'))), both = solo ? [a] : [a, b];
  await Promise.all(both.map((q) => q.connect(ctx.url)));
  await Promise.all(both.map((q) => q.loaded()));
  await calm(ctx, both);
  for (const f of ['boss:1', 'boss:2', 'npc:provisioner', 'npc:wayfinder']) await a.cmd('flag ' + f);

  // ---- two rooms, a guest bed in each: Desik and Vāhak move in ----
  const p = await pad(ctx, a, 12, 10), g = p.g, x = p.px, z = p.pz;
  for (const s of [-1, 1]) {
    const cx = x + 5 * s, wall = cx - 3 * s;
    await fills(ctx, a, [[cx - 3, g + 1, z - 3, cx + 3, g + 5, z + 3, 'stone'], [cx - 2, g + 1, z - 2, cx + 2, g + 3, z + 2, 'air'],
      [wall, g + 1, z, wall, g + 1, z, 'door_x'], [wall, g + 2, z, wall, g + 2, z, 'door_x'], [cx + 2 * s, g + 3, z - 2, cx + 2 * s, g + 3, z - 2, 'torch']]);
    await a.cmd(`tp ${cx + 0.5} ${g + 1} ${z + 1.5}`);
    await a.cmd('give guest_bed 1');
    await a.until(() => a.count('guest_bed') > 0, 5000, 'the guest bed');
    await a.op({ o: 'sel', i: a.hotbar('guest_bed') });
    await a.place(cx, g + 1, z - 1, 'guest_bed');
  }
  const WAY = idx('n_wayfinder'), PROV = idx('n_provisioner');
  await a.cmd(`tp ${x + 0.5} ${g + 1} ${z + 0.5}`);
  await a.until(() => a.mobs.some((m) => m.def === WAY) && a.mobs.some((m) => m.def === PROV), 30000, 'Desik and Vāhak moved in').catch(() => {});
  ctx.check(a.mobs.some((m) => m.def === WAY) && a.mobs.some((m) => m.def === PROV), 'Desik and Vāhak stand in their rooms');

  // ---- notch 2, then dawn: two asks ----
  await a.cmd('standing h 300');
  await a.until(() => a.flags.has('notch:h.2'), 5000, 'notch 2').catch(() => {});
  ctx.check(a.flags.has('notch:h.2'), 'standing h 300 gives householder notch 2');
  ctx.check(both.every((q) => q.rpg.asks.length === 0), 'nothing is asked before dawn');
  const dawn = async (what: string, test: (q: Bot) => boolean): Promise<void> => {
    await a.cmd('time 0.997');
    await Promise.all(both.map((q) => q.until(() => test(q), 30000, `${q.name}: ${what}`).catch(() => {})));
  };
  await dawn('two asks', (q) => q.rpg.asks.length === 2);
  for (const q of both) {
    ctx.check(q.rpg.asks.length === 2 && q.rpg.asks.every((w) => w[2] === 0), `${q.name}'s asks mirror shows two open asks (${JSON.stringify(q.rpg.asks)})`);
    const rows = asksModel(q.rpg, q.invc.inv);
    ctx.check(rows.length === 2 && rows.every((r) => r.title && r.said && r.pay && !r.title.includes('{')), `${q.name}'s journal lists them: ${rows.map((r) => `${r.asker}: ${r.title} (${r.pay})`).join('; ')}`);
  }
  const host = (await ctx.shared()).asks, prov = host.find((w) => w.a === 'provisioner'), way = host.find((w) => w.a === 'wayfinder');
  ctx.check(!!prov && !!way, `Vāhak and Desik each ask one thing (${host.map((w) => `${w.a}:${ASKS[w.t].id}`).join(', ')})`);

  // ---- Ada gives Vāhak what he asks, at his shop ----
  if (prov) {
    const t = ASKS[prov.t];
    for (const [k] of t.bring ?? []) { await a.cmd(`give ${k} ${prov.n}`); await a.until(() => a.count(k) >= prov.n, 5000, k); }
    const v = a.mobs.find((m) => m.def === PROV)!;
    await a.cmd(`tp ${v.x + 1} ${g + 1} ${v.z}`);
    await a.wait(600);
    const v2 = a.mobs.find((m) => m.def === PROV)!;
    a.lookAt(v2.x, v2.y + 1.4, v2.z);
    a.send({ t: 'talk', id: v2.id });
    await a.until(() => a.invc.sync.view.window?.mode === 'shop', 5000, 'Vāhak\'s shop').catch(() => {});
    const c0 = a.invc.inv.coins;
    ctx.check(await a.op({ o: 'give', a: npcAt('provisioner') }), `Ada gives Vāhak ${t.id} (${prov.n} each)`);
    await a.until(() => a.rpg.asks.find((w) => w[0] === npcAt('provisioner'))?.[2] === 1, 5000, 'Vāhak\'s ask met').catch(() => {});
    ctx.check(a.invc.inv.coins - c0 === prov.c, `Ada is paid ${prov.c} coins (${a.invc.inv.coins - c0})`);
    await a.op({ o: 'close' });
  }

  // ---- Bea does what Desik asks, where he names it ----
  if (way) {
    const id = ASKS[way.t].id;
    ctx.log(`Desik asks ${id} at ${way.x} ${way.y} ${way.z} (${way.item ?? ''})`);
    // dropped in from above the ground to load it, as one who takes no fall, then set on her feet beside the place
    await b.cmd('creative');
    await b.cmd(`tp ${way.x + 0.5} ${Math.max(way.y + 30, 120)} ${way.z + 4.5}`);
    await b.loaded();
    const stand = async (sx: number, sz: number): Promise<void> => {
      await b.cmd(`tp ${sx + 0.5} ${feet(b, sx, b.body.y, sz)} ${sz + 0.5}`);
      await b.until(() => b.body.onGround, 8000, 'Bea on the ground').catch(() => {});
    };
    await stand(way.x, way.z + 4);
    await b.cmd('creative');
    if (id === 'nest') {
      // the nest lies under the ruin's floor: a pocket opened over it, Bea stands on it and digs it out under her feet
      await fills(ctx, b, [[way.x - 1, way.y + 1, way.z - 1, way.x + 1, way.y + 3, way.z + 1, 'air']]);
      await b.cmd(`tp ${way.x + 0.5} ${way.y + 1} ${way.z + 0.5}`);
      await b.until(() => b.body.onGround && b.vox.getBlock(way.x, way.y, way.z) !== 0, 8000, 'Bea on the nest').catch(() => {});
      // a nest is rock to a second-tier pick
      await b.cmd('give iron_pickaxe 1');
      await b.until(() => b.count('iron_pickaxe') > 0, 5000, 'the pick').catch(() => {});
      await b.op({ o: 'sel', i: b.hotbar('iron_pickaxe') });
      await b.mine(way.x, way.y, way.z).catch((e: Error) => ctx.log(e.message));
    } else if (id === 'floor') {
      await stand(way.x + 6, way.z);
    } else if (id === 'stock') {
      const seed = +(await b.cmd('seed')), size = structRow('village')!.cell * 16;
      const v = villageHouses(Math.floor(way.x / size), Math.floor(way.z / size), seed, new Climate(seed), GEN)!, h = v.houses[0];
      const cx = h.hx, cy = h.hy + 1, cz = h.hz;
      await fills(ctx, b, [[cx, cy, cz, cx, cy, cz, 'chest']]);
      await b.cmd(`tp ${cx + 0.5} ${cy + 1} ${cz + 0.5}`);
      await b.until(() => b.body.onGround && b.vox.getBlock(cx, cy, cz) !== 0, 8000, 'Bea on the chest').catch(() => {});
      await b.cmd('give cooked_meat 8'); await b.cmd('give torch 4');
      await b.until(() => b.count('cooked_meat') >= 8 && b.count('torch') >= 4, 5000, 'food and torches');
      for (let k = 0; k < 4 && b.invc.box?.kind !== 'chest'; k++) {
        await b.use(cx, cy, cz).catch((e: Error) => ctx.log(e.message));
        await b.until(() => b.invc.box?.kind === 'chest', 2000, 'the chest window').catch((e: Error) => ctx.log(e.message));
      }
      for (const k of ['cooked_meat', 'torch']) {
        const i = b.invc.inv.slots.findIndex((s) => s?.k === k);
        if (!(await b.op({ o: 'quick', v: [0, i], e: k }))) ctx.log(`Bea could not put ${k} in the chest`);
      }
      await b.op({ o: 'close' });
    } else if (id === 'elder') {
      // Mahatam comes up only at night, Mahakantak only by day
      const hours = MOBS.get(way.item!)?.elder?.hours;
      if (hours === 'night') await b.cmd('time night'); else if (hours === 'rootedDay') await b.cmd('time day');
      await stand(way.x + 4, way.z);
      await b.until(() => b.mobs.some((m) => m.def === idx(way.item!)), 15000, 'the older animal').catch(() => {});
      await b.cmd('kill');
      await b.cmd('time day');
    }
    await b.until(() => b.rpg.asks.find((w) => w[0] === npcAt('wayfinder'))?.[2] === 1, 15000, 'Desik\'s ask met').catch(() => {});
  }
  await a.wait(1000);
  for (const q of both) ctx.check(q.rpg.asks.length === 2 && q.rpg.asks.every((w) => w[2] === 1), `${q.name}: both asks show met (${JSON.stringify(q.rpg.asks)})`);

  // ---- the next dawn: two new asks ----
  // back to the rooms first: Desik may ask the same stone again, and one still standing on it would meet it at once
  await b.cmd(`tp ${x + 0.5} ${g + 1} ${z + 0.5}`);
  await b.loaded();
  await dawn('two new asks', (q) => q.rpg.asks.length === 2 && q.rpg.asks.every((w) => w[2] === 0));
  for (const q of both) ctx.check(q.rpg.asks.length === 2 && q.rpg.asks.every((w) => w[2] === 0), `${q.name}: two new asks at the next dawn (${JSON.stringify(q.rpg.asks)})`);
  const n = (await ctx.shared()).askN;
  ctx.check(n.provisioner === 2 && n.wayfinder === 2, `each has given two (${JSON.stringify(n)})`);

  // ---- a restart keeps them ----
  const kept = JSON.stringify((await ctx.shared()).asks);
  await a.wait(4000);
  const w0 = both.map((o) => o.counts.welcomes);
  await ctx.restart({ samePort: true });
  await Promise.all(both.map((o, i) => o.until(() => o.counts.welcomes > w0[i], 30000, `${o.name} back`)));
  await Promise.all(both.map((o) => o.loaded()));
  const back = JSON.stringify((await ctx.shared()).asks);
  ctx.check(back === kept, `a restart keeps the asks (${kept} / ${back})`);
  for (const q of both) ctx.check(q.rpg.asks.length === 2, `${q.name}'s welcome carries them`);
  const errs = both.flatMap((o) => o.counts.errors).filter((c) => c !== 'shutdown' && c !== 'restart');
  ctx.check(!errs.length, `no bot was sent an error but the restart's (${both.flatMap((o) => o.counts.errors).join(', ')})`);
}
