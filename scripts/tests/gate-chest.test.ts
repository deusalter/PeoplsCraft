// A return gate land() raises, or the platform under it, never takes a chest, forge or bench with what it holds: a site whose
// box holds a block entity is passed over, as one that would close over a body is (src/sim/travel.ts). Harness as in
// coop-cross.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Session } from '../../src/client/session';
import { CVOL } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { ClientVoxels, VoxChunk } from '../../src/net/clientvoxels';
import { SimHost } from '../../src/net/host';
import { loopback } from '../../src/net/loopback';
import { MV_GROUND, type S2C, type S2COf } from '../../src/net/protocol';
import type { Transport } from '../../src/net/transport';
import type { ChunkSource, GenResult } from '../../src/sim/chunksource';
import type { Fx } from '../../src/sim/fx';
import { hashBlocks } from '../../src/sim/genjob';
import { playerIdOf } from '../../src/sim/identity';
import { active, type SimPlayer } from '../../src/sim/player';
import { MemStorage } from '../../src/sim/storage';

const GROUND = 64;
function flat(dim: number, cx: number, cz: number): GenResult {
  const blocks = new Uint8Array(CVOL);
  for (let col = 0; col < 256; col++) for (let y = 0; y < GROUND; y++) blocks[(col << 8) | y] = y === 0 ? B.bedrock : B.stone;
  return { dim, cx, cz, blocks, biomes: new Uint8Array(256), ents: [], hash: hashBlocks(blocks) };
}
/** Flat stone under y = 64 in every realm, generated the moment it is asked for. */
class FlatSource implements ChunkSource {
  jobs: [number, number, number][] = [];
  get pending(): number { return this.jobs.length; }
  request(dim: number, cx: number, cz: number): void { if (!this.jobs.some((j) => j[0] === dim && j[1] === cx && j[2] === cz)) this.jobs.push([dim, cx, cz]); }
  cancel(dim: number, cx: number, cz: number): void { this.jobs = this.jobs.filter((j) => !(j[0] === dim && j[1] === cx && j[2] === cz)); }
  poll(max: number): GenResult[] { return this.jobs.splice(0, Math.min(max, this.jobs.length)).map(([d, cx, cz]) => flat(d, cx, cz)); }
  dispose(): void { this.jobs = []; }
}

interface Rig { host: SimHost; storage: MemStorage }
async function rig(o: { solo?: boolean; cheats?: boolean; storage?: MemStorage } = {}): Promise<Rig> {
  const storage = o.storage ?? new MemStorage(), solo = !!o.solo;
  const host = new SimHost({ now: () => performance.now(), setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (h) => clearTimeout(h as NodeJS.Timeout), log: () => {} },
    storage, new FlatSource(), { id: 'w', name: 'Coop', seed: 7, seedText: '7', cheats: o.cheats ?? true, password: null, maxPlayers: solo ? 1 : 8, viewMax: 8, clock: 'manual', saveEvery: 0, solo });
  await host.start();
  return { host, storage };
}

