// Scenario soak (11, Stage 6): bots that each hold a view of 12 chunks wander, mine, build (pillar jumps included) and
// fight on a field levelled round the spawn, with the world's own creatures about and more called up beside them. Every
// 10 s one row goes to out/soak.csv: the host's step time and phase timers since the row before, its memory, any backlog
// its clock gave up, its active creatures, shots and drops, and for each bot the bytes the host sent it by stream since
// the row before and its corrections and `rej` so far. At the end each bot's chunks are hashed against the host's, and
// one line per criterion of the Stage 6 soak row says PASS or FAIL.
//
//   npm run scenario -- soak [--minutes 30] [--bots 8] [--csv out/soak.csv]
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { BLOCKS, T_SOLID } from '../../src/data/blocks';
import { item } from '../../src/data/items';
import { MOB_LIST } from '../../src/data/mobs';
import { STREAMS, type Stream } from '../../src/net/transport';
import { PHASES, quantilesOf } from '../../src/sim/phases';
import { attackRate } from '../../src/sim/rules';
import { Bot } from '../bot/bot';
import type { Ctx, Stats } from '../bot/runner';
import { fills, held } from './arena';
import { tx } from '../../src/core/text';

const NAMES = ['Ada', 'Bram', 'Cyd', 'Dag', 'Eir', 'Fen', 'Gro', 'Hal', 'Ise', 'Jor', 'Kai', 'Liv'];
const VIEW = 12, SAMPLE_MS = 10000;
/** The field: half its size along x and z; feet stand at g + 1 and the sky is clear to g + AIR. */
const HX = 36, HZ = 20, AIR = 12, MARGIN = 3;
/** Creatures a bot calls up beside it when none is near, at most one each SPAWN_MS: a walker, an archer, a flyer that
 *  throws embers. */
const CALLED = ['thornling', 'rustbound', 'cinder_wisp'], SPAWN_MS = 40000;
const PILLAR = 3, BUILD = 'oak_planks', DIRT = 'dirt';

