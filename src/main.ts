// the page's own rules first, so that each web view's own file, loaded with it, stands over them
import './style.css';
import { tx } from './core/text';
import { PoolSource } from './client/poolsource';
import { GEN } from './core/constants';
import { Session } from './client/session';
import { strSeed } from './core/noise';
import { installDevTools } from './dev';
import { validateData } from './dev/validate';
import { Game } from './game';
import { SimHost } from './net/host';
import { loopback } from './net/loopback';
import { RETRY_CODES, VIEW_MAX, VIEW_MIN } from './net/protocol';
import type { HostEnv } from './net/transport';
import type { Sim } from './sim/sim';
import { WorkerTransport } from './net/worker-client';
import { WsTransport, serverUrl } from './net/ws-client';
import { InlineSource } from './sim/chunksource';
import { MemStorage, type Storage } from './sim/storage';
import { IdbStorage, deleteWorld, storageReady } from './storage/idb';
import { claimWorld } from './storage/lock';
import { makeHost } from './ui/play/host';
import { type JoinChoice, type ServerInfo, type TitleApi, type WorldChoice, createTitle, loadSettings, markIcons, lostLine, noSaveText, playerToken, sayMenu } from './ui/play/menus';
import { installReadout } from './ui/play/readout';
import { WorkerPool } from './world/pool';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const BUILD = '0.1.0';

const env: HostEnv = {
  now: () => performance.now(),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (h) => clearTimeout(h as number),
  log: (level, msg) => console[level](msg),
};

