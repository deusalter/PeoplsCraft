// Scenarios loop and loop1 (docs/rpg/DESIGN.md 11.10): holding a great stone. `loop`: four bots, flags boss:1 to boss:8,
// notch 4, the smith housed; by day Ada asks the smith to sit at the nearest first altar, at 0.40 he stands there, Bea
// lays a heartroot before dusk, the held mirrors show the hand falling, each bot goes to a road, the clock is set to first
// light and each is paid 350; the Spent Charge lies there and Cleo takes it and draws; the next dusk they hold again and no
// raid starts; a restart in the night keeps the held stone. `loop1`: one bot holds the first altar alone through a whole
// night, walking between its two roads, and the hand is above 0 at first light.
import { tx } from '../../src/core/text';
import { T_LIQUID, T_SOLID } from '../../src/data/blocks';
import { MOB_LIST } from '../../src/data/mobs';
import { NPCS } from '../../src/data/npcs';
import { REACH } from '../../src/data/stones';
import type { S2COf } from '../../src/net/protocol';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { calm, pad } from './site';
import { paced, room } from './turn2';

const SMITH = NPCS.findIndex((q) => q.key === 'smith'), SMITH_MOB = MOB_LIST.findIndex((m) => m.key === 'n_smith');
const PAID = tx('toast:night_paid', { n: 350 });
const hour = (c: number): number => c % 1;

/** Every line a bot was told. */
function told(q: Bot): string[] {
  const l: string[] = [];
  q.on('fx', (m: S2COf<'fx'>) => { for (const e of m.l) if (e[0] === 't') l.push(String(e[1])); });
  return l;
}
/** Into the hotbar and in hand. */
async function hold(q: Bot, k: string, n = 1): Promise<void> {
  if (q.count(k) < 1) { await q.cmd(`give ${k} ${n}`); await q.until(() => q.count(k) > 0, 5000, k); }
  if (q.hotbar(k) < 0) await q.op({ o: 'hotkey', v: [0, q.invc.inv.slots.findIndex((s) => s?.k === k)], i: 5, e: k });
  await q.op({ o: 'sel', i: q.hotbar(k) });
}
/** An empty hand. */
async function bare(q: Bot): Promise<void> {
  let i = q.invc.inv.slots.slice(0, 9).findIndex((s) => !s);
  if (i < 0) i = 8;
  await q.op({ o: 'sel', i });
}

