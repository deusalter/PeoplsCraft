// Scenario map (docs/rpg/DESIGN.md 10.10): the map, marks and travel. Ada and Bea go 300 strides apart and each bot's
// known mirror is the host's; Ada sets a mark that Bea's mirror has, and Bea removes it; Cleo joins late and has the
// known cells and the marks in her welcome; Ada strikes a creature and her travel is refused, and 15 s later it takes her
// to her bed; Bea lays a bedroll 300 strides off, both lay a hand on it and go home, and both travel to the camp; Ada's
// map model lists both near ends there; a restart keeps the known cells and the near ends.
// `--bots 1`: Ada alone does every part a single player can; her welcome after the restart stands for the late join.
import { tx } from '../../src/core/text';
import type { Member } from '../../src/client/social';
import { MOB_LIST } from '../../src/data/mobs';
import type { PlayerInfo, S2COf } from '../../src/net/protocol';
import { playerIdOf } from '../../src/sim/identity';
import { mapModel } from '../../src/ui/models/map';
import { Climate } from '../../src/world/gen/climate';
import { Bot } from '../bot/bot';
import type { Ctx, HostShared } from '../bot/runner';
import { fills, held } from './arena';
import { calm } from './site';

const SHADE = MOB_LIST.findIndex((m) => m.key === 'gloomshade');
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };

/** Every toast a bot is shown. */
function toasts(q: Bot): string[] { const l: string[] = []; q.on('fx', (m: S2COf<'fx'>) => { for (const e of m.l) if (e[0] === 't') l.push(String(e[1])); }); return l; }
/** The roster as the bot is told it. */
function roster(q: Bot): Map<number, PlayerInfo> {
  const r = new Map<number, PlayerInfo>();
  q.on('welcome', (m) => { r.clear(); for (const p of m.players) r.set(p.slot, p); });
  q.on('pl', (m) => { for (const p of [...(m.add ?? []), ...(m.upd ?? [])]) r.set(p.slot, p); for (const s of m.del ?? []) r.delete(s); });
  return r;
}
const sameKnown = (q: Bot, s: HostShared): boolean => JSON.stringify(sortKnown(q.rpg.known.toWire())) === JSON.stringify(sortKnown(s.known));
const sortKnown = (w: Record<string, string>[]): [string, string][][] => w.map((r) => Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)));
/** Creative on or off, whatever it was: on, a body flies and no fall hurts it. A client has five commands a second (RATE.cmd). */
async function creative(q: Bot, on: boolean): Promise<void> {
  await q.wait(300);
  if ((await q.cmd('creative')) !== 'creative ' + on) { await q.wait(300); await q.cmd('creative'); }
}
const cellsOf = (w: Record<string, string>[]): number => w.reduce((n, r) => n + Object.keys(r).length, 0);