async function boot(): Promise<void> {
  if (import.meta.env.DEV) { const bad = validateData(); if (bad.length) console.error('DATA PROBLEMS\n' + bad.join('\n')); (window as any).dataProblems = bad; }
  const q = new URLSearchParams(location.search);
  if (q.has('gallery')) { (await import('./gallery')).showGallery(); return; }
  // the one kit root of the page (WIRING 1.1): every menu, window and the HUD are drawn on it, from the title on
  const host = makeHost({ icons: markIcons });
  const settings = loadSettings();
  host.root.setScale(settings.uiScale || 'auto');
  // The readout goes in on the title page only (scripts read the title through `T.ui`); a `?quick` world goes straight
  // into play, where the game installs it, so a script that waits for `window.T` there still waits for the game.
  let title: TitleApi | null = null;
  if (!q.has('quick')) installReadout(host, { play: () => false, chat: () => false, title: () => !!title?.open });
  let wait: { close(): void } | null = null;
  const noSave = await storageReady((msg) => { wait?.close(); wait = sayMenu(host, msg); });
  (wait as { close(): void } | null)?.close();
  if (noSave) console.warn('saving is unavailable', noSave);
  const canSave = !noSave;

  const cores = navigator.hardwareConcurrency || 4;
  const failed = (pool: WorkerPool, e: unknown): void => {
    console.warn('the world could not be opened', e);
    pool.dispose();
    sayMenu(host, tx('error:world_open') + ' ' + (e instanceof Error ? e.message : String(e)));
  };
  // A world from the title menu runs in the simulation's worker on its own clock. `?quick` runs it in this page, stepped by
  // the game's frames, and `?quick&worker` in the worker, stepped by the game's frames over messages.
  const inUse = (): void => { title?.close(); sayMenu(host, tx('error:world_other_tab')); };
  /** `held`: this page already holds the world (D38). The hold lasts as long as the page. */
  const play = async (w: WorldChoice, quick: boolean, held = false): Promise<void> => {
    if (canSave && !held && !(await claimWorld(w.id))) { inUse(); return; }
    const inWorker = !quick || q.has('worker'), det = q.has('det');
    // one core is the simulation's when it has a thread of its own
    const pool = new WorkerPool(inWorker ? WorkerPool.soloSize(cores) : Math.max(2, Math.min(6, cores - 2)));
    let session: Session, step: (() => Promise<void> | null) | undefined, sim: Sim | undefined, ask: (src: string, arg: unknown) => Promise<unknown>;
    if (inWorker) {
      const t = new WorkerTransport(new Worker(new URL('./sim-worker.ts', import.meta.url), { type: 'module' }));
      try { await t.start({ id: w.id, name: w.name, seed: w.seed, seedText: w.seedText, clock: quick ? 'manual' : 'real', viewMax: VIEW_MAX, save: canSave, dev: import.meta.env.DEV }); }
      catch (e) { t.close(); failed(pool, e); return; }
      session = new Session(t);
      if (quick) step = () => t.step(1);
      ask = (src, arg) => t.ask(src, arg);
    } else {
      const storage: Storage = canSave ? new IdbStorage(w.id) : new MemStorage();
      // &det generates in this thread, two chunks a step, so that which step a chunk arrives in does not depend on the workers
      const pooled = det ? null : new PoolSource(pool, w.seed, GEN), inline = pooled ? null : new InlineSource(w.seed, () => performance.now(), GEN), source = pooled ?? inline!;
      const host = new SimHost(env, storage, source, { id: w.id, name: w.name, seed: w.seed, seedText: w.seedText, cheats: true, password: null, maxPlayers: 1,
        viewMax: VIEW_MAX, clock: 'manual', saveEvery: 30, solo: true });
      try { await host.start(); } catch (e) { failed(pool, e); return; }
      // the world as storage holds it: an old world keeps the generator version it was made with
      for (const s of [pooled, inline]) if (s) { s.seed = host.sim.seed; s.gen = host.sim.gen; }
      // ?clone: every message crosses as it would cross a socket, so a value that would not survive one shows up here
      const { transport, conn } = loopback({ clone: q.has('clone') });
      host.connect(conn);
      session = new Session(transport);
      // &det: a step waits for every storage read issued so far, so that two scripted runs load the same things in the same steps
      step = det ? () => host.stepManual(1) : () => { host.step(); return null; };
      sim = host.sim;
      ask = async (src, arg) => (new Function('return (' + src + ')')() as (s: Sim, a: unknown, h: SimHost) => unknown)(host.sim, arg, host);
    }
    const game = new Game(canvas, { session, settings, pool, canSave, noSave: noSave?.code, quick, det, step });
    session.hello({ name: tx('menu:player_default'), token: '', view: Math.max(VIEW_MIN, Math.min(VIEW_MAX, Math.round(settings.gfx.renderDist))), build: BUILD });
    installDevTools(game, { sim, ask });
    game.start();
  };
  // ?quick=<seed> skips the menu with a throwaway world (used by automated checks)
  if (q.has('quick')) {
    const seedText = q.get('quick') || 'cairn', id = 'quick-' + seedText;
    if (canSave && !(await claimWorld(id))) { inUse(); return; }
    if (q.has('fresh') && canSave) await deleteWorld(id);
    await play({ id, name: tx('menu:quick_world'), seed: /^-?\d+$/.test(seedText) ? Number(seedText) | 0 : strSeed(seedText), seedText }, true, true);
    return;
  }
  // A server's page plays on that server; `?server=<address>` names one from any page (development, bots), and with
  // `&name=` joins it at once.
  const forced = q.get('server');
  const here = forced === null ? await serverHere() : null;
  // `window.T` on a server join: in development, or on the page of a server started with `--harness`
  const devTools = import.meta.env.DEV || (here ?? (forced !== null ? await serverHere() : null))?.harness === true;
  const join = (j: JoinChoice): (() => void) => {
    const url = here && !j.address ? ownSocket() : serverUrl(j.address, location);
    if (!url) { setTimeout(() => menu.join(tx('error:address'))); return () => {}; }
    const t = new WsTransport(url), session = new Session(t);
    let game: Game | null = null, over = false, lost = false, tries = 0;
    const line = lostLine(host);
    const stop = (): void => { over = true; t.close(); };
    const heard = t.onMessage!;
    t.onMessage = (m) => {
      heard(m);
      if (m.t === 'welcome' && lost) { line.lost(false); lost = false; }
      if (game || over) return;
      if (m.t === 'welcome') {
        menu.close();
        // the simulation is the server's: every core but the page's own may mesh
        const pool = new WorkerPool(Math.max(2, Math.min(6, cores - 2)));
        game = new Game(canvas, { session, settings, pool, canSave: true });
        if (devTools) installDevTools(game, { ask: () => Promise.reject(new Error('the simulation runs on the server')) });
        game.start();
      } else if (m.t === 'error' && !RETRY_CODES.includes(m.code)) { stop(); menu.join(m.msg); }
    };
    t.onClose = (code) => {
      if (over) return;
      if (code !== 'retrying') {
        line.lost(false); lost = false;
        // the game's loading screen says why; a game cannot be taken down in place, so the way back is a fresh page
        if (game) line.ended(() => location.reload());
        return;
      }
      if (!game) {
        // the transport's backoff (src/net/ws-client.ts), which it does not export: the screen fills to the next try
        const ms = RETRY_WAIT_MS[Math.min(tries++, RETRY_WAIT_MS.length - 1)];
        menu.status(tx('error:unreachable'), () => { stop(); menu.join(); }, { n: tries + 1, ms });
      }
      else if (!lost) { lost = true; line.lost(true); }
    };
    session.join({ name: j.name, token: playerToken(), password: j.password, view: Math.max(VIEW_MIN, Math.min(VIEW_MAX, Math.round(settings.gfx.renderDist))), build: BUILD });
    return stop;
  };
  const autoName = forced !== null ? q.get('name') : null;
  const menu = title = createTitle(host, { settings, onPlay: (w) => void play(w, false), canSave, unsaved: noSaveText(noSave?.code).menu,
    net: { here, refresh: here ? serverHere : undefined, address: forced ?? '', onJoin: join, open: forced !== null }, build: BUILD });
  if (autoName) { const stop = join({ address: forced!, name: autoName, password: q.get('password') ?? undefined }); menu.status(tx('menu:join.connecting'), () => { stop(); menu.join(); }); }
}

/** The transport's waits between tries, as src/net/ws-client.ts dials them. */
const RETRY_WAIT_MS = [500, 1000, 2000, 4000, 8000];

/** The socket of the server that served this page: the same origin, over the same plain or secure scheme. */
function ownSocket(): string {
  const u = new URL('./ws', location.href);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = ''; u.hash = '';
  return u.toString();
}

/** What the server that served this page says of itself, or null when no server did (a development server answers
 *  `./info` with the page). */
async function serverHere(): Promise<ServerInfo | null> {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 2000);
  try {
    const r = await fetch('./info', { signal: ac.signal, cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
    const j = (await r.json()) as ServerInfo | null;
    return j && j.server === true ? j : null;
  } catch { return null; } finally { clearTimeout(t); }
}
void boot();
