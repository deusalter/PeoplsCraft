// Scenario elders (docs/rpg/DESIGN.md 8.10): Ada and Bea go to a ruin with a nest at night; Mahatam comes up; both strike
// and each bot's snapshot mirror shows its life falling; it dies; each pack holds one Mahatam Remains; `/shared` shows the
// site killed; eight days on no Mahatam comes at that ruin. At an oldest stand with `boss:1` set the two kill a
// Mahakantak, eight days pass and another stands there. Bea alone fights a Silahādak in a store with a pick and kills
// it. With `--bots 1` Ada does all of it alone.
import { MOB_LIST } from '../../src/data/mobs';
import { Climate } from '../../src/world/gen/climate';
import { elderSites } from '../../src/world/gen/elders';
import { Bot } from '../bot/bot';
import type { Ctx, HostMob } from '../bot/runner';
import { calm } from './site';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const DEF = (k: string): number => MOB_LIST.findIndex((m) => m.key === k);
type Site = [number, number, number, string];

/** The site of `kind` nearest (x, z), looked for in widening rings. */
function nearest(a: Bot, cl: Climate, kind: string, dim: number): Site | null {
  const x = a.body.x, z = a.body.z;
  for (let r = 256; r <= 4096; r *= 2) {
    const l = elderSites(kind, dim, x, z, r, a.seed, cl, a.gen).sort((p, q) => Math.hypot(p[0] - x, p[2] - z) - Math.hypot(q[0] - x, q[2] - z));
    if (l.length) return l[0];
  }
  return null;
}
async function held(q: Bot, k: string): Promise<void> {
  await q.cmd(`give ${k} 1`);
  await q.until(() => q.invc.inv.slots.some((s) => s?.k === k), 5000, `${q.name}: ${k}`);
  await q.op({ o: 'sel', i: q.invc.inv.slots.findIndex((s) => s?.k === k) });
}
/** The body of `key` nearest the site `s` (another site of the kind may lie within the job's reach). */
const body = async (ctx: Ctx, key: string, s?: Site): Promise<HostMob | undefined> => {
  const l = (await ctx.mobs(0)).filter((m) => m.key === key);
  return s ? l.sort((p, q) => Math.hypot(p.x - s[0], p.z - s[2]) - Math.hypot(q.x - s[0], q.z - s[2]))[0] : l[0];
};

