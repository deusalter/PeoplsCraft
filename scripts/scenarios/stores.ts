// Scenario stores (docs/rpg/DESIGN.md 9.13): Ada and Bea go to the nearest version 3 Sealed Store whose fitted room holds
// a jar chest; Ada loosens its wall with a Mahatam Remains and breaks the two loose stones; Bea opens the chest first and
// takes the Sealed Jar, the lees and her share, Ada her share only; after a restart `took` holds both; Cleo opens the last
// room's chest and gets a share; Cleo, a Cutter with Through dressed stone, digs through a second store's fitted wall
// with a Jalit pick in under 10 s.
// `--bots 1`: Ada alone does every part: she loosens, takes the jar and her share, opens the last chest, and cuts.
import { tx } from '../../src/core/text';
import { B } from '../../src/data/blocks';
import { nodeIndex } from '../../src/data/skills';
import { playerIdOf } from '../../src/sim/identity';
import { Climate } from '../../src/world/gen/climate';
import { type StorePlan, type StoreRoom, storePlan } from '../../src/world/gen/stores';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const filled = (q: Bot): number => q.invc.inv.slots.reduce((n, s) => n + (s ? s.n : 0), 0);

/** The fitted room's doorway as the passage from the room before meets it: the wall cell, and the cell to stand in. */
function doorway(plan: StorePlan): { wall: [number, number, number]; stand: [number, number, number]; q: StoreRoom } {
  const i = plan.rooms.findIndex((r) => r.fitted), q = plan.rooms[i], p = plan.rooms[i - 1];
  const qx = q.x + 4, qz = q.z + 4, px = p.x + 4, pz = p.z + 4;
  if (px === qx) { const wz = pz < qz ? q.z - 1 : q.z + q.d, s = pz < qz ? -1 : 1; return { wall: [qx, q.y, wz], stand: [qx, q.y, wz + s], q }; }
  const wx = px < qx ? q.x - 1 : q.x + q.w, s = px < qx ? -1 : 1;
  return { wall: [wx, q.y, qz], stand: [wx + s, q.y, qz], q };
}