const flag = (args: string[], k: string, d: string): string => { const i = args.indexOf(k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const mb = (b: number): number => Math.round(b / 1048576 * 10) / 10;
const bytesOf = (c: Record<Stream, number>): Record<Stream, number> => Object.fromEntries(STREAMS.map((k) => [k, c[k]])) as Record<Stream, number>;
const f3 = (v: number): string => (Math.round(v * 1000) / 1000).toString();
/** A control beside the host (D60): a separate process that runs the same job of about 2 ms 60 times a second and says
 *  each second how long the slowest run took and how many took over 25 ms. The job touches no memory, so a long run is
 *  the machine not running the process, and the same stall in a host step is not the host's code. */
const PROBE = `let x = 0, max = 0, over = 0;
setInterval(() => { const a = performance.now(); for (let i = 0; i < 60000; i++) x = (x * 1664525 + 1013904223) >>> 0;
  const d = performance.now() - a; if (d > max) max = d; if (d > 25) over++; }, 1000 / 60);
setInterval(() => { process.stdout.write(max.toFixed(3) + ' ' + over + ' ' + (x & 1) + '\\n'); max = 0; over = 0; }, 1000);`;

interface Field { px: number; pz: number; g: number }

export default async function soak(ctx: Ctx): Promise<void> {
  const minutes = Number(flag(ctx.args, '--minutes', '30')), count = Math.floor(Number(flag(ctx.args, '--bots', '8')));
  const csv = resolve(flag(ctx.args, '--csv', 'out/soak.csv'));
  if (!(minutes > 0) || !(count >= 1 && count <= NAMES.length)) throw new Error(`--minutes takes a number above 0 and --bots 1 to ${NAMES.length}`);
  const bots = NAMES.slice(0, count).map((n) => ctx.bot(new Bot(n)));
  for (const q of bots) q.view = VIEW;
  await Promise.all(bots.map((q) => q.connect(ctx.url, undefined, VIEW)));
  await Promise.all(bots.map((q) => q.loaded(120000)));
  const a = bots[0];
  ctx.log(`${count} bots in play at view ${VIEW}; the soak runs ${minutes} min`);

  // ---- the field, the kits, a home for each ----
  const fd: Field = { px: Math.floor(a.body.x), pz: Math.floor(a.body.z), g: Math.round(a.body.y) - 1 };
  const { px, pz, g } = fd;
  await held(ctx, px - HX, pz - HZ, px + HX, pz + HZ);
  await fills(ctx, a, [
    [px - HX, g - 3, pz - HZ, px + HX, g - 1, pz + HZ, 'stone'], [px - HX, g, pz - HZ, px + HX, g, pz + HZ, DIRT],
    // two halves: the whole box of air is over the fill limit
    [px - HX, g + 1, pz - HZ, px - 1, g + AIR, pz + HZ, 'air'], [px, g + 1, pz - HZ, px + HX, g + AIR, pz + HZ, 'air'],
  ]);
  for (const q of bots) {
    // the blocks first, so that they land in the hotbar before the kit fills it
    for (const c of [`give ${DIRT} 64`, `give ${BUILD} 32`, 'gear 2', 'god on']) { await q.cmd(c); await q.wait(250); }
  }
  await Promise.all(bots.map((q) => q.until(() => q.hotbar(DIRT) >= 0 && q.hotbar(BUILD) >= 0 && q.count('arrow') > 0, 5000, 'the kit')));
  const homes = bots.map((_, i) => [px + Math.round(-27 + (i % 4) * 18), pz + (i < 4 ? -10 : 10)] as const);
  for (let i = 0; i < count; i++) {
    const q = bots[i], [hx, hz] = homes[i];
    ctx.check((await q.cmd(`tp ${hx + 0.5} ${g + 1.01} ${hz + 0.5}`)) === tx('cmd:teleported'), `${q.name} goes to its home on the field`);
  }
  await Promise.all(bots.map((q, i) => q.until(() => q.ready && Math.hypot(q.body.x - homes[i][0] - 0.5, q.body.z - homes[i][1] - 0.5) < 1 && q.body.onGround, 10000, 'home')));
  await Promise.all(bots.map((q) => q.loaded(60000)));

  // ---- the run ----
  const base = new Map(bots.map((q) => [q, { tp: q.counts.corrections, rej: q.counts.rej, deaths: q.counts.deaths, welcomes: q.counts.welcomes }]));
  const fails: Record<string, number> = {}, done: Record<string, number> = {};
  const t0 = performance.now(), end = t0 + minutes * 60000;
  let stopping = false;
  const loops = bots.map((q, i) => life(q, homes[i], fd, () => stopping || performance.now() >= end, fails, done));
  const probe = spawn(process.execPath, ['-e', PROBE], { stdio: ['ignore', 'pipe', 'ignore'] });
  process.once('exit', () => probe.kill());
  let probeBuf = '', probeMax = 0, probeOver = 0, probeAllMax = 0, probeAllOver = 0;
  probe.stdout!.on('data', (b: Buffer) => {
    probeBuf += b.toString();
    let i: number;
    while ((i = probeBuf.indexOf('\n')) >= 0) {
      const [m, o] = probeBuf.slice(0, i).split(' ').map(Number); probeBuf = probeBuf.slice(i + 1);
      probeMax = Math.max(probeMax, m); probeOver += o; probeAllMax = Math.max(probeAllMax, m); probeAllOver += o;
    }
  });

  mkdirSync(dirname(csv), { recursive: true });
  const header = ['t_s', 'steps', 'step_p50', 'step_p99', 'step_max', ...PHASES.flatMap((k) => [`${k}_p50`, `${k}_p99`, `${k}_max`]),
    'rss_mb', 'heap_mb', 'skips', 'skipped_ms', 'saves', 'save_ms', 'save_sync_max_ms', 'gc_n', 'gc_ms', 'gc_max_ms', 'faults', 'preempted', 'mobs', 'projectiles', 'drops', 'refused_atk', 'refused_fire', 'refused_edit', 'online', 'probe_max_ms', 'probe_over25',
    ...bots.flatMap((q) => [...STREAMS.map((s) => `${q.name}_${s}`), `${q.name}_tp`, `${q.name}_rej`])];
  writeFileSync(csv, header.join(',') + '\n');
  const first = await ctx.stats();
  let steps = first.steps, skips0 = first.skips, skipped0 = first.skippedMs, skipsPrev = first.skips, skippedPrev = first.skippedMs;
  let gcPrev = { n: first.gcN, ms: first.gcMs, faults: first.faults, pre: first.preempted };
  const sent = new Map<string, { id: number; b: Record<Stream, number> }>();
  for (const c of first.conns) sent.set(c.name, { id: c.id, b: bytesOf(c) });
  const all: number[] = [], rss: { t: number; v: number }[] = [], p99s: number[] = [];
  let lost = 0, rows = 0, last: Stats = first;
  for (let next = t0 + SAMPLE_MS; next <= end + 1; next += SAMPLE_MS) {
    await sleep(Math.max(0, next - performance.now()));
    const st = await ctx.statsSince(steps);
    const fresh = st.steps - steps;
    // the host keeps 3,600 steps: a reading more than a minute late has lost the oldest of them
    if (fresh > (st.raw ?? []).length) lost += fresh - (st.raw ?? []).length;
    const raw = (st.raw ?? []).slice(0, fresh);
    all.push(...raw);
    const q = quantilesOf(Float64Array.from(raw).sort());
    steps = st.steps; p99s.push(q.p99);
    const t = (performance.now() - t0) / 1000;
    rss.push({ t, v: st.rss });
    const row: (string | number)[] = [t.toFixed(1), fresh, f3(q.p50), f3(q.p99), f3(q.max)];
    for (const k of PHASES) { const p = st.phases[k]; row.push(f3(p.p50), f3(p.p99), f3(p.max)); }
    row.push(mb(st.rss), mb(st.heap), st.skips - skipsPrev, f3(st.skippedMs - skippedPrev), st.saves, f3(st.saveMs), f3(st.saveSyncMs),
      st.gcN - gcPrev.n, f3(st.gcMs - gcPrev.ms), f3(st.gcMaxMs), st.faults - gcPrev.faults, st.preempted - gcPrev.pre, st.mobs, st.projectiles, st.drops,
      st.refused.atk, st.refused.fire, st.refused.edit, st.online, f3(probeMax), probeOver);
    probeMax = 0; probeOver = 0;
    skipsPrev = st.skips; skippedPrev = st.skippedMs; gcPrev = { n: st.gcN, ms: st.gcMs, faults: st.faults, pre: st.preempted };
    for (const b of bots) {
      const c = st.conns.find((x) => x.name === b.name), was = sent.get(b.name);
      for (const s of STREAMS) row.push(c ? c[s] - (was && was.id === c.id ? was.b[s] : 0) : 0);
      if (c) sent.set(b.name, { id: c.id, b: bytesOf(c) });
      row.push(b.counts.corrections - base.get(b)!.tp, b.counts.rej - base.get(b)!.rej);
    }
    appendFileSync(csv, row.join(',') + '\n');
    rows++; last = st;
    if (rows % 6 === 0) ctx.log(`${t.toFixed(0)} s: step p99 ${q.p99.toFixed(2)} max ${q.max.toFixed(2)} ms, creatures p99 ${st.phases.creatures.p99.toFixed(2)} ms, ` +
      `projectiles p99 ${st.phases.projectiles.p99.toFixed(2)} ms, rss ${mb(st.rss)} MB, ${st.mobs} creatures, ${st.projectiles} shots`);
  }
  stopping = true;
  probe.kill();
  await Promise.all(loops);
  ctx.log(`actions done: ${JSON.stringify(done)}; given up: ${JSON.stringify(fails)}`);

  // ---- the same world everywhere ----
  await Promise.all(bots.map((q) => q.settle(10000).catch(() => {})));
  await sleep(3000);
  let compared = 0, unequal: string[] = [];
  for (let attempt = 0; attempt < 5; attempt++) {
    compared = 0; unequal = [];
    for (const q of bots) {
      const mine = [...q.vox.chunks.values()].filter((c) => c.state === 2 && c.blocks);
      if (!mine.length) { unequal.push(`${q.name}: no chunk`); continue; }
      const xs = mine.map((c) => c.cx), zs = mine.map((c) => c.cz);
      const host = await ctx.hash(q.dim, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
      for (const c of mine) {
        compared++;
        const h = q.chunkHash(c.cx, c.cz), k = `${c.cx},${c.cz}`;
        if (h !== host[k]) unequal.push(`${q.name} ${k}: ${h} host ${host[k]}`);
      }
    }
    if (!unequal.length) break;
    // water still settling: a `b` on its way
    await sleep(1000);
  }

  // ---- the criteria of the Stage 6 soak row ----
  const sorted = Float64Array.from(all).sort(), whole = quantilesOf(sorted);
  const tp = bots.map((q) => q.counts.corrections - base.get(q)!.tp), rej = bots.map((q) => q.counts.rej - base.get(q)!.rej);
  const peak = Math.max(...rss.map((r) => r.v));
  // "flat": growth under 5 % over the last 10 minutes (6.6) and over the last 20; a run shorter than 30 minutes is judged
  // on its second half for both
  const med = (l: number[]): number => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)];
  const growthOver = (span: number): { span: number; r0: number; r1: number; g: number } => {
    const tail = rss.filter((r) => r.t >= rss[rss.length - 1].t - span);
    const r0 = med(tail.slice(0, 3).map((r) => r.v)), r1 = med(tail.slice(-3).map((r) => r.v));
    return { span, r0, r1, g: (r1 - r0) / r0 };
  };
  const flat = (minutes >= 30 ? [600, 1200] : [minutes * 30]).map(growthOver);
  const backlog = last.skips - skips0;
  const lines: [boolean, string][] = [
    [whole.p99 <= 10 && lost === 0, `step p99 <= 10 ms: ${whole.p99.toFixed(2)} ms over ${all.length} steps (worst 10 s p99 ${Math.max(...p99s).toFixed(2)} ms${lost ? `, ${lost} steps unread` : ''})`],
    [whole.max <= 25 && lost === 0, `step max <= 25 ms: ${whole.max.toFixed(2)} ms`],
    [backlog === 0, `no dropped backlog: ${backlog} skips, ${(last.skippedMs - skipped0).toFixed(0)} ms given up`],
    [peak < 600 * 1048576 && flat.every((f) => f.g < 0.05), `RSS < 600 MB and flat: peak ${mb(peak)} MB, ` +
      flat.map((f) => `${(f.g * 100).toFixed(1)} % over the last ${Math.round(f.span / 60)} min (${mb(f.r0)} to ${mb(f.r1)} MB)`).join(', ')],
    [tp.every((n) => n === 0), `zero tp corrections: ${bots.map((q, i) => `${q.name} ${tp[i]}`).join(', ')}`],
    [rej.every((n) => n === 0), `zero rej outside deliberate same-block races (there are none here): ${bots.map((q, i) => `${q.name} ${rej[i]}`).join(', ')}`],
    [!unequal.length && compared > 0, `equal world hashes at the end: ${compared - unequal.length} of ${compared} chunks equal on the bots and the host${unequal.length ? '; ' + unequal.slice(0, 8).join('; ') : ''}`],
  ];
  const ph = last.phases;
  ctx.log(`last minute's phases (p99/max ms): ${PHASES.map((k) => `${k} ${ph[k].p99.toFixed(2)}/${ph[k].max.toFixed(2)}`).join(', ')}`);
  ctx.log(`${last.saves} saves, the last ${last.saveMs.toFixed(1)} ms, at most ${last.saveSyncMs.toFixed(1)} ms holding the thread`);
  ctx.log(`${rows} rows in ${csv}; step errors ${last.stepErrors}; refused ${JSON.stringify(last.refused)}; deaths ${bots.map((q) => q.counts.deaths - base.get(q)!.deaths).join(' ')}; ` +
    `reconnects ${bots.map((q) => q.counts.welcomes - base.get(q)!.welcomes).join(' ')}; chunks held per bot ${bots.map((q) => q.vox.chunks.size).join(' ')}`);
  // not a criterion: what the machine did to a process that is not the host over the same time
  ctx.log(`control: a 2 ms job in a separate process ran up to ${probeAllMax.toFixed(2)} ms, ${probeAllOver} times over 25 ms`);
  for (const [ok, what] of lines) { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); ctx.check(ok, what); }
  ctx.check(rows >= Math.floor(minutes * 6), `${rows} samples taken, one every 10 s`);
}

