// Scenario bossstay (docs/world/play/plan.md C.1 row 9 and C.3; ARCHITECTURE.md 7.9): a great feeder stays while anyone is on
// the floor to fight. Ada and Bram lay the offering on Vanahar's altar and fight it. Ada goes 100 blocks off, past the 80 of a
// valid target: the boss's target is then Bram, and it does not withdraw. Then Bram goes 100 blocks off as well: with
// nobody to fight it holds, and withdraws 10 s later, and not before.
import { playerIdOf } from '../../src/sim/identity';
import { Bot } from '../bot/bot';
import type { Ctx } from '../bot/runner';
import { OFFERING, flatDist, hitLog, hostBoss, lengthen, quiet, shooting, sleep, summon, toFar, walledWithCorridor } from './arena';

const BOW = 'umbrite_bow', TIER = 5;
/** 7.9: a valid target stands within LEASH_R of the altar; with none for HOLD_S the boss withdraws. */
const LEASH_R = 80, HOLD_S = 10;
/** How far each walks off, and how long the boss is watched with only Bram left: longer than HOLD_S, so a withdrawal would show. */
const OFF = 100, STAY_MS = 16000;

export default async function bossstay(ctx: Ctx): Promise<void> {
  const bots = ['Ada', 'Bram'].map((n) => ctx.bot(new Bot(n)));
  const [a, b] = bots;
  await Promise.all(bots.map((q) => q.connect(ctx.url)));
  await Promise.all(bots.map((q) => q.loaded()));
  const hits = hitLog(bots);
  await quiet(ctx, bots, TIER);
  await Promise.all(bots.map((q) => q.until(() => q.count(BOW) > 0 && q.count('arrow') > 0, 5000, 'the bow and arrows')));
  await a.goto(a.body.x, a.body.z);
  // the walled arena, with a floored corridor east of it out past where the two will stand
  const px = Math.floor(a.body.x), pz = Math.floor(a.body.z);
  const ar = await walledWithCorridor(ctx, a);
  await lengthen(ctx, b, ar, OFF);
  await Promise.all([a.goto(px + 0.5, pz + 0.5), b.goto(px - 1.5, pz + 0.5)]);
  ctx.check(flatDist(a.body.x, a.body.z, b.body.x, b.body.z) < 4, 'the two stand together by the altar');
  const altar = (q: Bot): number => flatDist(q.body.x, q.body.z, ar.ax + 0.5, ar.az + 0.5);

  // ---- both lay the bait and fight ----
  await summon(ctx, a, ar);
  const stop = shooting(bots, BOW, () => true, 1250);
  try {
    await Promise.all(bots.map((q) => q.until(() => hits.get(q)!.length >= 2, 30000, `${q.name}'s hits`).catch(() => {})));
  } finally { stop(); }
  for (const q of bots) ctx.check(hits.get(q)!.length >= 2, `${q.name} hit it ${hits.get(q)!.length} times`);
  const m0 = await hostBoss(ctx);
  if (!m0) throw new Error('no boss on the host');
  ctx.log(`the boss is after ${m0.tp} with both on the floor`);

  /** `q` goes OFF blocks east of the altar down the corridor, `dz` off its middle line. */
  const away = async (q: Bot, dz: number): Promise<void> => {
    await toFar(ctx, q, ar, dz, OFF);
    ctx.check(altar(q) > LEASH_R, `${q.name} stands ${altar(q).toFixed(1)} blocks from the altar, past the ${LEASH_R}`);
  };

  // ---- Ada walks off: the boss turns to Bram and stays ----
  await away(a, -1.5);
  const t1 = performance.now(), tps = new Set<string>();
  let gone1 = false, bramAt = -1;
  while (performance.now() - t1 < STAY_MS) {
    const m = await hostBoss(ctx);
    if (!m) { gone1 = true; break; }
    tps.add(String(m.tp));
    if (m.tp === b.name && bramAt < 0) bramAt = (performance.now() - t1) / 1000;
    await sleep(250);
  }
  ctx.check(!gone1, `with Bram on the floor the boss did not withdraw in ${(STAY_MS / 1000).toFixed(0)} s`);
  ctx.check(bramAt >= 0 && bramAt < 1.5, `its target was Bram ${bramAt.toFixed(2)} s after Ada left`);
  ctx.check(!tps.has(a.name), `and never Ada while she was off (targets seen: ${[...tps].join(', ')})`);
  ctx.check(altar(b) <= LEASH_R, `Bram stood ${altar(b).toFixed(1)} blocks from the altar`);

  // ---- Bram walks off too: the boss holds, and goes HOLD_S later ----
  await away(b, 1.5);
  const t2 = performance.now();
  let goneAt = -1, held = 0, lastSeen = 0;
  while (performance.now() - t2 < 30000) {
    const m = await hostBoss(ctx);
    if (!m) { goneAt = (performance.now() - t2) / 1000; break; }
    held = Math.max(held, m.holdT ?? 0); lastSeen = (performance.now() - t2) / 1000;
    await sleep(100);
  }
  ctx.check(goneAt > 0, `the boss withdrew once nobody was on the floor (${goneAt.toFixed(1)} s after Bram stood off)`);
  ctx.check(held >= HOLD_S - 0.6, `it held ${held.toFixed(2)} s for want of a target before it went (${HOLD_S})`);
  ctx.check(lastSeen >= HOLD_S - 1.5 && goneAt <= HOLD_S + 3, `not before: still there ${lastSeen.toFixed(1)} s on, gone at ${goneAt.toFixed(1)} s`);
  const sh = await ctx.shared();
  ctx.check(sh.summons.length === 0, `the summons entry is gone (${sh.summons.length})`);
  // a fight both left while connected is no lost connection: the offering does not come back (7.9)
  ctx.check(a.count(OFFERING) === 0 && !sh.owed[playerIdOf(a.token)!], 'and no offering comes back');
  for (const q of bots) ctx.check(q.counts.deaths === 0, `${q.name}: ${q.counts.deaths} deaths`);
}
