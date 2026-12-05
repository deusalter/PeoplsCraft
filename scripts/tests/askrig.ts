// A world with no ground but a stone floor, for the tests of the asks (docs/rpg/DESIGN.md 5.10): townsfolk housed by hand,
// a block store that keeps chests, and helpers to reach a dawn and to have an asker ask a chosen template.
import { GEN, SEA } from '../../src/core/constants';
import { ASKS } from '../../src/data/asks';
import { B } from '../../src/data/blocks';
import { NPCS } from '../../src/data/npcs';
import { H_NOTCH, S_NOTCH } from '../../src/data/standing';
import { standingCheat } from '../../src/sim/standing';
import { offer } from '../../src/sim/asks';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import type { Ask } from '../../src/sim/rpgstate';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
export class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>();
  ents = new Map<string, BlockEnt>();
  /** Cells that read as not loaded: the ground the generator would have laid there (a nest) is taken as standing. */
  unready: (x: number, z: number) => boolean = () => false;
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y < SEA ? B.stone : 0); }
  ready(x: number, z: number): boolean { return !this.unready(x, z); }
  topY(): number { return SEA - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number): boolean { this.cells.set(`${x},${y},${z}`, id); return true; }
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.ents.get(`${x},${y},${z}`) ?? null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { const e = { x, y, z, kind, data } as BlockEnt; this.ents.set(`${x},${y},${z}`, e); return e; }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(): BlockEnt[] | null { return null; }
  areaReady(): boolean { return true; }
  touch(): void {}
}
export const SEED = 42;
export type Home = { x: number; y: number; z: number; npc: string | null };
export interface Rig { sim: Sim; world: WorldRecord; store: Flat; sent: { t: string; l?: unknown }[]; toasts: string[] }
export function rig(clock = 0.3, flags: string[] = [], homes: Home[] = [], state?: WorldRecord['state']): Rig {
  const sent: { t: string }[] = [], toasts: string[] = [], store = new Flat();
  const sink: Sink = { emit(_to, ev: Fx) { if (ev[0] === 't') toasts.push(ev[1] as string); }, send() {}, broadcast(m) { sent.push(m); } };
  const world: WorldRecord = {
    format: 2, id: 'w', name: 'Test', seed: SEED, seedText: String(SEED), created: 0, played: 0, gen: GEN, owner: null, palettes: [], names: {},
    state: state ?? { clock, tick: 0, rnd: 1, flags, quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes, worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
  };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log() {}, requestSave() {} });
  for (const r of sim.realms) { r.mobs.hostileCap = 0; r.mobs.passiveCap = 0; }
  const given = state?.flags ?? flags;
  // the notch flags given stand on as many points, which a world's history alone would not give
  for (const k of ['h', 's'] as const) {
    const th = k === 'h' ? H_NOTCH : S_NOTCH, n = Math.max(0, ...th.map((_, i) => (given.includes(`notch:${k}.${i + 1}`) ? i + 1 : 0)));
    if (n) standingCheat(sim, ['standing', k, String(th[n - 1])]);
  }
  return { sim, world, store, sent, toasts };
}
/** The same world loaded again from what a save of it would hold. */
export function reload(r: Rig): Rig {
  return rig(0, [], [], JSON.parse(JSON.stringify(r.sim.exportShared())) as WorldRecord['state']);
}
export function stand(sim: Sim, id: string, x: number, z: number, y = SEA): SimPlayer {
  const p = sim.players.get(id) ?? sim.join(id, id, null, false);
  p.loading = false; p.arriving = -1; p.clientReady = true; p.body.teleport(x, y, z);
  return p;
}
export function run(sim: Sim, n: number): void {
  for (let i = 0; i < n; i++) { for (const p of sim.players.values()) { p.lastMoveTick = sim.tick; p.stalled = false; } sim.step(); }
}
/** Steps until the clock has passed the next whole day and the asks job has run once after it. */
export function toDawn(sim: Sim): void {
  sim.shared.clock = Math.floor(sim.shared.clock) + 0.999;
  run(sim, 1);
  run(sim, 72 + 61);
}
export const npcIdx = (k: string): number => NPCS.findIndex((n) => n.key === k);
/** Has `npc` ask template `id` now: its count of asks given is stepped on until the hash picks it. */
export function force(sim: Sim, npc: string, id: string): Ask {
  const l = (sim.shared.asks ??= []), counts = (sim.shared.askN ??= {});
  for (let k = 0; k < 200; k++) {
    counts[npc] = k;
    const a = offer(sim, npc);
    if (a && ASKS[a.t].id === id) {
      const i = l.findIndex((q) => q.a === npc);
      if (i >= 0) l.splice(i, 1);
      l.push(a);
      return a;
    }
  }
  throw new Error(`${npc} never asks ${id}`);
}
/** A shop of `npc` open for `p`, its townsperson standing beside the player. */
export function shop(sim: Sim, p: SimPlayer, npc: string): void {
  const d = NPCS.find((n) => n.key === npc)!, m = sim.realms[0].mobs.spawn(d.mob, p.body.x + 1, p.body.y, p.body.z)!;
  p.window = { mode: 'shop', npc, mob: m.id, sold: [] };
}
export const xpOf = (p: SimPlayer): number => p.stats.level * 1e6 + p.stats.xp;
