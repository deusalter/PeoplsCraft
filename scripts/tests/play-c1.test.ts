// The needed changes of step 4 (docs/world/play/plan.md C.1), one test for each row, with the row's own numbers. Driven on
// one Sim with no network, over a made ground: a flat top at `top` with a cave room under it, every column of a biome the
// test chooses.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DAY_LENGTH, SEA } from '../../src/core/constants';
import { BIOME } from '../../src/data/biomes';
import { B } from '../../src/data/blocks';
import type { ChunkSource } from '../../src/sim/chunksource';
import { DARK_MOON_DAY, STEP, moonPhase } from '../../src/sim/clock';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import type { Mob } from '../../src/sim/mobs';
import type { SimPlayer } from '../../src/sim/player';
import type { Realm, RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
/** Stone up to `top - 1` under a full sky, with a dark room from CAVE to CAVE + 4 under every column. */
const CAVE = 40;
class Ground implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  constructor(public top: number, public bio: (x: number, z: number) => number) {}
  getBlock(x: number, y: number, z: number): number {
    const c = this.cells.get(`${x},${y},${z}`);
    if (c !== undefined) return c;
    return y === 0 ? B.bedrock : y > 0 && y < this.top && !(y >= CAVE && y < CAVE + 5) ? B.stone : 0;
  }
  ready(): boolean { return true; }
  topY(): number { return this.top - 1; }
  biomeAt(x: number, z: number): number { return this.bio(x, z); }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.ents.get(`${x},${y},${z}`) ?? null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { const e = { x, y, z, kind, data }; this.ents.set(`${x},${y},${z}`, e); return e; }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(_x: number, y: number): number { return y >= this.top ? 15 : 0; }
  block(): number { return 0; }
  chunkEnts(cx: number, cz: number): BlockEnt[] | null { const l = [...this.ents.values()].filter((e) => e.x >> 4 === cx && e.z >> 4 === cz); return l.length ? l : null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
interface Rig { sim: Sim; realm: Realm; store: Ground; ev: [Scope, Fx][] }
function rig(o: { clock?: number; flags?: string[]; top?: number; bio?: (x: number, z: number) => number } = {}): Rig {
  const store = new Ground(o.top ?? SEA + 10, o.bio ?? (() => BIOME.desert)), ev: [Scope, Fx][] = [];
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: 7, seedText: '7', created: 0, played: 0, owner: null, palettes: [], names: {},
    state: { clock: o.clock ?? 0.2, tick: 0, rnd: 12345, flags: o.flags ?? [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sink: Sink = { emit: (to, e) => { ev.push([to, e]); }, send: () => {}, broadcast: () => {} };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  return { sim, realm: sim.realms[0], store, ev };
}
/** A player in play standing at (x, y, z). */
function play(r: Rig, id: string, x: number, y: number, z: number): SimPlayer {
  const p = r.sim.join(id, id.toUpperCase(), null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true;
  p.body.teleport(x, y, z); p.body.onGround = true; p.safe = [x, y, z];
  return p;
}
interface Seen { key: string; x: number; y: number; z: number; event: boolean }
/** Every creature that comes up from here on, as it comes up; each is taken out again at once, so that no cap fills. */
function watch(r: Rig): Seen[] {
  const mobs = r.realm.mobs, spawn = mobs.spawn.bind(mobs), seen: Seen[] = [];
  const gone: Mob[] = [];
  mobs.spawn = (key, x, y, z) => { const m = spawn(key, x, y, z); if (m) { seen.push({ key, x, y, z, event: false }); gone.push(m); } return m; };
  const tick = mobs.tick.bind(mobs);
  // an event creature is marked just after it comes up, so the marks are read before it goes
  mobs.tick = (dt) => { for (const m of gone.splice(0)) { const s = seen.findLast((q) => q.key === m.def.key); if (s) s.event = m.event; if (m.active) mobs.remove(m); } tick(dt); };
  return seen;
}
/** `n` steps of the overworld's creatures and blocks, the events and the clock, with every player pinned where it stands. */
function run(r: Rig, n: number, pin = true): void {
  const at = new Map([...r.sim.players.values()].map((p) => [p, [p.body.x, p.body.y, p.body.z] as const]));
  for (let i = 0; i < n; i++) {
    r.sim.tick++;
    r.realm.tick(STEP);
    r.sim.events.tick(STEP);
    if (pin) for (const [p, [x, y, z]] of at) { p.body.x = x; p.body.y = y; p.body.z = z; p.body.onGround = true; }
  }
}

// ---- row 1 ----

test('row 1: the moon is dark on the night of moon, day % 8 === 7, and whole on the fourth night from it', () => {
  assert.equal(DARK_MOON_DAY, 7);
  const want = [0.25, 0.5, 0.75, -1, -0.75, -0.5, -0.25, 0];
  for (let d = 0; d < 8; d++) for (const t of [0.1, 0.6, 0.97]) assert.equal(moonPhase(d + 8 + t), want[d], `day ${d}`);
  assert.equal(moonPhase(7.7), 0, 'the dark face on day 7');
  assert.equal(moonPhase(3.7), -1, 'the whole face on day 3');
  // the event starts on the same night
  const r = rig({ clock: 7.4, flags: ['boss:3'], bio: () => BIOME.plains });
  play(r, 'a', 0.5, r.store.top, 0.5);
  r.realm.mobs.hostileCap = 0;
  while (!r.sim.shared.events.a && r.sim.shared.clock < 7.6) { r.sim.events.tick(STEP); r.sim.shared.clock += STEP / DAY_LENGTH; }
  assert.equal(r.sim.shared.events.a, 'moon');
  assert.equal(Math.floor(r.sim.shared.clock) % 8, 7);
  assert.equal(moonPhase(r.sim.shared.clock), 0);
});
