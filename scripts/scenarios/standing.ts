// Scenario standing (docs/rpg/DESIGN.md 6.11): Ada houses a townsperson (a guest bed in a room she closes) and buys from
// her; Bea shoots Jalit arrows at three Kantak and burns them; both bots' `standing` mirrors agree with `/shared`; Bea
// drops 16 coal at a fire ring and `/shared` shows s +4 and h -5; a late third bot joins and is given the same standing and
// notch flags in `welcome`; a restart keeps it; with the cheat `standing s 800`, by day, Bea asks two walkers, who follow
// her 20 strides and go home at dusk. With `--bots 1` Ada does all of it alone and no third bot joins.
import { T_LIQUID, T_SOLID } from '../../src/data/blocks';
import { MOB_LIST } from '../../src/data/mobs';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { fills } from './arena';
import { calm, pad } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const idx = (k: string): number => MOB_LIST.findIndex((m) => m.key === k);
const WAYFINDER = idx('n_wayfinder'), THORN = idx('thornling'), RAIDER = idx('ashen_raider');
/** Commands a bot sends are kept under the host's 5 a second. */
/** The feet of the highest standing place in the column at (x, z), from 24 above `y` down to 96 below, as the bot holds it. */
function feet(q: Bot, x: number, y: number, z: number): number {
  const bx = Math.floor(x), bz = Math.floor(z), open = (h: number): boolean => { const id = q.vox.getBlock(bx, h, bz); return !T_SOLID[id] && !T_LIQUID[id]; };
  for (let h = Math.round(y) + 24; h > y - 96; h--) if (T_SOLID[q.vox.getBlock(bx, h - 1, bz)] && open(h) && open(h + 1)) return h;
  return Math.round(y);
}
function paced(q: Bot): Bot { const cmd = q.cmd.bind(q); q.cmd = async (t, ms) => { const r = await cmd(t, ms); await q.wait(230); return r; }; return q; }

