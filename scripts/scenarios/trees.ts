// Scenario trees (docs/rpg/DESIGN.md 1.11): Ada takes Melee to Carry the draw, Bea Crystal-work to Split throw; the host
// and each roster have the ranks; a Tama by Bea goes for Ada, who carries a thorn; Bea's throw loosens a Silahādak for
// 6.5 s and Ada's numbers on it are larger while it lasts; Ada lets Carry the draw go and has the point back after a
// night both sleep through; the ranks outlast a restart, and a third bot reads both trees from the roster. With `--bots 1`
// Ada alone takes both paths (at level 20), throws and strikes herself, sleeps the night alone, and a bot that joins after
// the restart reads her tree.
import type { PlayerInfo, S2COf } from '../../src/net/protocol';
import { MOB_LIST } from '../../src/data/mobs';
import { MS_LOOSE } from '../../src/data/states';
import { nodeIndex } from '../../src/data/skills';
import { free } from '../../src/sim/skills';
import { playerIdOf } from '../../src/sim/identity';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm, pad } from './site';

const GNAWER = MOB_LIST.findIndex((m) => m.key === 'stonegnawer');

/** Every roster entry a bot has been told of, by slot. */
function roster(q: Bot): Map<number, PlayerInfo> {
  const l = new Map<number, PlayerInfo>();
  q.on('pl', (m: S2COf<'pl'>) => { for (const p of [...(m.add ?? []), ...(m.upd ?? [])]) l.set(p.slot, p); for (const s of m.del ?? []) l.delete(s); });
  q.on('welcome', (m: S2COf<'welcome'>) => { l.clear(); for (const p of m.players) l.set(p.slot, p); });
  return l;
}
const digit = (sk: string | undefined, id: string): number => Number((sk ?? '')[nodeIndex(id)] ?? 0);
const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };

export default async function trees(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = ctx.bot(new Bot('Ada')), b = solo ? a : ctx.bot(new Bot('Bea')), both = solo ? [a] : [a, b];
  // the roster handlers are set once each connection has begun, before its welcome can come
  const joining = both.map((q) => q.connect(ctx.url)), ra = roster(a), rb = solo ? ra : roster(b);
  await Promise.all(joining);
  await Promise.all(both.map((q) => q.loaded()));
  await calm(ctx, both);
  // alone, one player takes both paths: 14 points, which level 20 gives
  if (solo) await a.cmd('level 20'); else { await a.cmd('level 12'); await b.cmd('level 12'); }
  await a.wait(1200);
  const learn = async (q: Bot, ids: string[]): Promise<void> => { for (const id of ids) ctx.check(await q.op({ o: 'learn', n: nodeIndex(id) }), `${q.name} takes ${id}`); };
  await learn(a, ['m1', 'm1', 'm1', 'm2', 'm2', 'm2', 'm3a']);
  await learn(b, ['c1', 'c1', 'c1', 'c2', 'c2', 'c2', 'c3b']);
  const ida = playerIdOf(a.token)!, idb = playerIdOf(b.token)!;
  const sel = async (q: Bot, k: string): Promise<void> => { await q.op({ o: 'sel', i: q.invc.inv.slots.findIndex((s) => s?.k === k) }); };
  const host = async (id: string) => (await ctx.players()).find((p) => p.id === id)!;
  const ha = await host(ida), hb = await host(idb);
  ctx.check(digit(ha.sk, 'm1') === 3 && digit(ha.sk, 'm2') === 3 && digit(ha.sk, 'm3a') === 1, `the host has Ada's ranks (${ha.sk})`);
  ctx.check(digit(hb.sk, 'c1') === 3 && digit(hb.sk, 'c2') === 3 && digit(hb.sk, 'c3b') === 1, `the host has Bea's ranks (${hb.sk})`);
  if (!solo) await a.until(() => digit(ra.get(b.slot)?.sk, 'c3b') === 1 && digit(rb.get(a.slot)?.sk, 'm3a') === 1, 5000, 'the rosters').catch(() => {});
  // alone there is no other roster to read: the bot that joins after the restart reads Ada's tree
  if (!solo) {
    ctx.check(digit(ra.get(b.slot)?.sk, 'c3b') === 1, 'Ada\'s roster shows Bea\'s practice');
    ctx.check(digit(rb.get(a.slot)?.sk, 'm3a') === 1, 'Bea\'s roster shows Ada\'s practice');
  }

  // ---- a Tama beside Bea goes for Ada, who carries a thorn ----
  const p = await pad(ctx, a, 12, 8), feet = p.g + 1;
  await a.cmd(`tp ${p.px - 4.5} ${feet} ${p.pz + 0.5}`); if (!solo) await b.cmd(`tp ${p.px + 4.5} ${feet} ${p.pz + 0.5}`);
  await Promise.all(both.map((q) => q.loaded()));
  await a.cmd('give thorn 1'); await a.cmd('god on'); if (!solo) await b.cmd('god on');
  await a.wait(1500);
  await a.cmd('time night');
  await b.cmd(`spawnat gloomshade ${p.px + 5.5} ${feet} ${p.pz + 1.5}`);
  const hostMob = async () => (await ctx.mobs(0)).find((m) => m.key === 'gloomshade');
  let chose = '';
  const t0 = performance.now();
  while (performance.now() - t0 < 2500 && !chose) { const m = await hostMob(); if (m?.tp) chose = m.tp; else await a.wait(200); }
  ctx.check(chose === 'Ada', `the Tama ${solo ? '10 strides off' : 'by Bea'} goes for Ada within 2 s (${chose || 'none'})`);
  await a.cmd('clearmobs'); await a.cmd('time day');
  await a.wait(1200);

  // ---- Bea's throw loosens a stonegnawer; Ada's numbers are larger while it lasts ----
  await a.cmd('give iron_sword 1'); await b.cmd('give iron_staff 1');
  await a.until(() => a.invc.inv.slots.some((s) => s?.k === 'iron_sword'), 5000, 'the sword');
  await b.until(() => b.invc.inv.slots.some((s) => s?.k === 'iron_staff'), 5000, 'the staff');
  await sel(a, 'iron_sword');
  if (!solo) await sel(b, 'iron_staff');
  // alone, one client sends every command, and has five a second (RATE.cmd)
  if (solo) await a.wait(1200);
  await a.cmd(`tp ${p.px - 1.5} ${feet} ${p.pz + 0.5}`); await a.loaded();
  await a.cmd('freeze on');
  await a.cmd(`spawnat stonegnawer ${p.px + 0.5} ${feet} ${p.pz + 0.5}`);
  await a.until(() => a.mobs.some((m) => m.def === GNAWER) && b.mobs.some((m) => m.def === GNAWER), 5000, 'the gnawer in view');
  const gid = a.mobs.find((m) => m.def === GNAWER)!.id;
  const fa = a.floaters.length;
  a.attack(gid);
  await a.until(() => a.floaters.length > fa, 5000, 'Ada\'s first number');
  const before = Number(a.floaters[fa].text);
  await a.wait(700);
  if (solo) await sel(a, 'iron_staff');
  const g = b.mobs.find((m) => m.id === gid)!;
  b.lookAt(g.x, g.y + 0.5, g.z);
  b.fire([g.x - b.body.x, g.y + 0.5 - (b.body.y + 1.6), g.z - b.body.z]);
  await b.until(() => (b.rpg.stateOf(gid) & MS_LOOSE) !== 0, 3000, 'the gnawer loosened').catch(() => {});
  const looseAt = performance.now();
  ctx.check((b.rpg.stateOf(gid) & MS_LOOSE) !== 0, 'Bea\'s mirror shows the gnawer loosened');
  if (solo) await sel(a, 'iron_sword');
  const fb = a.floaters.length;
  a.attack(gid);
  await a.until(() => a.floaters.length > fb, 5000, 'Ada\'s second number');
  const after = Number(a.floaters[fb].text);
  ctx.check(after > before, `Ada's blow goes in farther on the loosened gnawer (${after} against ${before})`);
  await b.until(() => (b.rpg.stateOf(gid) & MS_LOOSE) === 0, 9000, 'loosening ends').catch(() => {});
  const held = (performance.now() - looseAt) / 1000;
  ctx.check(held > 5.5 && held < 7.5, `it stays loosened about 6.5 s (${held.toFixed(1)} s)`);
  await a.cmd('clearmobs'); await a.cmd('freeze off');
  await a.wait(1200);

  // ---- Ada lets Carry the draw go; a night both sleep brings the point back ----
  ctx.check(await a.op({ o: 'letgo', n: nodeIndex('m3a') }), 'Ada lets Carry the draw go');
  const freeBefore = free(a.invc.stats);
  await a.cmd('give bedroll 1'); if (!solo) await b.cmd('give bedroll 1');
  await a.wait(1200);
  await a.place(p.px - 6, feet, p.pz - 3, 'bedroll'); if (!solo) await b.place(p.px + 6, feet, p.pz - 3, 'bedroll');
  await a.cmd('time night');
  await a.use(p.px - 6, feet, p.pz - 3); if (!solo) await b.use(p.px + 6, feet, p.pz - 3);
  await a.until(() => free(a.invc.stats) === freeBefore + 1, 8000, 'the point back').catch(() => {});
  ctx.check(free(a.invc.stats) === freeBefore + 1, `after the night Ada has a point more (${freeBefore} then ${free(a.invc.stats)})`);

  // ---- a restart keeps every rank; a third bot reads both trees from the roster ----
  await a.wait(3500);
  const w0 = both.map((q) => q.counts.welcomes);
  await ctx.restart({ samePort: true, downMs: 500 });
  await Promise.all(both.map((q, i) => q.until(() => q.counts.welcomes > w0[i], 20000, `${q.name} back`)));
  const c = ctx.bot(new Bot('Cyd')), cj = c.connect(ctx.url), rc = roster(c);
  await cj; await c.loaded();
  const a2 = a, b2 = b;
  const ha2 = await host(ida), hb2 = await host(idb);
  ctx.check(digit(ha2.sk, 'm1') === 3 && digit(ha2.sk, 'm2') === 3 && digit(ha2.sk, 'm3a') === 0, `Ada's ranks after the restart (${ha2.sk})`);
  if (solo) ctx.check(digit(ha2.sk, 'c2') === 3 && digit(ha2.sk, 'c3b') === 1, `Ada's Crystal-work after the restart (${ha2.sk})`);
  else ctx.check(hb2.sk === hb.sk, `Bea's ranks after the restart (${hb2.sk})`);
  await c.until(() => [...rc.values()].filter((q) => q.sk && q.sk !== '0'.repeat(40)).length >= (solo ? 1 : 2), 5000, 'the trees in the roster').catch(() => {});
  const sks = [...rc.values()].map((q) => q.sk);
  ctx.check(sks.some((s) => digit(s, 'm2') === 3) && sks.some((s) => digit(s, 'c3b') === 1), 'Cyd reads both trees from the roster');
  ctx.check([...new Set([a2, b2, c])].every((q) => q.counts.errors.every((e) => e === 'shutdown')), 'no bot was sent an error');
}