export default async function map(ctx: Ctx): Promise<void> {
  const crew = Number(flag(ctx.args, '--bots', '2')) > 1;
  const a = ctx.bot(new Bot('Ada')), b = crew ? ctx.bot(new Bot('Bea')) : null, all = b ? [a, b] : [a];
  const joins = all.map((q) => q.connect(ctx.url));
  const ta = toasts(a), ra = roster(a);
  await Promise.all(joins);
  await Promise.all(all.map((q) => q.loaded()));
  await calm(ctx, all);
  await a.wait(1100);
  for (const q of all) { await q.cmd('time day'); await creative(q, true); }
  const ws = (await ctx.shared()).spawn, ida = playerIdOf(a.token)!, g0 = Math.round(a.body.y) - 1;
  ctx.log(`${crew ? 'Ada and Bea' : 'Ada alone'}; world spawn ${ws[0]} ${ws[1]}`);

  // ---- going apart: every second each one's ground becomes known to the crew ----
  const hop = async (q: Bot, x: number, z: number): Promise<void> => {
    ctx.check((await q.cmd(`tp ${x + 0.5} ${g0 + 30} ${z + 0.5}`)) === tx('cmd:teleported'), `${q.name} goes to ${x} ${z}`);
    await q.wait(1300);
  };
  for (let k = 1; k <= 3; k++) await Promise.all([hop(a, ws[0] - 50 * k, ws[1]), ...(b ? [hop(b, ws[0] + 50 * k, ws[1])] : [])]);
  await a.wait(1500);
  let sh = await ctx.shared();
  ctx.check(cellsOf(sh.known) > 0 && Object.keys(sh.known[0]).length >= 2, `the host knows ${Object.keys(sh.known[0]).length} regions of the living ground`);
  for (const q of all) ctx.check(sameKnown(q, sh), `${q.name}'s known mirror is the host's`);
  const far = (x: number, z: number): boolean => a.rpg.known.has(0, Math.floor(x / 32), Math.floor(z / 32));
  ctx.check(far(ws[0] - 150, ws[1]) && (!b || far(ws[0] + 150, ws[1])), 'the ground round each end of the way is known to Ada');

  // ---- marks: Ada sets one, the other mirror has it, and it is removed by the other ----
  const other = b ?? a;
  a.send({ t: 'mark', d: 0, x: ws[0] + 10, z: ws[1] - 20, i: 2 });
  await other.until(() => other.rpg.marks.length === 1, 5000, 'the mark').catch(() => {});
  const mk = other.rpg.marks[0];
  ctx.check(!!mk && mk[2] === ws[0] + 10 && mk[3] === ws[1] - 20 && mk[4] === 2 && mk[5] === a.slot, `${other.name}'s mirror has Ada's mark, set by her seat (${JSON.stringify(mk)})`);
  sh = await ctx.shared();
  ctx.check(sh.marks.length === 1 && sh.marks[0].by === ida, 'the host holds it, by Ada\'s record id');
  other.send({ t: 'unmark', id: mk?.[0] ?? 1 });
  await a.until(() => a.rpg.marks.length === 0 && other.rpg.marks.length === 0, 5000, 'the mark gone').catch(() => {});
  sh = await ctx.shared();
  ctx.check(a.rpg.marks.length === 0 && other.rpg.marks.length === 0 && sh.marks.length === 0, `${other.name} removed it, for everyone`);
  other.send({ t: 'mark', d: 0, x: ws[0] - 100, z: ws[1] + 5, i: 6 });
  await a.until(() => a.rpg.marks.length === 1, 5000, 'the second mark').catch(() => {});

  // ---- a late arrival has it all in the welcome (alone, the welcome after the restart shows it) ----
  if (crew) {
    const late = ctx.bot(new Bot('Cleo'));
    let welcomeKnown = '', welcomeMarks = '';
    const joining = late.connect(ctx.url);
    late.on('welcome', (m) => { welcomeKnown = JSON.stringify(sortKnown(m.known)); welcomeMarks = JSON.stringify(m.marks.map((q) => q.slice(0, 5))); });
    await joining;
    sh = await ctx.shared();
    ctx.check(welcomeKnown === JSON.stringify(sortKnown(sh.known)), `Cleo's welcome carries the known cells (${cellsOf(sh.known)} regions)`);
    ctx.check(welcomeMarks === JSON.stringify(sh.marks.map((q) => [q.id, q.d, q.x, q.z, q.i])), `and the marks (${welcomeMarks})`);
    late.bye();
  }
  const ada = a, tA = ta, rA = ra;
  /** A floor of stone at (x, z) at the height of the spawn's ground, with the bot standing on it: the cell of its feet. */
  const floor = async (q: Bot, x: number, z: number): Promise<[number, number, number]> => {
    await creative(q, true);
    await q.cmd(`tp ${x + 0.5} ${g0 + 12} ${z + 0.5}`); await q.loaded();
    await held(ctx, x - 5, z - 5, x + 5, z + 5);
    await fills(ctx, q, [[x - 4, g0 - 2, z - 4, x + 4, g0, z + 4, 'stone'], [x - 4, g0 + 1, z - 4, x + 4, g0 + 8, z + 4, 'air']]);
    await q.wait(400);
    await creative(q, true);
    await q.cmd(`tp ${x + 0.5} ${g0 + 1.01} ${z + 0.5}`);
    await q.until(() => q.ready && Math.abs(q.body.x - (x + 0.5)) < 0.3, 5000, 'the teleport').catch(() => {});
    await creative(q, false);
    await q.until(() => q.ready && q.body.onGround && Math.abs(q.body.x - (x + 0.5)) < 0.3 && Math.abs(q.body.y - (g0 + 1)) < 0.05, 15000, 'the floor').catch(() => {});
    ctx.check(q.body.onGround && Math.abs(q.body.y - (g0 + 1)) < 0.05, `${q.name} stands on a floor at ${x} ${g0 + 1} ${z}`);
    return [x, g0 + 1, z];
  };

  // ---- Ada's bed on a pad near the spawn, and the stone ----
  const homeX = ws[0] + 20, homeZ = ws[1] + 20;
  const h = await floor(ada, homeX, homeZ);
  const BED: [number, number, number] = [h[0] + 2, h[1], h[2]];
  await ada.cmd('give bedroll 1'); await ada.cmd('give recall_stone 1');
  await ada.until(() => ada.count('bedroll') > 0 && ada.count('recall_stone') > 0, 5000, 'bedroll and stone');
  await ada.place(...BED, 'bedroll');
  await ada.use(...BED);
  await ada.until(() => ada.invc.bed?.join() === BED.join(), 5000, 'the bed').catch(() => {});
  ctx.check(ada.invc.bed?.join() === BED.join(), `Ada's bed is at ${BED.join(' ')}`);

  // ---- a blow on a creature holds travel; 15 s later it goes ----
  const awayX = homeX - 60;
  const w = await floor(ada, awayX, homeZ);
  await ada.cmd('freeze on'); await ada.cmd('clearmobs');
  await ada.cmd(`spawnat gloomshade ${w[0] + 2.0} ${w[1] + 0.05} ${w[2] + 0.5}`);
  await ada.until(() => ada.mobs.some((q) => q.def === SHADE), 5000, 'the creature in view');
  const f0 = ada.floaters.length;
  for (let k = 0; k < 6 && ada.floaters.length === f0; k++) {
    const m = ada.mobs.filter((q) => q.def === SHADE).sort((p, q) => Math.hypot(p.x - ada.body.x, p.z - ada.body.z) - Math.hypot(q.x - ada.body.x, q.z - ada.body.z))[0];
    if (m) ada.attack(m.id);
    await ada.wait(700);
    if (ada.floaters.length === f0) ctx.log(`no blow yet: Ada ${ada.body.x.toFixed(1)} ${ada.body.y.toFixed(1)} ${ada.body.z.toFixed(1)}, creature ${m ? `${m.x.toFixed(1)} ${m.y.toFixed(1)} ${m.z.toFixed(1)}` : 'none'}, host ${JSON.stringify((await ctx.mobs()).map((q) => [q.key, q.x, q.y, q.z, q.hp]))}`);
  }
  ctx.check(ada.floaters.length > f0, `Ada's blow landed (${ada.floaters.slice(f0).map((f) => f.text).join(' ')})`);
  await ada.cmd('clearmobs');
  const n0 = tA.length, at0 = ada.body.x;
  ada.send({ t: 'travel' });
  await ada.until(() => tA.slice(n0).includes(tx('map.ui:fight')), 5000, 'the refusal').catch(() => {});
  ctx.check(tA.slice(n0).includes(tx('map.ui:fight')) && Math.abs(ada.body.x - at0) < 1, `right after the blow travel is refused: "${tA.slice(n0).join(' | ')}"`);
  await ada.wait(15000);
  ada.send({ t: 'travel' });
  const atBed = (q: Bot, at: readonly number[]): boolean => q.ready && Math.hypot(q.body.x - (at[0] + 0.5), q.body.z - (at[2] + 0.5)) < 2.5;
  await ada.until(() => atBed(ada, BED), 15000, 'home').catch(() => {});
  ctx.check(atBed(ada, BED), `15 s later it takes her to her bed (${ada.body.x.toFixed(1)} ${ada.body.z.toFixed(1)})`);
  const warmUntil = performance.now() + 30000;

  // ---- a camp 300 strides off: both lay a hand on it, go home, and travel there ----
  const builder = b ?? ada, campX = ws[0] + 320, campZ = ws[1] - 40;
  const c = await floor(builder, campX, campZ);
  const CAMP: [number, number, number] = [c[0] + 2, c[1], c[2]];
  await builder.cmd('give bedroll 1');
  await builder.until(() => builder.count('bedroll') > 0, 5000, 'the camp bedroll');
  await builder.place(...CAMP, 'bedroll');
  await builder.use(...CAMP);
  if (b) {
    await ada.cmd(`tp ${c[0] - 1.5} ${c[1] + 0.01} ${c[2] + 0.5}`); await ada.loaded(); await ada.settle();
    await ada.use(...CAMP);
  }
  const hosts = async (): Promise<{ a?: number[] | null; b?: number[] | null }> => { const l = await ctx.players(); return { a: l.find((p) => p.id === ida)?.bed, b: b ? l.find((p) => p.id === playerIdOf(b.token))?.bed : null }; };
  await sleep(600);
  let hb = await hosts();
  ctx.check(hb.a?.join() === CAMP.join() && (!b || hb.b?.join() === CAMP.join()), `${b ? 'both' : 'Ada'} laid a hand on the camp bedroll at ${CAMP.join(' ')}`);
  // home, on foot or by gate as the crew would: put back by the spawn
  for (const q of b ? [ada, b] : [ada]) { await q.cmd(`tp ${h[0] - 1.5} ${h[1] + 0.01} ${h[2] - 2.5}`); await q.loaded(); }
  if (b) { await b.cmd('give recall_stone 1'); await b.until(() => b.count('recall_stone') > 0, 5000, 'Bea\'s stone'); }
  const left = warmUntil - performance.now();
  if (left > 0) { ctx.log(`Ada's stone cools ${Math.ceil(left / 1000)} s more`); await sleep(left + 300); }
  for (const q of b ? [ada, b] : [ada]) q.send({ t: 'travel' });
  for (const q of b ? [ada, b] : [ada]) await q.until(() => atBed(q, CAMP), 15000, 'the camp').catch(() => {});
  for (const q of b ? [ada, b] : [ada]) ctx.check(atBed(q, CAMP), `${q.name} travels to the camp (${q.body.x.toFixed(1)} ${q.body.z.toFixed(1)})`);

  // ---- Ada's map lists the near ends there ----
  await sleep(1500);
  const members: Member[] = [...rA.values()].map((p) => ({ ...p, self: p.slot === ada.slot, x: 0, z: 0, placed: false, flags: -1, lost: false }));
  const model = mapModel({
    seed: ada.seed, gen: ada.gen, climate: new Climate(ada.seed), rpg: ada.rpg, members, pings: [], me: { dim: ada.dim, x: ada.body.x, z: ada.body.z, yaw: ada.body.yaw },
    bed: ada.invc.bed, fall: ada.invc.deathAt, flags: ada.flags, tab: 0, scale: 4, players: [], inv: ada.invc.inv, recallT: ada.invc.recallT,
  });
  const ends = model.nearEnds.filter((e) => e.x === CAMP[0] && e.z === CAMP[2]);
  ctx.check(ends.length === all.length && ends.some((e) => e.mine), `Ada's map lists ${ends.map((e) => e.name + (e.mine ? ' (hers)' : '')).join(', ')} at the camp`);
  ctx.check(model.marks.length === 1 && model.cells(campX - 300, campZ - 300, campX + 300, campZ + 300).length > 0, `her map has the mark and the walked cells round the camp (${model.cells(campX - 300, campZ - 300, campX + 300, campZ + 300).length})`);
  ctx.check(!model.travel.can && model.travel.cooling > 0 && model.travel.why === tx('map.ui:cooling', { s: model.travel.cooling }), `and says the stone is cooling (${model.travel.why})`);

  // ---- a restart keeps what is known and the near ends ----
  const before = await ctx.shared();
  for (const q of b ? [ada, b] : [ada]) q.bye();
  await sleep(1500);
  await ctx.restart();
  const back = ctx.bot(new Bot('Ada', ada.token));
  let backKnown = '';
  const rejoin = back.connect(ctx.url);
  let backMarks = '';
  back.on('welcome', (m) => { backKnown = JSON.stringify(sortKnown(m.known)); backMarks = JSON.stringify(m.marks.map((q) => q.slice(0, 5))); });
  await rejoin;
  const after = await ctx.shared();
  ctx.check(JSON.stringify(sortKnown(after.known)) === JSON.stringify(sortKnown(before.known)) && backKnown === JSON.stringify(sortKnown(before.known)), `after the restart the host and Ada's welcome know the same ${cellsOf(after.known)} regions`);
  ctx.check(after.marks.length === 1 && backMarks === JSON.stringify(after.marks.map((q) => [q.id, q.d, q.x, q.z, q.i])), `the mark is kept, and her welcome has it (${backMarks})`);
  hb = await hosts();
  if (b) {
    // Bea's record is on disk: read it by her coming back
    const bb = ctx.bot(new Bot('Bea', b.token)); await bb.connect(ctx.url); await sleep(500);
    hb = await hosts();
  }
  ctx.check(hb.a?.join() === CAMP.join() && (!b || hb.b?.join() === CAMP.join()), `the near ends are still the camp (${hb.a?.join(' ')}${b ? `; ${hb.b?.join(' ')}` : ''})`);
}