/** One bot's life on the field until `over()`: wander, mine and fill back, set and take back a block, pillar up and mine
 *  down, and fight whatever hostile creature is near (calling one up now and then). An action that cannot be done where
 *  the bot stands is given up and counted; the next one starts from wherever it is. */
async function life(q: Bot, home: readonly [number, number], fd: Field, over: () => boolean, fails: Record<string, number>, done: Record<string, number>): Promise<void> {
  let spawnAt = performance.now() - Math.random() * SPAWN_MS;
  const plan = ['wander', 'mine', 'wander', 'build', 'fight', 'wander', 'pillar', 'fight'];
  for (let i = Math.floor(Math.random() * plan.length); !over(); i++) {
    const what = plan[i % plan.length];
    if (!q.ready) { await sleep(500); continue; }
    try {
      if (what === 'wander') await wander(q, fd);
      else if (what === 'mine') await mineAndFill(q, fd);
      else if (what === 'build') await build(q);
      else if (what === 'pillar') await pillarUp(q, fd);
      else {
        if (!hostile(q, 16) && performance.now() - spawnAt > SPAWN_MS && near(q, home, 30)) { spawnAt = performance.now(); await q.cmd(`spawn ${CALLED[Math.floor(Math.random() * CALLED.length)]}`); }
        await fight(q, over);
      }
      done[what] = (done[what] ?? 0) + 1;
    } catch (e) {
      fails[what] = (fails[what] ?? 0) + 1;
      if (process.env.BOT_DEBUG) console.log(`${q.name}: ${what} given up: ${e instanceof Error ? e.message : String(e)}`);
      q.keys.releaseAll();
    }
    // god mode does not stop starving, and a starved bot dies and goes on acting dead: a player would eat
    if (q.invc.stats.hunger < 8) await q.cmd('heal').catch(() => '');
    if (q.count(DIRT) < 16) await q.cmd(`give ${DIRT} 32`).catch(() => '');
    if (q.count(BUILD) < 8) await q.cmd(`give ${BUILD} 16`).catch(() => '');
    await sleep(rand(200, 600));
  }
  q.keys.releaseAll();
}

