// What the map knows, marks and travel (docs/rpg/DESIGN.md 10). `KnownSet` is shared by host and client; part 1 makes
// its methods store nothing and part 9 fills them.
import type { Climate } from '../world/gen/climate';
import type { C2SOf } from '../net/protocol';
import { laterMsg } from './later';
import type { SimPlayer } from './player';
import type { Sim } from './sim';

/** The crew's known cells of 32 strides, by realm (10.3). */
export class KnownSet {
  /** Cells first known since the last `take`, by realm: pairs of cell coordinates. */
  readonly fresh: [number[], number[], number[]] = [[], [], []];
  /** Make known every cell whose centre is within the sight radius of (x, z); the cells first known. */
  mark(_d: number, _x: number, _z: number): number[] { return []; }
  /** Cells told by the host (pairs). */
  add(_d: number, _cells: readonly number[]): void {}
  has(_d: number, _cx: number, _cz: number): boolean { return false; }
  /** As saved and sent in `welcome`. */
  toWire(): [Record<string, string>, Record<string, string>, Record<string, string>] { return [{}, {}, {}]; }
  fromWire(_w: [Record<string, string>, Record<string, string>, Record<string, string>] | undefined): void {}
  /** A revision that changes whenever a cell is added. */
  rev = 0;
}
/** The crew's marks (10.2). */
export interface Mark { id: number; by: string; d: number; x: number; z: number; i: number }
/** C2S `mark`, `unmark` and `travel` (10.5). */
export function markMsg(sim: Sim, p: SimPlayer, _m: C2SOf<'mark'>): boolean { return laterMsg(sim, p); }
export function unmarkMsg(sim: Sim, p: SimPlayer, _m: C2SOf<'unmark'>): boolean { return laterMsg(sim, p); }
export function travelMsg(sim: Sim, p: SimPlayer, _m: C2SOf<'travel'>): boolean { return laterMsg(sim, p); }
/** The fight rule of the map and the Recall Stone alike (10.2): true while the player may not travel. */
export function inFight(_sim: Sim, _p: SimPlayer): boolean { return false; }
/** The `fire_ring` origins in known cells (5.2), host and client alike: [x, z] of each. */
export function seenFires(_known: KnownSet, _seed: number, _cl: Climate, _gen: number): [number, number][] { return []; }
/** Once a second (offset 35): discovery, and the `known` message. */
export function knownTick(_sim: Sim): void {}
