// The scenario runner: builds the server, starts it on a free port with a fresh data folder and the harness on, runs
// one scenario against it with bots, stops it, and prints what happened. Exit code 1 when a check failed.
//
//   npm run scenario -- <name> [--runs N] [--lag] [--keep] [--seed <text>] [--server http://h:p] [scenario flags]
//
// --server runs against a server already listening (`npm start -- --harness --cheats ...`): nothing is built, started or
// stopped, and a scenario that restarts the server cannot run that way.
// --lag puts every bot behind scripts/lagproxy.ts at its defaults (the Stage 6 numbers). --keep leaves the data folder.
// The world's seed is random unless --seed is given; the server's first line names it. Flags the runner does not know are
// the scenario's (`soak` takes --minutes and --bots, `bigbuild` --blocks).
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type LagProxy, startLagProxy } from '../lagproxy';
import abuse from '../scenarios/abuse';
import basic from '../scenarios/basic';
import bigbuild from '../scenarios/bigbuild';
import boss from '../scenarios/boss';
import bossstay from '../scenarios/bossstay';
import chest2 from '../scenarios/chest2';
import chestbreak from '../scenarios/chestbreak';
import crew from '../scenarios/crew';
import embed from '../scenarios/embed';
import gatecut from '../scenarios/gatecut';
import lateloot from '../scenarios/lateloot';
import projjoin from '../scenarios/projjoin';
import rejoin from '../scenarios/rejoin';
import sameblock from '../scenarios/sameblock';
import stall from '../scenarios/stall';
import travel2 from '../scenarios/travel2';
import bed from '../scenarios/bed';
import latejoin from '../scenarios/latejoin';
import restart from '../scenarios/restart';
import sleep from '../scenarios/sleep';
import codex from '../scenarios/codex';
import turn from '../scenarios/turn';
import sites from '../scenarios/sites';
import soak from '../scenarios/soak';
import harm from '../scenarios/harm';
// step 5's scenarios, one file for each part (docs/rpg/DESIGN.md 13)
import trees from '../scenarios/trees';
import rework from '../scenarios/rework';
import old from '../scenarios/old';
import standing from '../scenarios/standing';
import asks from '../scenarios/asks';
import elders from '../scenarios/elders';
import stores from '../scenarios/stores';
import map from '../scenarios/map';
import turn2 from '../scenarios/turn2';
import loop, { loop1 } from '../scenarios/loop';
import whole from '../scenarios/whole';
import type { Phase, Quantiles } from '../../src/sim/phases';
import type { Stream } from '../../src/net/transport';
import type { Bot } from './bot';