export default async function elders(ctx: Ctx): Promise<void> {
  const solo = flag(ctx.args, '--bots', '2') === '1';
  const a = ctx.bot(new Bot('Ada')), b = solo ? a : ctx.bot(new Bot('Bea')), both = solo ? [a] : [a, b];
  await Promise.all(both.map((q) => q.connect(ctx.url)));
  await Promise.all(both.map((q) => q.loaded()));
  await calm(ctx, both);
  // calm leaves no creature to spawn by the natural rule; the elder job is not that rule
  const cl = new Climate(a.seed);
  const go = async (s: Site, dx: number): Promise<void> => {
    for (const [i, q] of both.entries()) await q.cmd(`tp ${s[0] + dx + 0.5 + i * 2} ${Math.max(s[1], cl.heightAt(s[0] + dx, s[2])) + 2} ${s[2] + 0.5}`);
    await Promise.all(both.map((q) => q.loaded()));
  };
  /** Both bots strike the body from beside it until it dies (no `kill`: that would take every older animal within reach). */
  const fight = async (key: string, ms: number, s: Site): Promise<number> => {
    const first = await body(ctx, key, s), id = first?.id ?? -1, t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const m = (await ctx.mobs(0)).find((q) => q.id === id);
      if (!m) break;
      for (const [i, q] of both.entries()) {
        await q.cmd(`tp ${m.x + 1.5 + i * 0.5} ${m.y + 0.2} ${m.z + 0.5 + i}`);
        if (q.mobs.some((v) => v.id === m.id)) q.attack(m.id);
      }
      await a.wait(450);
    }
    await a.until(() => !a.mobs.some((v) => v.id === id), 6000, `${key} gone`).catch(() => {});
    return id;
  };
  const alive = async (id: number): Promise<boolean> => (await ctx.mobs(0)).some((m) => m.id === id);

  // ---- Mahatam at a ruin with a nest ----
  const ruin = nearest(a, cl, 'elder_shade', 0);
  ctx.check(!!ruin, 'a ruin with a nest from the seed');
  if (!ruin) return;
  for (const q of both) await held(q, 'eclipse_sword');
  await go(ruin, 10);
  await a.cmd('time night');
  await a.until(() => a.mobs.some((m) => m.def === DEF('elder_shade')), 8000, 'Mahatam comes up').catch(() => {});
  const shade = a.mobs.find((m) => m.def === DEF('elder_shade'));
  ctx.check(!!shade, 'Mahatam comes up out of the pit at night');
  if (shade) {
    // its life as a share of its most: a second player within reach raises the most at once (8.2 More players)
    const share = (q: Bot): number => { const v = q.mobs.find((m) => m.id === shade.id)?.boss; return v && v.maxHp > 0 ? v.hp / v.maxHp : 1; };
    const life0 = share(a);
    for (const [i, q] of both.entries()) { await q.cmd(`tp ${shade.x + 1.5 + i} ${shade.y + 0.2} ${shade.z + 0.5}`); }
    await a.wait(600);
    for (const q of both) if (q.mobs.some((v) => v.id === shade.id)) q.attack(shade.id);
    await a.wait(1200);
    for (const q of both) {
      const now = share(q);
      ctx.check(now < life0, `${q.name}'s mirror shows its life falling (${life0.toFixed(3)} to ${now.toFixed(3)} of its most)`);
    }
    const id = await fight('elder_shade', 40000, ruin);
    ctx.check(!(await alive(id)), 'Mahatam dies');
    for (const q of both) {
      await q.until(() => q.invc.inv.slots.some((s) => s?.k === 'elder_shade_remains'), 5000, `${q.name}: remains`).catch(() => {});
      const n = q.invc.inv.slots.reduce((t, s) => t + (s?.k === 'elder_shade_remains' ? s.n : 0), 0);
      ctx.check(n === 1, `${q.name}'s pack holds one Mahatam Remains (${n})`);
    }
    const sh = await ctx.shared();
    ctx.check(sh.elders[ruin[3]] !== undefined, `/shared shows ${ruin[3]} killed`);
    await a.cmd('time 8.6');
    await a.wait(3000);
    const back = await body(ctx, 'elder_shade', ruin);
    ctx.check(!back || Math.hypot(back.x - ruin[0], back.z - ruin[2]) > 8, 'eight days on, no Mahatam comes at that ruin');
  }
  await a.cmd('clearmobs');

  // ---- Mahakantak at an oldest stand, back after eight days ----
  await a.cmd('flag boss:1');
  await a.cmd('time day');
  const stand = nearest(a, cl, 'elder_thorn', 0);
  ctx.check(!!stand, 'an oldest stand from the seed');
  if (stand) {
    for (const q of both) await held(q, 'eclipse_axe');
    await go(stand, 8);
    await a.until(() => a.mobs.some((m) => m.def === DEF('elder_thorn')), 8000, 'Mahakantak stands').catch(() => {});
    ctx.check(!!(await body(ctx, 'elder_thorn')), 'a Mahakantak stands at the oldest stand');
    const id = await fight('elder_thorn', 60000, stand);
    ctx.check(!(await alive(id)), 'the Mahakantak dies');
    for (const q of both) ctx.check(q.invc.inv.slots.some((s) => s?.k === 'elder_thorn_remains'), `${q.name} is paid its remains`);
    await a.cmd('time 7.15');
    await a.wait(2500);
    const at = async (): Promise<boolean> => { const m = await body(ctx, 'elder_thorn', stand); return !!m && Math.hypot(m.x - stand[0], m.z - stand[2]) <= 8; };
    ctx.check(!(await at()), 'seven days on, the stand is still empty');
    await a.cmd('time 1.15');
    for (let i = 0; i < 16 && !(await at()); i++) await a.wait(500);
    ctx.check(await at(), 'eight days on, another Mahakantak stands there');
  }
  await a.cmd('clearmobs');

  // ---- Bea alone and a Silahādak in a store, with a pick ----
  const store = nearest(b, cl, 'elder_gnawer', 0);
  ctx.check(!!store, 'a sealed store from the seed');
  if (!store) return;
  for (const q of both) if (q !== b) await q.cmd(`tp ${q.body.x + 400} 140 ${q.body.z}`);
  await held(b, 'prism_pickaxe');
  await b.cmd(`tp ${store[0] + 0.5} ${store[1]} ${store[2] + 3.5}`);
  await b.loaded();
  await b.until(() => b.mobs.some((m) => m.def === DEF('elder_gnawer')), 8000, 'the Silahādak').catch(() => {});
  const g = b.mobs.find((m) => m.def === DEF('elder_gnawer'));
  ctx.check(!!g, 'the Store Silahādak at the store\'s walls');
  if (!g) return;
  const t0 = Date.now();
  const gid = (await body(ctx, 'elder_gnawer', store))?.id ?? -1;
  while (Date.now() - t0 < 60000) {
    const m = (await ctx.mobs(0)).find((q) => q.id === gid);
    if (!m) break;
    await b.cmd(`tp ${m.x + 1.6} ${m.y + 0.2} ${m.z + 0.5}`);
    if (b.mobs.some((v) => v.id === m.id)) b.attack(m.id);
    await b.wait(560);
  }
  ctx.check(!(await alive(gid)), 'Bea alone kills it with a pick');
  await b.until(() => b.invc.inv.slots.some((s) => s?.k === 'elder_gnawer_remains'), 5000, 'the plate').catch(() => {});
  ctx.check(b.invc.inv.slots.some((s) => s?.k === 'elder_gnawer_remains'), 'Bea takes a Dressed Plate');
}