interface Client {
  s: Session; t: Transport; got: S2C[]; closed: string[]; tp: number; pos: [number, number, number]; token: string; name: string; p: SimPlayer;
  /** The move flags this client sends. */
  flags: number;
  of<T extends S2C['t']>(t: T): S2COf<T>[];
  /** Every toast and banner text this client was sent in `fx`. */
  texts(): string[];
}
const TYPES: S2C['t'][] = ['welcome', 'error', 'st', 'stats', 'hurt', 'dead', 'tp', 'open', 'rej', 'fx', 'flags', 'quest', 'time', 'event', 'pl', 'cmdr', 'saved'];
let tokens = 0;
function client(host: SimHost, name: string, local = false): Client {
  const { transport, conn } = loopback({ local });
  host.connect(conn);
  const s = new Session(transport), vox = new ClientVoxels((cx, cz, key) => new VoxChunk(cx, cz, key)), got: S2C[] = [], closed: string[] = [];
  transport.onClose = (code) => { closed.push(code); };
  vox.attach(s);
  const token = (++tokens).toString(16).padStart(32, '0');
  const c: Client = {
    s, t: transport, got, closed, tp: 0, pos: [0, 0, 0], token, name, p: null as unknown as SimPlayer, flags: MV_GROUND,
    of: (t) => got.filter((m) => m.t === t) as never,
    texts: () => c.of('fx').flatMap((m) => m.l).filter((e: Fx) => e[0] === 't' || e[0] === 'n').map((e) => String(e[1])),
  };
  for (const t of TYPES) s.on(t, (m) => { got.push(m); });
  s.on('welcome', (m) => { c.tp = m.tp; c.pos = [m.pos[0], m.pos[1], m.pos[2]]; });
  s.on('tp', (m) => { c.tp = m.id; c.pos = [m.x, m.y, m.z]; });
  s.mover = () => ({ tp: c.tp, x: c.pos[0], y: c.pos[1], z: c.pos[2], vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: c.flags });
  return c;
}
/** `n` steps, every client pumped after each; the clients in `live` send a move before each step, as a frame does. */
async function run(r: Rig, n: number, all: Client[], live: Client[] = []): Promise<void> {
  for (let i = 0; i < n; i++) {
    for (const c of live) if (!c.closed.length) c.s.move();
    await r.host.stepManual(1);
    for (const c of all) c.s.pump();
  }
}
/** Step until `f` holds, at most `max` steps. */
async function until(r: Rig, f: () => boolean, max: number, all: Client[], live: Client[] = all): Promise<number> {
  for (let i = 0; i < max; i++) { if (f()) return i; await run(r, 1, all, live); }
  assert.ok(f(), 'condition not reached in ' + max + ' steps');
  return max;
}
/** Say `ready` for the newest teleport and step until the host has put the player in play. */
async function land(r: Rig, c: Client, all: Client[]): Promise<void> {
  await run(r, 1, all);
  const n = c.of('tp').length;
  c.s.send({ t: 'ready', tp: c.tp });
  await until(r, () => c.of('tp').slice(n).some((m) => !m.load), 300, all, all.filter((q) => q !== c));
}
/** Say `ready` for every loading teleport, a second one included, until the host has put the player in play. */
async function settle(r: Rig, c: Client, all: Client[]): Promise<void> {
  await run(r, 1, all);
  const n = c.of('tp').length;
  let said = -1;
  await until(r, () => {
    const last = c.of('tp').slice(n).at(-1);
    if (last && !last.load) return true;
    if (c.tp !== said) { said = c.tp; c.s.send({ t: 'ready', tp: c.tp }); }
    return false;
  }, 600, all, all.filter((q) => q !== c));
}
/** A player is moved by command and steps on until the chunks round it are ready. */
async function tpTo(r: Rig, c: Client, x: number, y: number, z: number, all: Client[]): Promise<void> {
  r.host.sim.handle(c.p, { t: 'cmd', id: 7, text: `tp ${x} ${y} ${z}` });
  const w = r.host.sim.realms[c.p.dim];
  await until(r, () => w.store.areaReady(x, z, 3), 600, all, all);
}
/** A player comes in: hello, welcome, ready, in play. */
async function join(r: Rig, all: Client[], name: string, local = false, again?: Client, pre?: (c: Client) => void): Promise<Client> {
  const c = client(r.host, name, local);
  if (again) c.token = again.token;
  pre?.(c);
  all.push(c);
  c.s.hello({ name, token: c.token, view: 8, build: 'test' });
  await until(r, () => c.of('welcome').length > 0, 20, all, all.filter((q) => q !== c));
  c.p = r.host.sim.players.get(local ? 'local' : playerIdOf(c.token)!)!;
  assert.ok(c.p, 'a player for ' + name);
  await land(r, c, all);
  assert.ok(active(c.p), name + ' in play');
  return c;
}
/** Every listed player is active again: one move each. */
async function wakeAll(r: Rig, all: Client[]): Promise<void> { await run(r, 1, all, all.filter((c) => !c.closed.length)); }
/** A player crosses to another realm by command and lands there. */
async function cross(r: Rig, c: Client, dim: number, all: Client[]): Promise<void> {
  r.host.sim.handle(c.p, { t: 'cmd', id: 1, text: 'dim ' + dim });
  await land(r, c, all);
  assert.equal(c.p.dim, dim); assert.ok(active(c.p));
}
const quiet = (r: Rig): void => { const sim = r.host.sim; for (const re of sim.realms) { re.mobs.hostileCap = 0; re.mobs.passiveCap = 0; re.mobs.clear(); } };

test('a return gate raised in the Hollows passes over a chest beside the arrival column, contents and all', async () => {
  const r = await rig(), all: Client[] = [];
  const a = await join(r, all, 'a'), b = await join(r, all, 'b');
  quiet(r);
  const sim = r.host.sim, h = sim.realms[1];
  await tpTo(r, a, 200, 64, 200, all);
  await cross(r, a, 1, all);
  await tpTo(r, a, 0, 64, 8, all);
  assert.equal(a.p.dim, 1); assert.ok(h.ready(1, -1));
  h.setBlock(1, 65, -1, B.chest);
  h.setEnt(1, 65, -1, 'chest', { s: [{ k: 'iron_bar', n: 64 }, ...Array(26).fill(null)], loot: null });
  assert.equal(h.getBlock(1, 65, -1), B.chest); assert.ok(h.getEnt(1, 65, -1));
  await tpTo(r, b, 0, 64, 0, all);
  b.p.body.teleport(0.5, 64, 0.5);
  sim.handle(b.p, { t: 'cmd', id: 9, text: 'dim 1' });
  await land(r, b, all);
  assert.equal(b.p.dim, 1);
  const g = sim.shared.gates.find((q) => q.dim === 1);
  assert.ok(g, 'a return gate stands');
  assert.equal(h.getBlock(1, 65, -1), B.chest, 'the chest is still there');
  assert.deepEqual(h.getEnt(1, 65, -1)?.data.s[0], { k: 'iron_bar', n: 64 }, 'and what it holds');
  assert.ok(!(1 >= g!.x - 1 && 1 <= g!.x + 2 && -1 >= g!.z - 1 && -1 <= g!.z + 1), `the gate stands clear of it (${g!.x}, ${g!.z})`);
  await r.host.stop();
});