interface Altar { x: number; y: number; z: number; ox: number; oz: number; px: number; pz: number; g: number }
/** Flags, notch 4, the smith housed beside a pad, and the nearest first altar. */
async function ready(ctx: Ctx, crew: Bot[]): Promise<Altar | null> {
  const a = crew[0];
  await calm(ctx, crew);
  for (let n = 1; n <= 8; n++) await a.cmd(`flag boss:${n}`);
  await a.cmd('flag craft:anvil');
  await a.cmd('standing h 1500');
  await a.until(() => a.flags.has('boss:8') && a.flags.has('notch:h.4'), 8000, 'the flags').catch(() => {});
  ctx.check(a.flags.has('notch:h.4'), 'the householders\' notch 4');
  const p = await pad(ctx, a, 12, 10);
  ctx.check(await room(ctx, a, p.px - 6, p.g, p.pz - 4, 'npc:wayfinder'), 'Desik moved in');
  ctx.check(await room(ctx, a, p.px + 6, p.g, p.pz - 4, 'npc:smith'), 'Kammār the smith moved in');
  const loc = await a.cmd('locate arena1'), m = / at (-?\d+) (-?\d+) (-?\d+)/.exec(loc);
  ctx.check(!!m, `the nearest first altar (${loc})`);
  if (!m) return null;
  return { x: 0, y: 0, z: 0, ox: +m[1], oz: +m[3], px: p.px, pz: p.pz, g: p.g };
}
/** By day Ada opens the smith's shop and asks him to sit at the altar; at 0.40 he stands beside it. */
async function sit(ctx: Ctx, a: Bot, al: Altar, lines: string[] = []): Promise<boolean> {
  await a.cmd('time 0.3');
  await a.cmd(`tp ${al.px + 0.5} ${al.g + 1} ${al.pz + 6.5}`);
  await a.loaded();
  await a.until(() => a.mobs.some((m) => m.def === SMITH_MOB), 15000, 'the smith in view').catch(() => {});
  const s = a.mobs.find((m) => m.def === SMITH_MOB);
  ctx.check(!!s, 'the smith stands in his room');
  if (!s) return false;
  await a.cmd(`tp ${s.x + 1} ${s.y} ${s.z}`);
  await a.wait(600);
  a.lookAt(s.x, s.y + 1.4, s.z);
  a.send({ t: 'talk', id: s.id });
  await a.wait(800);
  a.send({ t: 'sit', npc: SMITH, n: 1, x: al.ox, z: al.oz });
  let sh = await ctx.shared();
  for (let i = 0; i < 20 && !sh.night?.sit?.length; i++) { await a.wait(250); sh = await ctx.shared(); }
  const st = sh.night?.sit?.find((q) => q.npc === 'smith');
  ctx.check(!!st, `the smith will sit tonight (${JSON.stringify(sh.night?.sit)}; ${lines.slice(-3).join(' / ')}; clock ${sh.clock.toFixed(3)}, ${a.flags.has('notch:h.4')}, ${JSON.stringify(sh.night)})`);
  if (!st) return false;
  al.x = st.x; al.y = st.y; al.z = st.z;
  // the sitter is seated where the stone's ground is simulated: Ada walks out to it
  await go(a, al.x + 3.5, al.z + 3.5);
  await a.cmd('time 0.4');
  let up = false;
  for (let i = 0; i < 20 && !up; i++) { await a.wait(500); up = (await ctx.mobs(0)).some((m) => m.key === 'n_smith' && Math.hypot(m.x - al.x - 0.5, m.z - al.z - 0.5) < 4); }
  ctx.check(up, 'at 0.40 the smith stands at the altar (/mobs)');
  return up;
}
/** `q` lays a heartroot on the altar at 0.45. */
async function lay(ctx: Ctx, q: Bot, al: Altar, lines: string[] = []): Promise<boolean> {
  await q.cmd('time 0.45');
  await go(q, al.x + 2.5, al.z + 0.5);
  await hold(q, 'heartroot');
  let sh = await ctx.shared();
  // the host refuses a use on ground it does not simulate yet: she tries again while it comes in
  for (let i = 0; i < 8 && !sh.night?.held?.length; i++) {
    await q.use(al.x, al.y, al.z);
    for (let j = 0; j < 4 && !sh.night?.held?.length; j++) { await q.wait(250); sh = await ctx.shared(); }
  }
  const ok = !!sh.night?.held?.some((h) => h.n === 1 && h.k === 1);
  ctx.check(ok, `${q.name} lays a heartroot: the stone is held (${JSON.stringify(sh.night?.held?.map((h) => [h.n, h.k, h.H]))}; ${lines.slice(-3).join(' / ')}; at ${q.body.x.toFixed(1)} ${q.body.y.toFixed(1)} ${q.body.z.toFixed(1)}, hand ${q.invc.inv.slots[q.invc.inv.sel]?.k}, altar ${al.x} ${al.y} ${al.z} ${q.vox.getBlock(al.x, al.y, al.z)}, ${JSON.stringify((await ctx.players()).find((p) => p.name === q.name)?.state)})`);
  return ok;
}
/** The point `inside` strides inside the edge on road `i` of the held stone, as the mirror gives it: 50 in, the road's
 *  count comes up for a bot there (64), and the ground there has come in with the stone's. */