const near = (q: Bot, p: readonly [number, number], r: number): boolean => Math.hypot(q.body.x - p[0], q.body.z - p[1]) < r;
const onField = (fd: Field, x: number, z: number): boolean => Math.abs(x - fd.px) <= HX - MARGIN && Math.abs(z - fd.pz) <= HZ - MARGIN;

async function wander(q: Bot, fd: Field): Promise<void> {
  // anywhere on the field: up to 4 chunks across, so the view's ring of subscriptions turns over
  let x = 0, z = 0;
  for (let n = 0; n < 10; n++) {
    x = Math.floor(fd.px + rand(-(HX - MARGIN), HX - MARGIN)) + 0.5; z = Math.floor(fd.pz + rand(-(HZ - MARGIN), HZ - MARGIN)) + 0.5;
    if (Math.hypot(x - q.body.x, z - q.body.z) < 30) break;
  }
  await q.goto(x, z, 20000);
}

/** Nobody stands in or beside the cell, as far as the latest snapshot knows: a placement into a body is refused. */
function clear(q: Bot, x: number, y: number, z: number): boolean {
  for (const m of q.mobs) if (Math.hypot(m.x - x - 0.5, m.z - z - 0.5) < 2.5 && Math.abs(m.y - y) < 3) return false;
  for (const p of q.players.values()) if (p.slot !== q.slot && Math.hypot(p.x - x - 0.5, p.z - z - 0.5) < 2 && Math.abs(p.y - y) < 3) return false;
  return true;
}
/** A cell beside the bot's feet at the floor's height `y`, holding a block, on the field and clear of bodies. */
function beside(q: Bot, fd: Field, y: number, want: (id: number) => boolean): [number, number, number] | null {
  const fx = Math.floor(q.body.x), fz = Math.floor(q.body.z), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5);
  for (const [dx, dz] of dirs) {
    const x = fx + dx, z = fz + dz;
    if (onField(fd, x, z) && want(q.vox.getBlock(x, y, z)) && clear(q, x, y, z)) return [x, y, z];
  }
  return null;
}
/** Stand in the middle of the cell the feet are in, so that nothing beside it touches the body. */
async function centre(q: Bot): Promise<void> { await q.goto(Math.floor(q.body.x) + 0.5, Math.floor(q.body.z) + 0.5, 5000); }

