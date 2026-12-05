// What the tests of the stores (docs/rpg/DESIGN.md 9.13) share: a host on a flat store whose chunks hold their block
// entities, and a few players stood on it.
import { B } from '../../src/data/blocks';
import { NODES } from '../../src/data/skills';
import type { S2C } from '../../src/net/protocol';
import type { ChunkSource } from '../../src/sim/chunksource';
import type { Fx, Scope, Sink } from '../../src/sim/fx';
import type { SimPlayer } from '../../src/sim/player';
import type { RealmStore } from '../../src/sim/realm';
import { Sim } from '../../src/sim/sim';
import { MemStorage, type WorldRecord } from '../../src/sim/storage';
import { type BlockEnt, EditMaps } from '../../src/sim/voxels';

export const GROUND = 64;
const NO_SOURCE: ChunkSource = { request() {}, cancel() {}, poll: () => [], pending: 0, dispose() {} };
export class Flat implements RealmStore {
  onChange: RealmStore['onChange'] = null;
  cells = new Map<string, number>(); ents = new Map<string, BlockEnt>();
  unloaded = new Set<string>();
  getBlock(x: number, y: number, z: number): number { return this.cells.get(`${x},${y},${z}`) ?? (y >= 0 && y < GROUND ? B.stone : 0); }
  ready(x: number, z: number): boolean { return !this.unloaded.has(`${x >> 4},${z >> 4}`); }
  topY(): number { return GROUND - 1; }
  biomeAt(): number { return 0; }
  setBlock(x: number, y: number, z: number, id: number, silent = false): boolean {
    if (this.getBlock(x, y, z) === id) return false;
    this.cells.set(`${x},${y},${z}`, id);
    if (!silent) this.ents.delete(`${x},${y},${z}`);
    return true;
  }
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.ents.get(`${x},${y},${z}`) ?? null; }
  setEnt(x: number, y: number, z: number, kind: string, data: unknown): BlockEnt { const e = { x, y, z, kind, data }; this.ents.set(`${x},${y},${z}`, e); return e; }
  removeEnt(x: number, y: number, z: number): void { this.ents.delete(`${x},${y},${z}`); }
  sky(): number { return 15; }
  block(): number { return 0; }
  chunkEnts(cx: number, cz: number): BlockEnt[] | null {
    if (this.unloaded.has(`${cx},${cz}`)) return null;
    const l = [...this.ents.values()].filter((e) => e.x >> 4 === cx && e.z >> 4 === cz);
    return l.length ? l : null;
  }
  areaReady(): boolean { return true; }
  touched = 0;
  touch(): void { this.touched++; }
}
export const worldRecord = (seed = 7, gen = 3): WorldRecord => ({
  format: 3, id: 'w', name: 'Test', seed, seedText: String(seed), created: 0, played: 0, owner: 'local', palettes: [], names: {}, gen,
  state: { clock: 0.2, tick: 0, rnd: 12345, flags: [], quest: 0, events: { a: null, k: 0, g: 0, l: -10 }, homes: [], worldSpawn: [0, 0], gates: [], summons: [], owed: {} },
});
export interface Rig { sim: Sim; store: Flat; ev: [Scope, Fx][]; sent: [number, S2C][]; join(id: string, x: number, y?: number, z?: number): SimPlayer; toasts(p: SimPlayer): string[] }
export function rig(world = worldRecord(), store = new Flat()): Rig {
  const ev: [Scope, Fx][] = [], sent: [number, S2C][] = [];
  const sink: Sink = { emit: (to, e) => { ev.push([to, e]); }, send: (slot, m) => { sent.push([slot, m]); }, broadcast: (m) => { sent.push([0, m]); } };
  const sim = new Sim(world, { cheats: true, maxPlayers: 8, solo: false, manual: true }, { sink, chunks: NO_SOURCE, edits: new EditMaps(new MemStorage(), []), store: () => store, log: () => {}, requestSave: () => {} });
  return {
    sim, store, ev, sent,
    join(id, x, y = GROUND, z = 0.5) {
      const p = sim.join(id, id, null, false);
      p.loading = false; p.arriving = -1; p.body.teleport(x, y, z); p.stats.recompute(p.inv);
      return p;
    },
    toasts: (p) => ev.filter(([to, e]) => (to as { p?: number }).p === p.slot && e[0] === 't').map(([, e]) => e[1] as string),
  };
}
export const hold = (p: SimPlayer, k: string, n = 1, at = 0): void => { p.inv.slots[at] = { k, n }; p.inv.sel = at; p.inv.touch(); p.stats.recompute(p.inv); };
/** Give a player one rank in a node of practice. */
export function learn(p: SimPlayer, id: string): void {
  const i = NODES.findIndex((n) => n.id === id);
  p.stats.sk = p.stats.sk.slice(0, i) + '1' + p.stats.sk.slice(i + 1);
}