export interface Stats {
  steps: number; n: number; p50: number; p99: number; max: number; stepErrors: number;
  simPlayers: number; online: number; names: string[]; refused: { atk: number; fire: number; edit: number };
  /** Wakes of the clock that gave a backlog up, and the ms given up, since the start. */
  skips: number; skippedMs: number;
  /** Commits so far; the last one's ms from start to written; the most any commit held the thread gathering its records. */
  saves: number; saveMs: number; saveSyncMs: number;
  /** The server process's resident set and heap in use, bytes. */
  rss: number; heap: number;
  /** Garbage-collection pauses so far and their ms; the longest since the reading before (with `since`). The process's
   *  major page faults and involuntary context switches so far. */
  gcN: number; gcMs: number; gcMaxMs: number; faults: number; preempted: number;
  mobs: number; projectiles: number; drops: number;
  /** Each phase over the same steps as p50 and p99, no further back than the first reading of /stats. */
  phases: Record<Phase, Quantiles>;
  /** Bytes sent so far on each connection with a player, by stream, counted from the first reading of /stats. */
  conns: ({ id: number; name: string; slot: number } & Record<Stream, number>)[];
  /** With `raw`: the step times themselves, newest first. */
  raw?: number[];
}
/** A player in the host's memory, as `/players` gives it. */
export interface HostPlayer {
  id: string; name: string; slot: number; state: 'loading' | 'active' | 'stalled' | 'lingering' | 'parked'; dim: number;
  x: number; y: number; z: number; hp: number; dead: boolean; level: number; xp: number; coins: number;
  items: Record<string, number>; mail: { k: string; n: number }[];
  bed: [number, number, number] | null; sleeping: boolean; buffs: Record<string, number>;
  /** Skill ranks and the states of the body (docs/rpg/DESIGN.md 1.4, 2.7). */
  sk: string; sl: string; sb: number; ps: [string, number, number][];
}
export interface HostShared {
  summons: { n: number; item: string; by: string; dim: number; altar: [number, number, number] }[];
  owed: Record<string, { xp: number; coins: number; items: { k: string; n: number }[]; sb?: number }>;
  /** The gate registry of 9: every gate `land()` raised, by the cell `buildGate` was called with. */
  gates: { kind: 1 | 2; dim: number; x: number; y: number; z: number; alongX: boolean }[];
  clock: number; flags: string[]; quest: number; event: { a: 'raid' | 'moon' | 'ashen' | null; k: number; g: number }; spawn: [number, number];
  /** The crew's counts of kills (plan D.2), which only the harness reads. */
  kills?: Record<string, number>;
  /** Step 5's shared state (docs/rpg/DESIGN.md 0.3), each field with its default. */
  standing: { h: number; s: number; hc: number };
  fireFuel?: { day: number; n: number; s: number; dealt: boolean };
  fireStruck: Record<string, number>; fireWalk: Record<string, Record<string, number>>; altar2At?: number;
  asks: { a: string; t: number; n: number; c: number; st: number; dim: number; x: number; y: number; z: number; item?: string; day: number; by?: string[]; got?: number }[];
  askN: Record<string, number>;
  night?: { day: number; uns: boolean; overrun: number[]; sit?: { npc: string; n: number; x: number; y: number; z: number }[]; held?: { n: number; x: number; y: number; z: number; k: number; H: number; npc: string; roads: number[]; pending: number[]; start: number; kills: Record<string, number> }[] };
  spent: { n: number; x: number; y: number; z: number; day: number }[];
  stones: Record<number, { g: number; held: number; killed: number }>;
  elders: Record<string, number>;
  stores: Record<string, { r: number; o: 0 | 1; f?: number }>;
  known: [Record<string, string>, Record<string, string>, Record<string, string>];
  marks: { id: number; by: string; d: number; x: number; z: number; i: number }[];
}
/** An item lying in a realm, as `/drops` gives it. */
export interface HostDrop { id: number; k: string; n: number; x: number; y: number; z: number; owner: string | null }
/** An active creature of a realm, as `/mobs` gives it. */
export interface HostMob { id: number; key: string; x: number; y: number; z: number; h: number; hp: number; boss: boolean; tp?: string | null; holdT?: number }
/** What a scenario is given. */
export interface Ctx {
  /** Where bots connect (the lag proxy when there is one). */
  url: string;
  /** The server itself, for the harness and for sockets that must not go through the proxy. */
  direct: string;
  lag: boolean;
  /** Bots made here are closed by the runner at the end. */
  bot(b: Bot): Bot;
  stats(last?: number, raw?: boolean): Promise<Stats>;
  /** The same over the steps after step `steps` (at most the last 3,600), with the step times themselves. */
  statsSince(steps: number): Promise<Stats>;
  hash(dim: number, cx0: number, cz0: number, cx1: number, cz1: number): Promise<Record<string, string>>;
  /** Every player in the host's memory, and the world record's summons and shares. */
  players(): Promise<HostPlayer[]>;
  shared(): Promise<HostShared>;
  mobs(dim?: number): Promise<HostMob[]>;
  drops(dim?: number): Promise<HostDrop[]>;
  /** The block entity at a cell (a chest's `data.s`), or null. */
  ent(dim: number, x: number, y: number, z: number): Promise<{ kind: string; data: any } | null>;
  /** A check: recorded, and the run fails when one does not hold. */
  check(ok: boolean, what: string): void;
  log(line: string): void;
  /** Stop the server with SIGTERM, as an operator does (with `kill`, SIGKILL, as a crash does), wait `downMs`, and start
   *  it again on the same folder; `url` and `direct` then name the new one, which listens on the same port when
   *  `samePort`, so that clients can come back by themselves. Resolves with the exit code of the stop. */
  restart(opts?: { kill?: boolean; samePort?: boolean; downMs?: number; onStopped?: () => void }): Promise<number | null>;
  /** The server's data folder. */
  data: string;
  /** The command line's flags the runner did not take. */
  args: string[];
  /** The server's output so far. */
  serverLog(): string;
  alive(): boolean;
}
type Scenario = (ctx: Ctx) => Promise<void>;
const SCENARIOS: Record<string, Scenario> = { basic, abuse, crew, boss, bossstay, rejoin, stall, lateloot, projjoin, sameblock, chest2, chestbreak, embed, travel2, gatecut, bed, sleep, latejoin, restart, soak, bigbuild, codex, turn, sites, harm,
  trees, rework, old, standing, asks, elders, stores, map, turn2, loop, loop1, whole };