function road(q: Bot, al: Altar, i: number, inside = 50): [number, number] {
  const h = q.rpg.held[0], a = (((h?.[6] ?? 0) + 90 * i) * Math.PI) / 180, r = REACH[1] - inside;
  return [al.x + 0.5 + Math.sin(a) * r, al.z + 0.5 + Math.cos(a) * r];
}
/** `q` is set on the highest standing place of the column at (x, z), as the bot holds it once the place has come in. */
async function go(q: Bot, x: number, z: number): Promise<void> {
  await q.cmd(`tp ${x.toFixed(1)} ${Math.round(q.body.y) + 40} ${z.toFixed(1)}`); await q.loaded();
  const bx = Math.floor(x), bz = Math.floor(z), open = (h: number): boolean => { const id = q.vox.getBlock(bx, h, bz); return !T_SOLID[id] && !T_LIQUID[id]; };
  // the column may come in a moment after the bot is ready: never set it down before there is ground under it
  let y = 2;
  for (let i = 0; i < 30 && y <= 2; i++) {
    for (y = 249; y > 2 && !(T_SOLID[q.vox.getBlock(bx, y - 1, bz)] && open(y) && open(y + 1)); y--);
    if (y <= 2) await q.wait(300);
  }
  if (y <= 2) {
    // open water: a raft of stone on it to stand on
    let w = 249;
    while (w > 2 && !T_LIQUID[q.vox.getBlock(bx, w, bz)]) w--;
    if (w <= 2) throw new Error(`${q.name}: no ground at ${bx} ${bz}`);
    await q.cmd(`fill ${bx - 1} ${w} ${bz - 1} ${bx + 1} ${w} ${bz + 1} stone`);
    y = w + 1;
  }
  await q.cmd(`tp ${x.toFixed(1)} ${y} ${z.toFixed(1)}`); await q.loaded();
}

export default async function loop(ctx: Ctx): Promise<void> {
  const names = ['Ada', 'Bea', 'Cleo', 'Dev'], crew = names.map((n) => paced(ctx.bot(new Bot(n))));
  const [a, b, c] = crew;
  await Promise.all(crew.map((q) => q.connect(ctx.url)));
  const said = crew.map(told);
  await Promise.all(crew.map((q) => q.loaded()));
  const al = await ready(ctx, crew);
  if (!al || !(await sit(ctx, a, al))) return;
  for (const q of crew) await go(q, al.x + 3.5, al.z + 3.5);
  if (!(await lay(ctx, b, al))) return;

  // ---- the night: the hand falls in every mirror; each bot goes to a road ----
  await a.cmd('time 0.53');
  await a.until(() => crew.every((q) => q.rpg.held.length === 1), 8000, 'the held mirrors').catch(() => {});
  const H0 = crew.map((q) => q.rpg.held[0]?.[4] ?? 0);
  await a.wait(4000);
  const H1 = crew.map((q) => q.rpg.held[0]?.[4] ?? 0);
  ctx.check(crew.every((q, i) => H1[i] < H0[i] && H0[i] <= 100), `the hand falls in each mirror (${H0.join(' ')} to ${H1.join(' ')})`);
  const open = a.rpg.held[0];
  ctx.check(!!open && open.slice(7).every((n) => n > 0), `four in the reach open all four roads (${open?.slice(7).join(' ')})`);
  for (let i = 0; i < 4; i++) { const [x, z] = road(crew[i], al, i); await go(crew[i], x, z); }
  await a.wait(4000);
  // a road with a bot near gives its count up as bodies outside the edge (a road over open water keeps it)
  const up = (await ctx.mobs(0)).filter((m) => [0, 1, 2, 3].some((i) => { const [x, z] = road(a, al, i, -4); return Math.hypot(m.x - x, m.z - z) < 14; }));
  ctx.check(up.length > 0, `the counts come up as bodies at the roads (${up.length}; counts ${a.rpg.held[0]?.slice(7).join(' ')})`);
  await a.cmd('kill');
  const at = await ctx.players();
  ctx.check(at.every((q) => !q.dead && Math.hypot(q.x - al.x - 0.5, q.z - al.z - 0.5) < REACH[1]), `all four stand inside the reach at their roads (${at.map((q) => q.name + ' ' + Math.round(Math.hypot(q.x - al.x - 0.5, q.z - al.z - 0.5)) + (q.dead ? ' fallen' : '')).join(', ')})`);
  await a.cmd('time 0.979');
  await Promise.all(crew.map((q, i) => q.until(() => said[i].includes(PAID), 8000, 'the pay').catch(() => {})));
  for (let i = 0; i < 4; i++) ctx.check(said[i].includes(PAID), `${names[i]} is paid 350`);
  let sh = await ctx.shared();
  ctx.check(sh.spent.length === 1 && sh.spent[0].x === al.x && sh.spent[0].z === al.z, `the Spent Charge lies on the altar (${JSON.stringify(sh.spent)})`);

  // ---- Cleo takes the Spent Charge and draws ----
  await c.cmd('time 1.1');
  await go(c, al.x + 2.5, al.z + 0.5);
  await bare(c);
  for (let i = 0; i < 6 && c.count('spent_charge') < 1; i++) { await c.use(al.x, al.y, al.z); await c.wait(500); }
  await c.until(() => c.count('spent_charge') > 0, 5000, 'the charge').catch(() => {});
  ctx.check(c.count('spent_charge') === 1, 'Cleo carries the Spent Charge');
  await c.wait(2000);
  const cp = (await ctx.players()).find((q) => q.name === 'Cleo');
  ctx.check(!!cp?.ps.some((s) => s[0] === 'draw'), `and she is drawing (${JSON.stringify(cp?.ps)})`);
  ctx.check((await ctx.shared()).spent.length === 0, 'the altar is bare');

  // ---- the next dusk they hold again: no raid ----
  if (!(await sit(ctx, a, al, said[0]))) return;
  for (const q of crew) await go(q, al.x + 3.5, al.z + 3.5);
  if (!(await lay(ctx, b, al))) return;
  await a.cmd('time 0.4995');
  await a.wait(3000);
  sh = await ctx.shared();
  ctx.check(hour(sh.clock) > 0.5 && sh.event.a === null, `the next dusk passes and no raid starts (${sh.event.a})`);

  // ---- a restart in the night keeps the held stone ----
  await a.cmd('time 0.7');
  await a.wait(2000);
  const before = (await ctx.shared()).night?.held?.[0];
  await ctx.restart({ samePort: true });
  const after = (await ctx.shared()).night?.held?.[0];
  ctx.check(!!before && !!after && after.n === before.n && after.x === before.x && after.k === before.k && Math.abs(after.H - before.H) < 5, `the restart keeps the held stone (${before?.H} to ${after?.H})`);
}