export default async function stores(ctx: Ctx): Promise<void> {
  const crew = Number(flag(ctx.args, '--bots', '2')) > 1;
  const a = ctx.bot(new Bot('Ada')), b = crew ? ctx.bot(new Bot('Bea')) : null, all = b ? [a, b] : [a];
  await Promise.all(all.map((q) => q.connect(ctx.url)));
  await Promise.all(all.map((q) => q.loaded()));
  await calm(ctx, all);
  const seed = a.seed, gen = a.gen, cl = new Climate(seed), ws = (await ctx.shared()).spawn;
  ctx.check(gen >= 3, `a world of version ${gen}`);
  // the nearest Sealed Stores with a fitted room: the first with a jar chest in it, then any other
  const found: StorePlan[] = [];
  for (let ring = 0; ring <= 8 && found.length < 40; ring++) for (let rz = -ring; rz <= ring; rz++) for (let rx = -ring; rx <= ring; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== ring) continue;
    const plan = storePlan('dungeon', Math.floor(ws[0] / 160) + rx, Math.floor(ws[1] / 160) + rz, seed, cl, gen);
    if (plan && plan.rooms.some((r) => r.fitted)) found.push(plan);
  }
  const jarStore = found.find((p) => p.chests.some((c) => c[3] === 'sealed_jar')), other = found.find((p) => p !== jarStore);
  ctx.check(!!jarStore && !!other, `${found.length} Sealed Stores with a fitted room found, one with a jar chest`);
  if (!jarStore || !other) return;
  ctx.log(`${crew ? 'Ada and Bea' : 'Ada alone'}; the jar store at ${jarStore.origin.join(' ')}, the second at ${other.origin.join(' ')}`);

  const go = async (q: Bot, [x, y, z]: [number, number, number], wait: [number, number, number, number]): Promise<void> => {
    ctx.check((await q.cmd(`tp ${x + 0.5} ${y} ${z + 0.5}`)) === tx('cmd:teleported'), `${q.name} goes to ${x} ${y} ${z}`);
    await q.until(() => q.vox.getBlock(wait[0], wait[1], wait[2]) === wait[3], 15000, `${q.name}: the ground at ${wait.slice(0, 3).join(' ')}`).catch(() => {});
    await q.wait(500);
  };
  // ---- the fitted wall: a Mahatam Remains loosens it and the stone over it ----
  const d = doorway(jarStore), [wx, wy, wz] = d.wall;
  for (const q of all) await go(q, d.stand, [wx, wy, wz, B.fitted_stone]);
  ctx.check(a.vox.getBlock(wx, wy, wz) === B.fitted_stone && a.vox.getBlock(wx, wy + 1, wz) === B.fitted_stone, 'the passage stops at a fitted wall');
  // alone, Ada's shares would fill her hotbar before the cut: she carries the Jalit pick from the start
  if (!crew) await a.cmd('give cinder_pickaxe 1');
  await a.cmd('give elder_shade_remains 1');
  await a.until(() => a.hotbar('elder_shade_remains') >= 0, 5000, 'the remains').catch(() => {});
  a.invc.setSel(a.hotbar('elder_shade_remains'));
  await a.use(wx, wy, wz);
  await a.until(() => a.vox.getBlock(wx, wy, wz) === B.loose_stone, 5000, 'the stone gives').catch(() => {});
  ctx.check(a.vox.getBlock(wx, wy, wz) === B.loose_stone && a.vox.getBlock(wx, wy + 1, wz) === B.loose_stone, 'the stone and the one over it give');
  ctx.check(a.count('elder_shade_remains') === 0, 'the remains is spent');
  await a.mine(wx, wy, wz); await a.mine(wx, wy + 1, wz);
  ctx.check(a.vox.getBlock(wx, wy, wz) === 0 && a.vox.getBlock(wx, wy + 1, wz) === 0, 'the doorway is open');

  // ---- the jar chest: the first opener takes the jar and the lees, each one a share ----
  const [cx, cy, cz] = jarStore.chests.find((c) => c[3] === 'sealed_jar')!;
  for (const q of all) await go(q, [cx + 2, cy, cz], [cx, cy, cz, B.chest]);
  const first = b ?? a, coins0 = first.invc.inv.coins, n0 = filled(first);
  await first.use(cx, cy, cz);
  await first.until(() => first.count('lees_jar') === 1, 5000, 'the jar').catch(() => {});
  ctx.check(first.count('lees_jar') === 1, `${first.name}'s pack has the Sealed Jar`);
  ctx.check(first.invc.inv.coins > coins0, `and the lees (${first.invc.inv.coins - coins0} coins)`);
  ctx.check(filled(first) - n0 >= 3, `and small pieces (${filled(first) - n0} in all)`);
  if (b) {
    const c0 = a.invc.inv.coins, m0 = filled(a);
    await a.use(cx, cy, cz);
    await a.until(() => filled(a) > m0, 5000, 'Ada\'s share').catch(() => {});
    ctx.check(filled(a) - m0 >= 3 && a.count('lees_jar') === 0 && a.invc.inv.coins === c0, `Ada gains small pieces only (${filled(a) - m0}, coins ${a.invc.inv.coins - c0})`);
  }
  await a.wait(1500);

  // ---- a restart: took holds both ----
  const tokens = all.map((q) => q.token);
  await ctx.restart();
  const back = tokens.map((t, i) => ctx.bot(new Bot(i ? 'Bea' : 'Ada', t)));
  await Promise.all(back.map((q) => q.connect(ctx.url)));
  const ada = back[0];
  await Promise.all(back.map((q) => q.loaded()));
  await calm(ctx, back);
  // the host reads the chest's chunk from the save once a player near it has it loaded again
  await ada.until(() => ada.vox.getBlock(cx, cy, cz) === B.chest, 15000, 'the chest again').catch(() => {});
  const e = await ctx.ent(0, cx, cy, cz);
  const ids = tokens.map((t) => playerIdOf(t)!);
  ctx.check(!!e && ids.every((id) => e.data.took?.includes(id)) && e.data.took.length === ids.length, `after the restart took holds ${ids.length === 2 ? 'both' : 'Ada'} (${JSON.stringify(e?.data.took ?? e)})`);

  // ---- the last room's chest: a share for a third (alone, for Ada) ----
  const cleo = crew ? ctx.bot(new Bot('Cleo')) : ada;
  if (crew) { await cleo.connect(ctx.url); await cleo.loaded(); await calm(ctx, [cleo]); }
  const [lx, ly, lz] = jarStore.chests.find((c) => c[3] === 'store')!;
  await go(cleo, [lx + 2, ly, lz], [lx, ly, lz, B.chest]);
  const k0 = filled(cleo);
  await cleo.use(lx, ly, lz);
  await cleo.until(() => filled(cleo) > k0, 5000, 'the share').catch(() => {});
  ctx.check(filled(cleo) - k0 >= 4, `${cleo.name} opens the last room's chest and gets a share (${filled(cleo) - k0})`);

  // ---- a Cutter digs through a second store's fitted wall ----
  await cleo.cmd('level 30');
  for (const id of ['k1', 'k1', 'k1', 'k2', 'k2', 'k2', 'k3a', 'k4', 'k4', 'k4', 'k6b']) ctx.check(await cleo.op({ o: 'learn', n: nodeIndex(id) }), `${cleo.name} takes ${id}`);
  if (crew) await cleo.cmd('give cinder_pickaxe 1');
  const o = doorway(other), [ox, oy, oz] = o.wall;
  await go(cleo, o.stand, [ox, oy, oz, B.fitted_stone]);
  await cleo.until(() => cleo.hotbar('cinder_pickaxe') >= 0, 5000, 'the pick').catch(() => {});
  cleo.invc.setSel(cleo.hotbar('cinder_pickaxe'));
  await cleo.wait(300);
  const t0 = Date.now();
  await cleo.mine(ox, oy, oz); await cleo.mine(ox, oy + 1, oz);
  const secs = (Date.now() - t0) / 1000;
  ctx.check(cleo.vox.getBlock(ox, oy, oz) === 0 && cleo.vox.getBlock(ox, oy + 1, oz) === 0 && secs < 10, `${cleo.name} digs through the second fitted wall in ${secs.toFixed(1)} s`);
  await cleo.wait(1000);
  const sh = await ctx.shared();
  ctx.check(Object.values(sh.stores ?? {}).some((v) => v.o === 1), 'the crew has opened a store');
}