export default async function standing(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = paced(ctx.bot(new Bot('Ada'))), b = solo ? a : paced(ctx.bot(new Bot('Bea'))), both = solo ? [a] : [a, b];
  await Promise.all(both.map((q) => q.connect(ctx.url)));
  await Promise.all(both.map((q) => q.loaded()));
  await calm(ctx, both);
  await a.cmd('time day');
  const sh = async (): Promise<{ h: number; s: number }> => { const s = (await ctx.shared()).standing; return { h: s.h, s: s.s }; };

  // ---- Ada closes a room round a guest bed, and Desik moves in ----
  const p = await pad(ctx, a, 10, 10), g = p.g, x = p.px, z = p.pz;
  await fills(ctx, a, [[x - 3, g + 1, z - 3, x + 3, g + 5, z + 3, 'stone'], [x - 2, g + 1, z - 2, x + 2, g + 3, z + 2, 'air'], [x + 3, g + 1, z, x + 3, g + 1, z, 'door_x'], [x + 3, g + 2, z, x + 3, g + 2, z, 'door_x'], [x - 2, g + 3, z - 2, x - 2, g + 3, z - 2, 'torch']]);
  await a.cmd(`tp ${x + 0.5} ${g + 1} ${z + 1.5}`);
  await a.cmd('give guest_bed 1');
  await a.until(() => a.count('guest_bed') > 0, 5000, 'the guest bed');
  await a.op({ o: 'sel', i: a.hotbar('guest_bed') });
  await a.place(x, g + 1, z - 1, 'guest_bed');
  const s0 = await sh();
  await a.until(() => a.flags.has('npc:wayfinder'), 20000, 'Desik moved in').catch(() => {});
  await a.wait(1500);
  const s1 = await sh();
  ctx.check(a.flags.has('npc:wayfinder'), 'a townsperson moved into the guest bed');
  ctx.check(s1.h - s0.h === 40 && s1.s - s0.s === -20, `housing: h +40, s -20 (${JSON.stringify(s0)} to ${JSON.stringify(s1)})`);

  // Ada sells gold for coins and buys a Recall Stone (180 coins: h +9)
  await a.until(() => a.mobs.some((m) => m.def === WAYFINDER), 15000, 'Desik in view').catch(() => {});
  const w = a.mobs.find((m) => m.def === WAYFINDER);
  ctx.check(!!w, 'Desik stands in the room');
  if (w) {
    await a.cmd(`tp ${w.x + 1} ${g + 1} ${w.z}`);
    await a.wait(600);
    a.lookAt(w.x, w.y + 1.4, w.z);
    a.send({ t: 'talk', id: w.id });
    await a.wait(800);
    await a.cmd('give gold_bar 40');
    await a.until(() => a.count('gold_bar') > 0, 5000, 'the gold');
    const slot = a.invc.inv.slots.findIndex((s) => s?.k === 'gold_bar');
    ctx.check(await a.op({ o: 'quick', v: [0, slot], e: 'gold_bar' }), 'Ada sells her gold');
    await a.wait(500);
    const hb = (await ctx.shared()).standing, c0 = a.invc.inv.coins;
    for (let i = 0; i < 2; i++) ctx.check(await a.op({ o: 'buy', k: 'bedroll', bulk: false }), `Ada buys a bedroll (coins ${a.invc.inv.coins})`);
    await a.wait(800);
    const ha = (await ctx.shared()).standing, spent = c0 - a.invc.inv.coins;
    ctx.check(spent >= 38 && ha.h - hb.h === Math.floor((hb.hc + spent) / 20), `buying for ${spent} coins: h +${Math.floor((hb.hc + spent) / 20)} (${hb.h} to ${ha.h})`);
  }

  // ---- Bea burns three Kantak with Jalit arrows ----
  await b.cmd(`tp ${x + 0.5} ${g + 1} ${z + 5.5}`);
  await b.loaded();
  await b.cmd('give wood_bow 1'); await b.cmd('give ember_arrow 60');
  await b.until(() => b.count('wood_bow') > 0 && b.count('ember_arrow') > 0, 5000, 'the bow');
  await b.op({ o: 'sel', i: b.hotbar('wood_bow') });
  await b.cmd('freeze on');
  const before = await sh();
  // a crit can kill a Kantak with the arrow that would have set it burning: that kill is not burned and moves nothing, so
  // she goes on, one Kantak at a time, until three have burned (at most eight)
  let k = 0, spawned = 0, dead = true;
  for (; k < 3 && spawned < 8; spawned++) {
    await b.cmd(`spawnat thornling ${x - 2 + (spawned % 3) * 2 + 0.5} ${g + 1} ${z + 8.5}`);
    await b.until(() => b.mobs.some((m) => m.def === THORN), 6000, 'a Kantak');
    for (let n = 0; n < 20 && b.mobs.some((m) => m.def === THORN); n++) {
      const t = b.mobs.find((m) => m.def === THORN)!;
      b.lookAt(t.x, t.y + 0.5, t.z);
      b.fire([t.x - b.body.x, t.y + 0.5 - (b.body.y + 1.62), t.z - b.body.z]);
      await b.wait(900);
    }
    await b.wait(1500);
    dead &&= !b.mobs.some((m) => m.def === THORN);
    k = ((await sh()).s - before.s) / 2;
  }
  await b.cmd('freeze off');
  const after = await sh();
  ctx.check(dead, `each Kantak she shot is dead (${spawned})`);
  ctx.check(k === 3 && after.h - before.h === -3, `three Kantak burned: s +${2 * k}, h ${after.h - before.h} (${JSON.stringify(before)} to ${JSON.stringify(after)})`);
  await a.wait(1500);
  const now = await sh();
  for (const q of both) ctx.check(q.rpg.standing.h === now.h && q.rpg.standing.s === now.s, `${q.name}'s standing mirror agrees with /shared (${JSON.stringify(q.rpg.standing)}, ${JSON.stringify(now)})`);

  // ---- Bea drops 16 coal at a fire ring ----
  // the sand country may lie far off: she looks from farther out until a fire ring is found
  let loc = await b.cmd('locate fire_ring'), m = /(-?\d+)[^\d-]+(-?\d+)[^\d-]+(-?\d+)/.exec(loc);
  const out: [number, number][] = [];
  for (let r = 3000; r <= 15000; r += 3000) for (let k = 0; k < 8; k++) out.push([Math.round(Math.cos(k * Math.PI / 4) * r), Math.round(Math.sin(k * Math.PI / 4) * r)]);
  for (const [ox, oz] of out) {
    if (m) break;
    await b.cmd(`tp ${x + ox} 250 ${z + oz}`);
    loc = await b.cmd('locate fire_ring'); m = /(-?\d+)[^\d-]+(-?\d+)[^\d-]+(-?\d+)/.exec(loc);
  }
  ctx.check(!!m, `a fire ring found (${loc})`);
  if (m) {
    const fx = +m[1], fz = +m[3];
    await b.cmd(`tp ${fx + 6.5} 200 ${fz + 0.5}`);
    await b.loaded();
    await b.wait(1500);
    const top = await b.cmd(`tp ${fx + 6.5} ${Math.round(b.body.y)} ${fz + 0.5}`); void top;
    await b.until(() => b.body.onGround, 10000, 'Bea on the sand').catch(() => {});
    await b.wait(2000);
    await b.cmd('give coal 16');
    await b.until(() => b.count('coal') >= 16, 5000, 'the coal');
    const f0 = await sh();
    const cs = b.invc.inv.slots.findIndex((s) => s?.k === 'coal');
    ctx.check(await b.op({ o: 'dropSlot', v: [0, cs], all: true, e: 'coal' }), 'Bea drops 16 coal');
    await b.wait(1500);
    const f1 = await sh();
    ctx.check(f1.s - f0.s === 4 && f1.h - f0.h === -5, `16 coal at a fire: s +4, h -5 (${JSON.stringify(f0)} to ${JSON.stringify(f1)})`);
  }

  // ---- a late third bot is given the same standing and notch flags ----
  const flagsOf = (q: Bot): string => [...q.flags].filter((f) => f.startsWith('notch:')).sort().join(',');
  if (!solo) {
    const c = ctx.bot(new Bot('Cleo'));
    await c.connect(ctx.url);
    await c.until(() => c.ready, 20000, 'Cleo in');
    const s = await sh();
    ctx.check(c.rpg.standing.h === s.h && c.rpg.standing.s === s.s, `Cleo's welcome carries the standing (${JSON.stringify(c.rpg.standing)})`);
    ctx.check(flagsOf(c) === flagsOf(a), `and the notch flags (${flagsOf(c)})`);
    c.close();
  }

  // ---- a restart keeps it ----
  const kept = await sh(), keptFlags = (await ctx.shared()).flags.filter((f) => f.startsWith('notch:')).sort().join(',');
  await a.wait(4000);
  const w0 = both.map((o) => o.counts.welcomes);
  await ctx.restart({ samePort: true });
  await Promise.all(both.map((o, i) => o.until(() => o.counts.welcomes > w0[i], 30000, `${o.name} back`)));
  await Promise.all(both.map((o) => o.loaded()));
  const back = await sh(), backFlags = (await ctx.shared()).flags.filter((f) => f.startsWith('notch:')).sort().join(',');
  ctx.check(back.h === kept.h && back.s === kept.s && backFlags === keptFlags, `a restart keeps standing and notches (${JSON.stringify(kept)} ${keptFlags} / ${JSON.stringify(back)} ${backFlags})`);

  // ---- walkers by day ----
  const q = b;
  await q.cmd('god on'); await q.cmd('caps 0 0');
  await q.cmd('standing s 800');
  await q.cmd('time day');
  await q.until(() => q.flags.has('notch:s.4'), 5000, 'notch 4').catch(() => {});
  ctx.check(q.flags.has('notch:s.4'), 'standing s 800 gives sand notch 4');
  if (m) {
    const fx = +m[1], fz = +m[3];
    await q.cmd(`tp ${fx + 6.5} ${Math.round(q.body.y) + 1} ${fz + 0.5}`);
    await q.until(() => q.mobs.some((r) => r.def === RAIDER), 15000, 'a fire\'s fighter in view').catch(() => {});
    const nearest = (): typeof q.mobs[number] | undefined => q.mobs.filter((o) => o.def === RAIDER).sort((u, v) => Math.hypot(u.x - q.body.x, u.z - q.body.z) - Math.hypot(v.x - q.body.x, v.z - q.body.z))[0];
    const r = nearest();
    ctx.check(!!r, 'one of the fire\'s fighters stands near');
    if (r) {
      // the fighter wanders: she steps up to it and asks, again if it walked off before the ask arrived
      const said: string[] = [];
      q.session.on('fx', (fx) => { for (const ev of fx.l) if (ev[0] === 'sy') { said.push(ev[2] as string); ctx.log(`said ${ev[2]} by ${ev[1]}`); } });
      for (let t = 0; t < 5 && !said.includes('fire.say:walk'); t++) {
        const f = nearest()!;
        await q.cmd(`tp ${f.x + 1} ${Math.round(f.y)} ${f.z}`);
        await q.wait(1000);
        const g2 = nearest()!;
        if (Math.hypot(g2.x - q.body.x, g2.z - q.body.z) > 4) continue;
        q.send({ t: 'walk', id: g2.id }); ctx.log(`asks ${g2.id} at ${Math.hypot(g2.x - q.body.x, g2.z - q.body.z).toFixed(1)}`);
        await q.wait(1200);
      }
      ctx.check(said.includes('fire.say:walk'), `two of the fire's fighters say they will walk with her (${said.join(', ')})`);
      const sx = q.body.x, sz = q.body.z;
      // she walks 20 strides away from the fire, on the ground
      for (let i = 1; i <= 20; i++) { await q.cmd(`tp ${sx + i} ${feet(q, sx + i, q.body.y, sz)} ${sz}`); await q.wait(500); }
      // they keep 3 to 6 from her where the ground lets them; one held up by a step catches up within some seconds
      let most = 0;
      for (let t = 0; t < 12 && most < 2; t++) {
        await q.wait(1000);
        const rs = (await ctx.mobs(0)).filter((o) => o.key === 'ashen_raider');
        ctx.log(`raiders: ${rs.map((o) => `${o.id}@${Math.hypot(o.x - q.body.x, o.z - q.body.z).toFixed(1)}/${(o.y - q.body.y).toFixed(1)}`).join(' ')}`);
        most = Math.max(most, rs.filter((o) => Math.hypot(o.x - q.body.x, o.z - q.body.z) < 10).length);
      }
      ctx.log(`fighters from her: ${(await ctx.mobs(0)).filter((o) => o.key === 'ashen_raider').map((o) => `${Math.hypot(o.x - q.body.x, o.z - q.body.z).toFixed(1)}/${(o.y - q.body.y).toFixed(1)}`).join(' ')}`);
      ctx.check(most >= 2, `two walkers follow her 20 strides (${most} within 10)`);
      await q.cmd('time dusk');
      // the walk ends at the clock's 0.50, about 13 s after `time dusk`; then they walk home at a fire body's pace
      let left = [] as Awaited<ReturnType<typeof ctx.mobs>>;
      for (let t = 0; t < 50; t++) {
        await q.wait(1000);
        left = (await ctx.mobs(0)).filter((o) => o.key === 'ashen_raider' && Math.hypot(o.x - q.body.x, o.z - q.body.z) < 9);
        if (t >= 14 && !left.length && said.includes('fire.say:walk_home')) break;
      }
      ctx.check(left.length === 0 && said.includes('fire.say:walk_home'), `at dusk they go home (${left.length} still within 9; ${said.join(', ')})`);
    }
  }
  const errs = both.flatMap((o) => o.counts.errors).filter((c) => c !== 'shutdown' && c !== 'restart');
  ctx.check(!errs.length, `no bot was sent an error but the restart's (${both.flatMap((o) => o.counts.errors).join(', ')})`);
}
