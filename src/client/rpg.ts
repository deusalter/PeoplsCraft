// The client's mirrors of step 5 state (docs/rpg/DESIGN.md 0.7, 10.3): what the crew shares, the states of creatures in
// view, Spotter's marks and loosened blocks, and the player's own states. State only, no DOM: the windows' models, the
// HUD and the bot read it. Every mirror starts again from `welcome`. Part 1 writes it whole; later parts read it.
import type { AskWire, ElderWire, GateWire, HeldWire, MarkWire, S2C, S2COf, StoneWire, StoreWire } from '../net/protocol';
import { KnownSet } from '../sim/known';

/** What the mirrors need of a session. */
export interface RpgLink { on<T extends S2C['t']>(type: T, fn: (m: S2COf<T>) => void): void }

export class RpgMirror {
  standing = { h: 0, s: 0 };
  asks: AskWire[] = [];
  /** The crew's known cells, filled by the `KnownSet` of src/sim/known.ts. */
  readonly known = new KnownSet();
  marks: MarkWire[] = [];
  gates: GateWire[] = [];
  stores: StoreWire[] = [];
  /** Older animals' sites killed, with the day (8.5). */
  readonly elders = new Map<string, number>();
  held: HeldWire[] = [];
  /** Growth `g` of each of the eight that has any (11.5). */
  readonly stones = new Map<number, number>();
  /** Creature id to its state mask (2.7), for creatures with any. */
  readonly states = new Map<number, number>();
  /** Creature id to the performance time Spotter's mark lasts until (1.2 r6b). */
  readonly spots = new Map<number, number>();
  /** Loosened cells, "x,y,z", to the sim tick they set again (2.7). */
  readonly loose = new Map<string, number>();
  /** The player's own states as the last `stats` gave them: [key, value, end tick]. */
  ps: [string, number, number][] = [];
  /** The sim tick of the last `welcome` or `time`, and the performance time it came, to count a state's end down. */
  tick = 0; tickAt = 0;
  /** Raised by every change, one counter per mirror, so a model redraws only when there is something new. */
  rev = { standing: 0, asks: 0, known: 0, marks: 0, gates: 0, stores: 0, elders: 0, held: 0, stones: 0, states: 0, ps: 0 };

  /** The clock the mirror counts by: the one `connect` was given. */
  private clock: () => number = () => performance.now();
  connect(s: RpgLink, now: () => number = () => performance.now()): void {
    this.clock = now;
    s.on('welcome', (m) => {
      this.standing = { ...m.standing }; this.asks = m.asks; this.known.fromWire(m.known); this.marks = m.marks; this.gates = m.gates; this.stores = m.stores;
      this.elders.clear(); for (const [k, d] of m.elders) this.elders.set(k, d);
      this.held = m.held; this.stones.clear(); for (const [n, g] of m.stones) this.stones.set(n, g);
      this.states.clear(); this.spots.clear(); this.loose.clear(); this.ps = [];
      this.tick = m.tick; this.tickAt = now();
      for (const k of Object.keys(this.rev) as (keyof RpgMirror['rev'])[]) this.rev[k]++;
    });
    s.on('time', (m) => { this.tick = m.tick; this.tickAt = now(); });
    s.on('stats', (m) => { this.ps = m.ps ?? []; this.rev.ps++; });
    s.on('standing', (m) => { this.standing = { h: m.h, s: m.s }; this.rev.standing++; });
    s.on('asks', (m) => { this.asks = m.l; this.rev.asks++; });
    s.on('known', (m) => { this.known.add(m.d, m.c); this.rev.known++; });
    s.on('marks', (m) => { this.marks = m.l; this.rev.marks++; });
    s.on('gates', (m) => { this.gates = m.l; this.rev.gates++; });
    s.on('stores', (m) => { this.stores = m.l; this.rev.stores++; });
    s.on('elders', (m) => { for (const [k, d] of m.l) this.elders.set(k, d); for (const k of m.del ?? []) this.elders.delete(k); this.rev.elders++; });
    s.on('held', (m) => { this.held = m.l; this.rev.held++; });
    s.on('stones', (m) => { this.stones.clear(); for (const [n, g] of m.l) this.stones.set(n, g); this.rev.stones++; });
    s.on('fx', (m) => {
      for (const ev of m.l) {
        if (ev[0] === 'ms') { if (ev[2]) this.states.set(ev[1], ev[2]); else this.states.delete(ev[1]); this.rev.states++; }
        else if (ev[0] === 'md') { if (this.states.delete(ev[1])) this.rev.states++; this.spots.delete(ev[1]); }
        else if (ev[0] === 'sp') this.spots.set(ev[1], now() + ev[2] * 1000);
        else if (ev[0] === 'lb') this.loose.set(`${ev[1]},${ev[2]},${ev[3]}`, this.nowTick(now()) + Math.round(ev[4] * 60));
      }
    });
  }
  /** The sim tick the client's clock stands at, counted on from the last `time`. */
  nowTick(t = this.clock()): number { return this.tick + Math.floor(((t - this.tickAt) / 1000) * 60); }
  /** A creature left view: what was known of its states goes, to be told again when it comes back. */
  forget(id: number): void { if (this.states.delete(id)) this.rev.states++; this.spots.delete(id); }
  /** The mask of a creature in view, 0 for none. */
  stateOf(id: number): number { return this.states.get(id) ?? 0; }
  /** Is the cell loosened now (the client's `breakTime`)? */
  isLoose(x: number, y: number, z: number): boolean { const t = this.loose.get(`${x},${y},${z}`); return t !== undefined && t > this.nowTick(); }
}
