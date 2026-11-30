// What the tests of plan D share: one Sim with no network over a made ground (flat, or the real generator's cells),
// two players in it, and the steps of the codex the crew has.
import assert from 'node:assert/strict';
import { GEN, SEA } from '../../src/core/constants';
import { B } from '../../src/data/blocks';
import { BIOMES } from '../../src/data/biomes';
import { type Step, cxFlag } from '../../src/data/codex';
import { type ChunkSource } from '../../src/sim/chunksource';
import { STEP } from '../../src/sim/clock';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import type { Mob } from '../../src/sim/mobs';
import type { SimPlayer } from '../../src/sim/player';
import type { Realm, RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';
import { Ground as GenGround } from './sitelib';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
export const CAVE = 40;

/** A realm's cells: a flat top at `top` over stone with a dark room from CAVE to CAVE + 4, or the real generator's. */
export class Ground implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  constructor(public top: number, public bio: (x: number, z: number) => number, public real: GenGround | null = null) {}
  getBlock(x: number, y: number, z: number): number {
    const c = this.cells.get(`${x},${y},${z}`);
    if (c !== undefined) return c;
    if (this.real) return this.real.get(x, y, z);
    return y === 0 ? B.bedrock : y > 0 && y < this.top && !(y >= CAVE && y < CAVE + 5) ? B.stone : 0;
  }
  ready(): boolean { return true; }
  topY(x: number, z: number): number { return this.real ? this.real.top(x, z) : this.top - 1; }
  biomeAt(x: number, z: number): number { return this.real ? this.real.cl.biomeAt(x, z) : this.bio(x, z); }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(x: number, y: number, z: number): BlockEnt | null {
    const e = this.ents.get(`${x},${y},${z}`);
    if (e || !this.real) return e ?? null;
    const g = this.real.ent(x, y, z);
    if (!g) return null;
    const n = g.kind === 'chest' ? { x, y, z, kind: 'chest', data: { s: null, loot: g.data } } : g.kind === 'nest' ? { x, y, z, kind: 'nest', data: { mob: g.data, t: 0 } } : { x, y, z, kind: g.kind, data: { loot: g.data } };
    this.ents.set(`${x},${y},${z}`, n);
    return n;
  }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { const e = { x, y, z, kind, data }; this.ents.set(`${x},${y},${z}`, e); return e; }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(x: number, y: number, z: number): number { if (!this.real) { if (y < this.top) return 0; for (const [k, v] of this.cells) { const [cx, cy, cz] = k.split(',').map(Number); if (v && cx === x && cz === z && cy > y) return 0; } return 15; } for (let k = y; k < 255; k++) if (this.getBlock(x, k, z)) return 0; return 15; }
  block(): number { return 0; }
  chunkEnts(cx: number, cz: number): BlockEnt[] | null { const l = [...this.ents.values()].filter((e) => e.x >> 4 === cx && e.z >> 4 === cz); return l.length ? l : null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
export interface Rig { sim: Sim; realm: Realm; store: Ground; ev: [Scope, Fx][]; world: WorldRecord }
export interface RigOpts { clock?: number; flags?: string[]; top?: number; bio?: string; seed?: number; real?: boolean; kills?: Record<string, number> }
export function rig(o: RigOpts = {}): Rig {
  const seed = o.seed ?? 7, real = o.real ? new GenGround(seed, 0, GEN) : null;
  const bio = BIOMES.findIndex((b) => b.key === (o.bio ?? 'plains'));
  const stores = [0, 1, 2].map((d) => new Ground(o.top ?? SEA + 10, () => (d === 1 ? BIOMES.findIndex((b) => b.key === 'hollows') : d === 2 ? BIOMES.findIndex((b) => b.key === 'rift') : bio), d === 0 ? real : null));
  const ev: [Scope, Fx][] = [];
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, owner: null, palettes: [], names: {}, gen: GEN,
    state: { clock: o.clock ?? 0.2, tick: 0, rnd: 12345, flags: o.flags ?? [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {}, ...(o.kills ? { kills: o.kills } : {}) },
  } as WorldRecord;
  const sink: Sink = { emit: (to, e) => { ev.push([to, e]); }, send: () => {}, broadcast: () => {} };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true },
    { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: (d) => stores[d], log: () => {}, requestSave: () => {} });
  return { sim, realm: sim.realms[0], store: stores[0], ev, world };
}
/** A player in play standing at (x, y, z). */
export function play(r: Rig, id: string, x: number, y: number, z: number, dim: 0 | 1 | 2 = 0): SimPlayer {
  const p = r.sim.join(id, id.toUpperCase(), null, false);
  if (dim !== 0) { const from = r.sim.realms[0].players; from.splice(from.indexOf(p), 1); r.sim.realms[dim].players.push(p); p.dim = dim; }
  p.loading = false; p.arriving = -1; p.clientReady = true;
  p.body.teleport(x, y, z); p.body.onGround = true; p.safe = [x, y, z];
  return p;
}
/** Two players of one crew side by side on the flat top. */
export function crew(o: RigOpts = {}): Rig & { a: SimPlayer; b: SimPlayer } {
  const r = rig(o), top = r.store.top;
  return { ...r, a: play(r, 'a', 0.5, top, 0.5), b: play(r, 'b', 3.5, top, 0.5) };
}
export const open = (r: Rig, subject: string, step: Step): boolean => r.sim.flags.has(cxFlag(subject, step));
/** The codex's once-a-second look, `n` times. */
export function tick(r: Rig, n = 1): void { for (let i = 0; i < n; i++) r.sim.codex.tick(); }
/** A creature of `key` that stands still where it is put. */
export function put(r: Rig, key: string, x: number, y: number, z: number, realm: Realm = r.realm): Mob {
  const m = realm.mobs.spawn(key, x, y, z);
  assert.ok(m, 'spawned ' + key);
  return m!;
}
/** `by` kills `m` with one blow. */
export function kill(r: Rig, m: Mob, by: SimPlayer | null, realm: Realm = r.realm, via: Mob | null = null): void { realm.mobs.hurt(m, 1e6, 0, 0, 0, false, by, via); }
/** Steps of the drops of a realm until the drop lying at the feet of `p` is in its pack. */
export function pick(r: Rig, p: SimPlayer, k: string, src: string | null, old: string | null = null): void {
  const realm = r.sim.realms[p.dim], before = p.inv.count(k);
  realm.drops.spawn(p.body.x, p.body.y + 0.5, p.body.z, { k, n: 1 }, 0, 0, 0, 0, null, src, old);
  for (let i = 0; i < 120 && p.inv.count(k) === before; i++) realm.drops.tick(STEP);
  assert.ok(p.inv.count(k) > before, 'picked up ' + k);
}
/** The toasts that went to everyone. */
export const toasts = (r: Rig): string[] => r.ev.filter(([to, e]) => (to as { all?: boolean }).all && e[0] === 't').map(([, e]) => e[1] as string);