const root = resolve('.'), out = resolve('out/scenario'), pad = resolve('.claude/mp-work/pad/scenarios');

function buildServer(): void {
  const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const r = spawnSync(process.execPath, [vite, 'build', '-c', 'vite.server.config.ts', '--outDir', join(out, 'server'), '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('the server did not build');
}

interface Server { proc: ChildProcess | null; base: string; logs: string[] }
function startServer(data: string, extra: string[], port = 0): Promise<Server> {
  const logs: string[] = [];
  const proc = spawn(process.execPath, [join(out, 'server', 'main.js'), '--data', data, '--port', String(port), '--host', '127.0.0.1', '--harness', '--cheats', '--max-players', '32', ...extra],
    { cwd: out, stdio: process.platform === 'win32' ? ['ignore', 'pipe', 'pipe', 'ipc'] : ['ignore', 'pipe', 'pipe'] });
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('the server did not say where it listens:\n' + logs.join(''))), 30000);
    const read = (b: Buffer): void => {
      logs.push(b.toString());
      const m = /listening on (http:\/\/[^/\s]+)\//.exec(logs.join(''));
      if (m) { clearTimeout(t); ok({ proc, base: m[1], logs }); }
    };
    proc.stdout!.on('data', read); proc.stderr!.on('data', read);
    proc.once('exit', (c) => { clearTimeout(t); no(new Error(`the server exited (${c}):\n` + logs.join(''))); });
  });
}
async function stopServer(s: Server): Promise<number | null> {
  const proc = s.proc;
  if (!proc) return 0;
  if (proc.exitCode !== null) return proc.exitCode;
  const gone = new Promise<number | null>((ok) => proc.once('exit', (c) => ok(c)));
  if (process.platform === 'win32' && proc.connected) proc.send('shutdown');
  else proc.kill('SIGTERM');
  const code = await Promise.race([gone, new Promise<'late'>((ok) => setTimeout(() => ok('late'), 15000))]);
  if (code === 'late') { proc.kill('SIGKILL'); await gone; return null; }
  return code;
}