async function mineAndFill(q: Bot, fd: Field): Promise<void> {
  await centre(q);
  const y = Math.round(q.body.y) - 1, c = beside(q, fd, y, (id) => T_SOLID[id] === 1 && BLOCKS[id].hard >= 0 && BLOCKS[id].hard <= 2);
  if (!c) throw new Error('nothing to mine beside');
  await q.mine(...c);
  const below = q.vox.getBlock(c[0], y - 1, c[2]);
  const deep = T_SOLID[below] === 1 && BLOCKS[below].hard >= 0 && BLOCKS[below].hard <= 2 && Math.random() < 0.5;
  if (deep) await q.mine(c[0], y - 1, c[2]);
  await q.wait(rand(300, 900));
  // back-filled, the floor as it was for whoever walks here next, and only once nobody is in the
  // hole: a placement into a body is refused with a `rej`
  if (deep) { await whenClear(q, c[0], y - 1, c[2]); await q.place(c[0], y - 1, c[2], DIRT); }
  await whenClear(q, ...c);
  await q.place(...c, DIRT);
}
/** Until nobody is in or beside the cell, as `clear` judges it before a placement; gives the action up after 15 s,
 *  leaving the hole. */
async function whenClear(q: Bot, x: number, y: number, z: number): Promise<void> {
  await q.until(() => clear(q, x, y, z), 15000, 'a clear cell to fill');
}

