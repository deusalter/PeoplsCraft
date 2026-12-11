// One dimension of the world: its blocks, block entities, light, and everything that lives in it.
import { invOp } from './actions';
import { onBlockChange, tickBlocks } from './blocks';
import { DropSim } from './drops';
import { Fluids } from './fluids';
import { BURST_R, FLOAT_R, SOUND_R } from './fx';
import { gateHas } from './gates';
import type { LightSource } from './light';
import { MobSim } from './mobs';
import { PH } from './phases';
import { active, type SimPlayer } from './player';
import { ProjSim } from './projectiles';
import type { Sim } from './sim';
import type { BlockEnt, BlockEnts, SimChunks, VoxelWrite } from './voxels';
import { tickMobStates } from './states';
import { turnedTick } from './turned';

/** The block data a realm runs on, owned by whoever holds the chunks. */
export interface RealmStore extends VoxelWrite, BlockEnts, LightSource {
  /** The block entities of one chunk, or null when it holds none or is not loaded. */
  chunkEnts(cx: number, cz: number): Iterable<BlockEnt> | null;
  /** True when every chunk within `r` chunks of the column is loaded and can be stood in. */
  areaReady(x: number, z: number, r: number): boolean;
  /** The contents of this entity changed and must be saved. Timers do not count. */
  touch(e: BlockEnt): void;
  /** Called after every block change that was not silent. */
  onChange: ((x: number, y: number, z: number, old: number, now: number) => void) | null;
}

export class Realm implements VoxelWrite, BlockEnts {
  /** Every in-memory player of this realm that is not parked, in join order. */
  readonly players: SimPlayer[] = [];
  readonly mobs: MobSim; readonly proj: ProjSim; readonly drops: DropSim; readonly fluids: Fluids;
  readonly light: LightSource;
  /** What the realm reads and writes its blocks through: its sim chunks, unless the caller of the Sim brought a store of its own. */
  readonly store: RealmStore;
  /** Seconds to the next block tick, and block ticks so far. */
  blockT = 0; blockN = 0;
  /** Players with a station, chest or forge window open, by cell key `x,y,z`. Not saved. */
  readonly viewers = new Map<string, Set<SimPlayer>>();
  private live: SimPlayer[] = [];

  constructor(readonly sim: Sim, readonly dim: 0 | 1 | 2, readonly chunks: SimChunks, store: RealmStore = chunks) {
    this.store = store; this.light = store;
    store.onChange = (x, y, z, old, now) => onBlockChange(this, x, y, z, old, now);
    chunks.onClose = (x, y, z) => this.closeViewers(x, y, z);
    chunks.onCell = (x, y, z) => this.dropGates(x, y, z);
    this.mobs = new MobSim(this); this.proj = new ProjSim(this); this.drops = new DropSim(this);
    this.fluids = new Fluids(this);
  }

  get seed(): number { return this.sim.seed; }
  get gen(): number { return this.sim.gen; }

  getBlock(x: number, y: number, z: number): number { return this.store.getBlock(x, y, z); }
  ready(x: number, z: number): boolean { return this.store.ready(x, z); }
  topY(x: number, z: number): number { return this.store.topY(x, z); }
  biomeAt(x: number, z: number): number { return this.store.biomeAt(x, z); }
  setBlock(x: number, y: number, z: number, id: number, silent = false): boolean { return this.store.setBlock(x, y, z, id, silent); }
  getEnt(x: number, y: number, z: number): BlockEnt | null { return this.store.getEnt(x, y, z); }
  setEnt(x: number, y: number, z: number, kind: string, data: any): BlockEnt | null { return this.store.setEnt(x, y, z, kind, data); }
  removeEnt(x: number, y: number, z: number): void { this.store.removeEnt(x, y, z); }
  touchEnt(e: BlockEnt): void { this.store.touch(e); }

