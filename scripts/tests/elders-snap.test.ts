/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
/// <reference types="vite/client" />
// The entity store is client code, which is compiled against the browser's types: the three lines above bring them into this program.
// An older animal on the wire and in the client (docs/rpg/DESIGN.md 8.2 Its bar, 8.5, 8.10): the boss extension
// written and decoded with its life, the client's split of the eight and older animals, the bar, and interest to 160.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EntityStore, type EntityHost } from '../../src/client/entities';
import { Session } from '../../src/client/session';
import { B } from '../../src/data/blocks';
import { mob } from '../../src/data/mobs';
import { SnapService } from '../../src/net/hostsnap';
import { type S2C, SNAP_EVERY, SWEEP_EVERY, rpgEmpty } from '../../src/net/protocol';
import { MS_LOOSE } from '../../src/data/states';
import { apply, end } from '../../src/sim/states';
import { decodeSnapshot } from '../../src/net/snapshot';
import type { Conn, Transport } from '../../src/net/transport';
import type { ItemModels } from '../../src/render/itemModel';
import type { Fx, Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import type { ChunkSource } from '../../src/sim/chunksource';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { RpgMirror } from '../../src/client/rpg';
import { hudModel } from '../../src/ui/models/hud';

const GROUND = 64, STEP = 1 / 60, MS = 1000 / 60;
/** The rules under test run on the flat store below: the sim's own chunks are given nothing to generate. */
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0); }
  ready(): boolean { return true; }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(): BlockEnt | null { return null; }
  setEnt(): BlockEnt | null { return null; }
  removeEnt(): void {}
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
const worldRecord = (): WorldRecord => ({
  format: 2, id: 'w', name: 'Test', seed: 7, seedText: '7', created: 0, played: 0, owner: null, palettes: [], names: {},
  state: { clock: 0.2, tick: 1200, rnd: 12345, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});

/** The client end of one connection: a transport the host's Conn writes into, a session, and an entity store on stubs. */
interface Client { tr: Transport; s: Session; ents: EntityStore; now: number; fx: Fx[]; bins: ArrayBuffer[]; msgs: S2C[]; spawns: number[][] }
function client(kind: Transport['kind'], store: Flat | null, me?: { x: number; y: number; z: number }): Client {
  const tr: Transport = { kind, state: 'open', send() {}, sendBin() {}, onOpen: null, onMessage: null, onBinary: null, onClose: null, close() {} };
  const s = new Session(tr);
  const world = { getBlock: (x: number, y: number, z: number) => (store ? store.getBlock(x, y, z) : 0), ready: () => true, getLight: () => 0xf0, topY: () => GROUND - 1, biomeAt: () => 0 };
  const spawns: number[][] = [];
  const host = { world, particles: { spawn: (...a: number[]) => { spawns.push(a); } }, audio: { play() {} }, player: me ?? { x: 0, y: 0, z: 0, shake() {} }, gfx: { dayAmt: 1 }, paused: false, time: 0, dim: 0 } as unknown as EntityHost;
  const models = { isCube: () => true, get: () => new THREE.BufferGeometry() } as unknown as ItemModels;
  const ents = new EntityStore(host, models);
  const c: Client = { tr, s, ents, now: 0, fx: [], bins: [], msgs: [], spawns };
  ents.clock = () => c.now;
  ents.connect(s);
  s.on('fx', (m) => { c.fx.push(...m.l); });
  return c;
}
/** Hand a client what its connection was sent, as the transport would. */
const deliver = (c: Client, m: S2C | ArrayBuffer): void => { if (m instanceof ArrayBuffer) { c.bins.push(m); c.tr.onBinary!(m); } else { c.msgs.push(m); c.tr.onMessage!(m); } };
const welcome = (slot: number, tick: number, dim = 0): S2C => ({ ...rpgEmpty(), t: 'welcome', proto: 1, boot: 1, you: { slot, id: 'x' }, world: { name: 'T', seed: 7, seedText: '7', gen: 2 }, dim, pos: [0, 0, 0, 0, 0],
  tp: 0, tick, clock: 0.2, flags: [], quest: 0, event: { a: null, k: 0, g: 0 }, spawn: [0, 0], cfg: { cheats: true, simRadius: 5, viewMax: 12, maxPlayers: 8 }, players: [] });

interface Host { sim: Sim; store: Flat; snap: SnapService; links: { p: SimPlayer; c: Conn; cl: Client }[]; add(id: string, x: number, z: number): { p: SimPlayer; c: Conn; cl: Client };
  /** Run the five flush calls' three of this service for every connection at the current tick, then pump each client. */
  flush(): void; until(every: number, link: { c: Conn }): void }
function host(solo = false): Host {
  const store = new Flat();
  let snap: SnapService;
  const sink: Sink = { emit: (to, e) => snap.emit(to, e), send: (s, m) => snap.send(s, m), broadcast: (m) => snap.broadcast(m) };
  const sim = new Sim(worldRecord(), { cheats: true, maxPlayers: solo ? 1 : 8, solo, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  snap = new SnapService(sim);
  const h: Host = {
    sim, store, snap, links: [],
    add(id, x, z) {
      const p = sim.join(id, id.toUpperCase(), null, false);
      p.loading = false; p.arriving = -1; p.body.teleport(x, GROUND, z); p.body.onGround = true;
      const cl = client('ws', store, p.body);
      const c: Conn = { id: h.links.length + 1, local: false, addr: id, buffered: 0, send: (m) => deliver(cl, m), sendBin: (b) => deliver(cl, b), close() {}, onMessage: null, onBinary: null, onClose: null };
      snap.attach(c, p);
      deliver(cl, welcome(p.slot, sim.tick));
      cl.s.pump();
      const l = { p, c, cl };
      h.links.push(l);
      return l;
    },
    flush() {
      for (const l of h.links) { snap.flushState(l.c); snap.flushFx(l.c); snap.flushSnap(l.c, sim.tick); }
      for (const l of h.links) { l.cl.now = sim.tick * MS; l.cl.s.pump(); }
    },
    until(every, l) { while ((sim.tick + l.c.id) % every !== 0) sim.tick++; },
  };
  return h;
}
const mobsOf = (c: Client) => c.ents.mobs.filter((m) => m.active);

test('the boss extension is written for an older animal and decoded with its life; the client tells it from the eight', () => {
  const h = host(), A = h.add('a', 0.5, 0.5), realm = h.sim.realms[0];
  const m = h.sim.elders.spawnAt(realm, mob('elder_gnawer'), 10, GROUND, 0, 'elder_gnawer@0:1,1')!;
  m.hp = 600; m.es!.phase = 0;
  h.until(SNAP_EVERY, A); h.flush();
  const d = decodeSnapshot(A.cl.bins.at(-1)!)!, sm = d.mobs.find((q) => q.id === m.id)!;
  assert.ok(sm, 'in the snapshot');
  A.cl.ents.netTick(STEP);
  const v = A.cl.ents.mobs.find((q) => q.active && q.id === m.id)!;
  assert.equal(v.hp, 600); assert.equal(v.maxHp, m.maxHp);
  assert.equal(A.cl.ents.boss(), null, 'not one of the eight');
  assert.deepEqual(A.cl.ents.elder().map((q) => q.id), [m.id]);
  const rpg = new RpgMirror();
  const hm = hudModel({ rpg, buffs: new Map(), elders: A.cl.ents.elder(), x: 0.5, z: 0.5, now: 0, dim: 0, boss: null, listen: { now: 0, mobs: [], world: null, x: 0, y: 0, z: 0, sneaking: false, held: null, stats: { sk: '' } } } as never);
  assert.ok(hm.elderBar, 'the elder bar');
  assert.equal(hm.elderBar!.name, 'Store Silahādak'); assert.equal(hm.elderBar!.life, 600);
  assert.equal(hm.elderUp, 'The grinding stops. The Store Silahādak turns from the wall.');
});
test('the interest radius of an older animal is BOSS_R', () => {
  const h = host(), A = h.add('a', 0.5, 0.5), realm = h.sim.realms[0], sim = h.sim;
  const m = h.sim.elders.spawnAt(realm, mob('elder_stalker'), 150, GROUND, 0, 'elder_stalker@0:2,2')!;
  const ids = (): number[] => decodeSnapshot(A.cl.bins.at(-1)!)!.mobs.map((q) => q.id);
  h.until(SNAP_EVERY, A); h.flush();
  assert.ok(ids().includes(m.id), 'seen at 150');
  A.p.body.x = -50; sim.tick += SNAP_EVERY; h.flush();
  assert.ok(!ids().includes(m.id), 'not beyond 160');
});
test('an older animal in view beyond 88 strides is told each change of its mask, the clearing too', () => {
  const h = host(), A = h.add('a', 0.5, 0.5), realm = h.sim.realms[0], sim = h.sim;
  const m = h.sim.elders.spawnAt(realm, mob('elder_gnawer'), 110, GROUND, 0, 'elder_gnawer@0:1,1')!;
  h.until(SNAP_EVERY, A); h.flush();
  assert.ok(decodeSnapshot(A.cl.bins.at(-1)!)!.mobs.some((q) => q.id === m.id), 'in view at 110');
  const last = (): number | undefined => (A.cl.fx.filter((e) => e[0] === 'ms' && e[1] === m.id).at(-1) as [string, number, number] | undefined)?.[2];
  const run = (): void => { for (let i = 0; i < SWEEP_EVERY + SNAP_EVERY; i++) { sim.tick++; h.flush(); } };
  assert.ok(apply(realm, m, MS_LOOSE, 2));
  run();
  assert.equal(last(), MS_LOOSE, 'told it is loosened');
  end(realm, m, MS_LOOSE);
  run();
  assert.equal(last(), 0, 'told it is loosened no longer');
});