export async function loop1(ctx: Ctx): Promise<void> {
  const a = paced(ctx.bot(new Bot('Ada')));
  await a.connect(ctx.url); await a.loaded();
  const said = told(a);
  const al = await ready(ctx, [a]);
  if (!al || !(await sit(ctx, a, al))) return;
  await go(a, al.x + 3.5, al.z + 3.5);
  if (!(await lay(ctx, a, al, said))) return;
  await a.cmd('gear 5');
  // ---- a whole night alone: she walks between the two roads and the feeders that come up are put down ----
  await a.cmd('time 0.515');
  await a.until(() => a.rpg.held.length === 1, 8000, 'the mirror').catch(() => {});
  let i = 0, last = 0, H = 0;
  for (;;) {
    const sh = await ctx.shared(), t = hour(sh.clock);
    if (t >= 0.98 || t < 0.4 || !sh.night?.held?.length) break;
    H = sh.night.held[0].H;
    if (performance.now() - last > 14000) { last = performance.now(); const [x, z] = road(a, al, i++ % 2); await go(a, x, z); }
    await a.wait(2500);
    await a.cmd('kill');
  }
  await a.until(() => said.includes(PAID), 8000, 'the pay').catch(() => {});
  const sh = await ctx.shared();
  ctx.check(H > 0, `the hand is above 0 at first light (${H.toFixed(1)})`);
  ctx.check(said.includes(PAID), 'the night held to first light: Ada is paid 350');
  ctx.check(sh.spent.length === 1, 'the Spent Charge lies on the altar');
}