  /** Creatures, shots, drops and block ticks. Fluids run after the portal timers of the step (see Sim.step). */
  tick(dt: number): void {
    const tm = this.sim.timing;
    let t = tm ? tm.now() : 0;
    this.mobs.tick(dt);
    tickMobStates(this, dt); turnedTick(this, dt);
    if (tm) t = tm.lap(PH.creatures, t);
    this.proj.tick(dt);
    if (tm) t = tm.lap(PH.projectiles, t);
    this.drops.tick(dt);
    if (tm) t = tm.lap(PH.drops, t);
    this.blockT -= dt; if (this.blockT <= 0) { this.blockT = 0.25; this.blockN++; tickBlocks(this, 0.25); }
    if (tm) tm.lap(PH.world, t);
  }
  /** Nobody is left here: what lived in this realm is gone. */
  suspend(): void { this.mobs.clear(); this.mobs.stateList.length = 0; this.looseCells.clear(); this.proj.clear(); this.drops.clear(); this.fluids.clear(); this.viewers.clear(); this.chunks.clear(); }
  /** Blocks loosened by a throw (docs/rpg/DESIGN.md 2.6, `c6a`): cell key to the tick it sets again. Not saved. */
  readonly looseCells = new Map<string, number>();
  /** Is the cell loosened now? */
  isLoose(x: number, y: number, z: number): boolean { const t = this.looseCells.get(`${x},${y},${z}`); return t !== undefined && t > this.sim.tick; }

  // ---- effects at a place in this realm ----
  sound(name: string, vol: number, pitch: number, x: number, y: number, z: number): void { this.sim.sink.emit({ dim: this.dim, x, y, z, r: SOUND_R }, ['s', name, vol, pitch, x, y, z]); }
  burst(kind: number, x: number, y: number, z: number, a = 0, c = 0): void { this.sim.sink.emit({ dim: this.dim, x, y, z, r: BURST_R }, ['p', kind, x, y, z, a, c]); }
  floater(x: number, y: number, z: number, text: string, color: string, big: boolean): void { this.sim.sink.emit({ dim: this.dim, x, y, z, r: FLOAT_R }, ['f', x, y, z, text, color, big]); }

  /** Active, alive, not hidden. */
  targets(): readonly SimPlayer[] {
    const l = this.live; l.length = 0;
    for (const p of this.players) if (active(p) && !p.stats.dead && !p.modes.hidden) l.push(p);
    return l;
  }
  /** The target nearest a point, within `maxR`. */
  nearest(x: number, y: number, z: number, maxR: number): SimPlayer | null {
    let best: SimPlayer | null = null, bd = maxR * maxR;
    for (const p of this.targets()) { const b = p.body, d = (b.x - x) ** 2 + (b.y - y) ** 2 + (b.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  /** Active players within `r` of a column. */
  countNear(x: number, z: number, r: number): number {
    let n = 0;
    for (const p of this.players) if (active(p) && Math.hypot(p.body.x - x, p.body.z - z) < r) n++;
    return n;
  }
  /** The player of this realm closest to a point, whatever its state. Null only in an empty realm. */
  closest(x: number, y: number, z: number): SimPlayer | null {
    const l = this.players;
    if (l.length < 2) return l[0] ?? null;
    let best = l[0], bd = Infinity;
    for (const p of l) { const b = p.body, d = (b.x - x) ** 2 + (b.y - y) ** 2 + (b.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  /** Close the window of every viewer of this cell before the block or its entity goes away (5.2): each ends as
   *  op `close` does, with its sequence left where it is, and is told `st {box: null}`. */
  closeViewers(x: number, y: number, z: number): void {
    const k = `${x},${y},${z}`, v = this.viewers.get(k);
    if (!v) return;
    for (const p of [...v]) {
      invOp(this.sim, p, p.ackSeq, { o: 'close' });
      p.window = null;
      this.sim.sink.send(p.slot, { t: 'st', ack: p.ackSeq, box: null });
    }
    this.viewers.delete(k);
  }
  /** A cell changed: a registered gate that holds it is no longer what the registry says (9). */
  private dropGates(x: number, y: number, z: number): void {
    const g = this.sim.shared.gates;
    for (let i = g.length - 1; i >= 0; i--) if (g[i].dim === this.dim && gateHas(g[i], x, y, z)) g.splice(i, 1);
  }
}