async function build(q: Bot): Promise<void> {
  await centre(q);
  const y = Math.round(q.body.y), fx = Math.floor(q.body.x), fz = Math.floor(q.body.z), set: [number, number, number][] = [];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = fx + dx, z = fz + dz;
    if (q.vox.getBlock(x, y, z) === 0 && T_SOLID[q.vox.getBlock(x, y - 1, z)] && clear(q, x, y, z) && set.length < 2) {
      await q.place(x, y, z, BUILD); set.push([x, y, z]);
    }
  }
  if (!set.length) throw new Error('no room to build beside');
  await q.wait(rand(500, 1500));
  for (const c of set) await q.mine(...c);
}

async function pillarUp(q: Bot, fd: Field): Promise<void> {
  if (!onField(fd, q.body.x, q.body.z)) throw new Error('off the field');
  await centre(q);
  const fx = Math.floor(q.body.x), fz = Math.floor(q.body.z), y0 = Math.round(q.body.y);
  for (let y = y0; y <= y0 + PILLAR + 2; y++) if (q.vox.getBlock(fx, y, fz) !== 0) throw new Error('no headroom for a pillar');
  if (!clear(q, fx, y0, fz)) throw new Error('a body beside the pillar');
  await q.pillar(PILLAR, DIRT);
  await q.wait(rand(300, 1000));
  // down again, mining the pillar from under the feet
  while (Math.round(q.body.y) > y0) {
    const fy = Math.round(q.body.y);
    await q.mine(fx, fy - 1, fz);
    await q.until(() => q.body.onGround && Math.round(q.body.y) === fy - 1, 5000, 'landing');
  }
}

/** The nearest hostile creature within `r` of the bot in its latest snapshot. */
function hostile(q: Bot, r: number): { id: number; x: number; y: number; z: number; h: number } | null {
  let best: { id: number; x: number; y: number; z: number; h: number } | null = null, bd = r;
  for (const m of q.mobs) {
    const d = MOB_LIST[m.def];
    if (!d || !d.hostile || m.boss) continue;
    const dist = Math.hypot(m.x - q.body.x, m.y - q.body.y, m.z - q.body.z);
    if (dist < bd) { bd = dist; best = { id: m.id, x: m.x, y: m.y, z: m.z, h: d.h }; }
  }
  return best;
}
function hold(q: Bot, style: 'melee' | 'ranged'): boolean {
  const s = q.invc.inv.slots.slice(0, 9).findIndex((it) => !!it && item(it.k).weapon?.style === style);
  if (s < 0) return false;
  if (q.invc.inv.sel !== s) q.invc.setSel(s);
  return true;
}

/** Up to 15 s at the nearest hostile creature: arrows while it is 6 to 20 blocks off, the sword within reach, never
 *  faster than the held weapon's rate (a bot that paces itself, 7.3). */
async function fight(q: Bot, over: () => boolean): Promise<void> {
  const until = performance.now() + 15000;
  while (performance.now() < until && !over()) {
    const m = hostile(q, 24);
    if (!m) return;
    const d = Math.hypot(m.x - q.body.x, m.z - q.body.z);
    if (d > 6 && d < 20) {
      if (!hold(q, 'ranged') || q.count('arrow') === 0) return;
      await q.settle();
      const lift = d * d / 900, ey = q.body.y + 1.62;
      q.lookAt(m.x, m.y + m.h * 0.5 + lift, m.z);
      q.fire([m.x - q.body.x, m.y + m.h * 0.5 + lift - ey, m.z - q.body.z]);
    } else if (Math.hypot(m.x - q.body.x, m.y + m.h * 0.5 - q.body.y - 1.62, m.z - q.body.z) < 2.8) {
      if (!hold(q, 'melee')) return;
      await q.settle();
      if (!q.mobs.some((x) => x.id === m.id)) continue;
      q.attack(m.id);
    } else {
      await q.goto(m.x, m.z, 2500).catch(() => {});
      continue;
    }
    await q.wait(1100 / attackRate(q.invc.inv, q.invc.stats));
  }
}