async function runOnce(name: string, scenario: Scenario, lag: boolean, keep: boolean, i: number, seed: string | null, args: string[], external: string | null): Promise<boolean> {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14), data = join(pad, `${name}-${stamp}-${i}${lag ? '-lag' : ''}`);
  mkdirSync(data, { recursive: true });
  const checks: [boolean, string][] = [], bots: Bot[] = [];
  const t0 = performance.now();
  const say = (l: string): void => console.log(`  ${((performance.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${l}`);
  const world = join(data, 'world'), extra = seed !== null ? ['--seed', seed] : [];
  let server: Server = external ? { proc: null, base: external, logs: [] } : await startServer(world, extra);
  let proxy: LagProxy | null = null;
  const lagOn = async (): Promise<void> => { const u = new URL(server.base); proxy = await startLagProxy({ host: u.hostname, port: Number(u.port) }); };
  if (lag) await lagOn();
  const get = async <T>(path: string): Promise<T> => { const r = await fetch(server.base + path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return (await r.json()) as T; };
  const earlier: string[] = [];
  const ctx: Ctx = {
    get url() { return proxy ? `127.0.0.1:${proxy.port}` : server.base; },
    get direct() { return server.base; },
    lag,
    bot: (b) => { bots.push(b); return b; },
    stats: (last, raw) => get<Stats>('/stats' + (last ? `?last=${last}${raw ? '&raw=1' : ''}` : raw ? '?raw=1' : '')),
    statsSince: (steps) => get<Stats>(`/stats?since=${steps}&raw=1`),
    hash: (dim, cx0, cz0, cx1, cz1) => get<Record<string, string>>(`/hash?dim=${dim}&cx0=${cx0}&cz0=${cz0}&cx1=${cx1}&cz1=${cz1}`),
    players: () => get<HostPlayer[]>('/players'),
    shared: () => get<HostShared>('/shared'),
    mobs: (dim = 0) => get<HostMob[]>(`/mobs?dim=${dim}`),
    drops: (dim = 0) => get<HostDrop[]>(`/drops?dim=${dim}`),
    ent: async (dim, x, y, z) => (await get<{ ent: { kind: string; data: any } | null }>(`/ent?dim=${dim}&x=${x}&y=${y}&z=${z}`)).ent,
    check: (ok, what) => { checks.push([ok, what]); say(`${ok ? 'ok  ' : 'FAIL'} ${what}`); },
    log: say,
    restart: async (o = {}) => {
      if (!server.proc) throw new Error('a server given with --server cannot be restarted');
      if (proxy) { await proxy.close(); proxy = null; }
      let rc: number | null;
      if (o.kill) {
        const proc = server.proc, gone = new Promise<number | null>((ok) => proc.once('exit', (c) => ok(c)));
        proc.kill('SIGKILL');
        rc = await gone;
      } else rc = await stopServer(server);
      earlier.push(...server.logs);
      o.onStopped?.();
      if (o.downMs) await new Promise((r) => setTimeout(r, o.downMs));
      server = await startServer(world, extra, o.samePort ? Number(new URL(server.base).port) : 0);
      if (lag) await lagOn();
      say(`server restarted: ${server.base}`);
      return rc;
    },
    serverLog: () => earlier.join('') + server.logs.join(''),
    data: world,
    args,
    alive: () => !server.proc || server.proc.exitCode === null,
  };
  console.log(`scenario ${name}${lag ? ' through the lag proxy' : ''}, run ${i + 1}: server ${server.base}, data ${data}`);
  let error: unknown = null;
  try { await scenario(ctx); } catch (e) { error = e; }
  if (error) ctx.check(false, 'the scenario ran to its end: ' + (error instanceof Error ? error.stack ?? error.message : String(error)));
  for (const b of bots) {
    const c = b.counts, w = b.wire;
    say(`bot ${b.name.padEnd(10)} corrections ${c.corrections}  rej ${c.rej} (${c.rejCells} with cells, ${c.rejEmpty} without)  snapshots ${c.snapshots}  ` +
      `in ${Object.entries(w.bytesIn).map(([k, v]) => `${k} ${v}`).join(' ')}  out ${w.bytesOut}`);
    b.close();
  }
  if (proxy) { const p: LagProxy = proxy; say(`lag proxy: ${p.stats.segments} segments, ${p.stats.stalls} stalled`); await p.close(); }
  const errs = ctx.serverLog().split('\n').filter((l) => / error /.test(l));
  if (server.proc) {
    const rc = await stopServer(server);
    ctx.check(rc === 0, `the server stopped cleanly on SIGTERM (exit ${rc})`);
  }
  if (errs.length) say('server errors:\n' + errs.slice(0, 20).join('\n'));
  if (!keep) rmSync(data, { recursive: true, force: true });
  const failed = checks.filter((c) => !c[0]);
  console.log(`scenario ${name} run ${i + 1}: ${failed.length ? `FAILED (${failed.length} of ${checks.length} checks)` : `passed (${checks.length} checks)`} in ${((performance.now() - t0) / 1000).toFixed(1)} s\n`);
  if (failed.length) console.log(ctx.serverLog().split('\n').slice(-40).join('\n'));
  return !failed.length;
}

async function main(): Promise<number> {
  const a = process.argv.slice(2), name = a[0], runs = Number(a[a.indexOf('--runs') + 1]) || 1;
  const scenario = SCENARIOS[name];
  if (!scenario) { console.error(`usage: npm run scenario -- <${Object.keys(SCENARIOS).join('|')}> [--runs N] [--lag] [--keep] [--seed <text>] [scenario flags]`); return 2; }
  const external = a.includes('--server') ? a[a.indexOf('--server') + 1].replace(/\/+$/, '') : null;
  if (external === null) buildServer();
  let pass = 0;
  const seed = a.includes('--seed') ? a[a.indexOf('--seed') + 1] : null, rest: string[] = [];
  if (external && seed !== null) { console.error('--seed names the world of a server the runner starts; give it to the server instead'); return 2; }
  for (let i = 1; i < a.length; i++) {
    if (a[i] === '--runs' || a[i] === '--seed' || a[i] === '--server') i++;
    else if (a[i] !== '--lag' && a[i] !== '--keep') rest.push(a[i]);
  }
  for (let i = 0; i < runs; i++) if (await runOnce(name, scenario, a.includes('--lag'), a.includes('--keep'), i, seed, rest, external)) pass++;
  console.log(`${name}: ${pass} of ${runs} run(s) passed`);
  return pass === runs ? 0 : 1;
}

void main().then((rc) => process.exit(rc), (e) => { console.error(e); process.exit(1); });
