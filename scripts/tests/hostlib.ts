// A SimHost over the in-thread transport with flat stone under y = 64, and a client end as a bot holds one: what the tests
// of the host and of what a host must have saved share.
import assert from 'node:assert/strict';
import { Session } from '../../src/client/session';
import { CVOL } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { ClientVoxels, VoxChunk } from '../../src/net/clientvoxels';
import { SimHost } from '../../src/net/host';
import { loopback } from '../../src/net/loopback';
import type { S2C, S2COf } from '../../src/net/protocol';
import { MV_GROUND } from '../../src/net/protocol';
import type { Transport } from '../../src/net/transport';
import type { ChunkSource, GenResult } from '../../src/sim/chunksource';
import { hashBlocks } from '../../src/sim/genjob';
import { MemStorage } from '../../src/sim/storage';

export const GROUND = 64;
export function flat(dim: number, cx: number, cz: number): GenResult {
  const blocks = new Uint8Array(CVOL);
  for (let col = 0; col < 256; col++) for (let y = 0; y < GROUND; y++) blocks[(col << 8) | y] = y === 0 ? B.bedrock : B.stone;
  return { dim, cx, cz, blocks, biomes: new Uint8Array(256), ents: [], hash: hashBlocks(blocks) };
}
/** Flat stone under y = 64 everywhere, generated the moment it is asked for. */
export class FlatSource implements ChunkSource {
  jobs: [number, number, number][] = [];
  get pending(): number { return this.jobs.length; }
  request(dim: number, cx: number, cz: number): void { if (!this.jobs.some((j) => j[0] === dim && j[1] === cx && j[2] === cz)) this.jobs.push([dim, cx, cz]); }
  cancel(dim: number, cx: number, cz: number): void { this.jobs = this.jobs.filter((j) => !(j[0] === dim && j[1] === cx && j[2] === cz)); }
  poll(max: number): GenResult[] { return this.jobs.splice(0, Math.min(max, this.jobs.length)).map(([d, cx, cz]) => flat(d, cx, cz)); }
  dispose(): void { this.jobs = []; }
}

export interface Rig { host: SimHost; storage: MemStorage; logs: string[] }
export async function rig(solo: boolean, storage = new MemStorage(), maxPlayers = solo ? 1 : 4, now = () => performance.now()): Promise<Rig> {
  const logs: string[] = [];
  const host = new SimHost({ now, setTimer: (fn, ms) => setTimeout(fn, ms), clearTimer: (h) => clearTimeout(h as NodeJS.Timeout), log: (l, m) => { logs.push(`${l} ${m}`); } },
    storage, new FlatSource(), { id: 'w', name: 'Test', seed: 7, seedText: '7', cheats: true, password: null, maxPlayers, viewMax: 8, clock: 'manual', saveEvery: 0, solo });
  await host.start();
  return { host, storage, logs };
}

/** One client end: a session, the block store of the 3 x 3 chunks round the origin, and everything it was sent. */
export interface Client {
  s: Session; t: Transport; vox: ClientVoxels; got: S2C[]; closed: string[]; tp: number; pos: [number, number, number]; moveFlags: number;
  of<T extends S2C['t']>(t: T): S2COf<T>[];
  hello(name?: string, token?: string): void;
}
export const TYPES: S2C['t'][] = ['welcome', 'error', 'st', 'stats', 'hurt', 'dead', 'tp', 'open', 'rej', 'ce', 'b', 'gh', 'fx', 'flags', 'quest', 'time', 'event', 'pl', 'where', 'chat', 'rtt', 'cmdr', 'stepped', 'saved'];
export function client(host: SimHost, opt: { clone?: boolean; local?: boolean } = {}): Client {
  const { transport, conn } = loopback(opt);
  host.connect(conn);
  const s = new Session(transport), vox = new ClientVoxels((cx, cz, key) => new VoxChunk(cx, cz, key)), got: S2C[] = [], closed: string[] = [];
  transport.onClose = (code) => { closed.push(code); };
  vox.attach(s);
  const c: Client = {
    s, t: transport, vox, got, closed, tp: 0, pos: [0, 0, 0], moveFlags: MV_GROUND,
    of: (t) => got.filter((m) => m.t === t) as never,
    hello: (name = 'Ada', token = '') => s.hello({ name, token, view: 8, build: 'test' }),
  };
  for (const t of TYPES) s.on(t, (m) => { got.push(m); });
  s.on('welcome', (m) => { c.tp = m.tp; c.pos = [m.pos[0], m.pos[1], m.pos[2]]; });
  s.on('tp', (m) => { c.tp = m.id; c.pos = [m.x, m.y, m.z]; });
  s.mover = () => ({ tp: c.tp, x: c.pos[0], y: c.pos[1], z: c.pos[2], vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: c.moveFlags });
  return c;
}
/** Steps of the host with the client pumped after each, as a frame does it. */
export async function run(r: Rig, n: number, ...cl: Client[]): Promise<void> {
  for (let i = 0; i < n; i++) { await r.host.stepManual(1); for (const c of cl) c.s.pump(); }
}
/** Generate and subscribe the chunks round the client's column, say `ready`, and step until the host has put the player in play. */
export async function enter(r: Rig, c: Client): Promise<void> {
  await run(r, 3, c);
  const w = c.of('welcome').at(-1);
  assert.ok(w, 'a welcome');
  const cx = Math.floor(c.pos[0] / 16), cz = Math.floor(c.pos[2] / 16);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const ch = c.vox.create(cx + dx, cz + dz), g = flat(w.dim, cx + dx, cz + dz);
    c.vox.generated(ch, g.blocks, g.biomes, false, g.hash);
  }
  c.vox.flush(1e6);
  c.s.send({ t: 'ready', tp: c.tp });
  for (let i = 0; i < 200 && !c.of('tp').some((m) => !m.load); i++) await run(r, 1, c);
  assert.ok(c.of('tp').some((m) => !m.load), 'the tp that ends the loading');
}
