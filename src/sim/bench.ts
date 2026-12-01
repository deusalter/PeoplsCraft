// Benches and settling (docs/rpg/DESIGN.md 3): the work op, what a bench's slots take, and gear left to lie. Part 1 writes
// the box kind and its window mode; part 4 fills these bodies.
import type { Item } from '../data/items';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import { laterOp } from './later';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';
import type { BlockEnt } from './voxels';

/** Slots of a bench: the piece, the bars, the fuel, the quench. */
export const BENCH_SLOTS = 4;
/** The op `work` (3.5). */
export function workOp(_s: OpState, _op: Extract<InvOp, { o: 'work' }>, _ctx: OpCtx): OpResult { return laterOp(); }
/** May `it` go into slot `i` of a bench? */
export function benchAccepts(_i: number, _it: Item): boolean { return false; }
/** Why not, for a toast. */
export function benchRefusal(_i: number, _it: Item): string { return ''; }
/** The hardest tier the bench block `key` reworks, 0 for none. */
export function benchTier(_key: string): number { return 0; }
/** A bench block placed: its entity is made. */
export function benchPlaced(_realm: Realm, _x: number, _y: number, _z: number, _key: string): void {}
/** A chest is opened: what lay long enough in it settles (3.2), before the window opens. */
export function settle(_sim: Sim, _p: SimPlayer, _realm: Realm, _x: number, _y: number, _z: number, _ent: BlockEnt): void {}
/** After an op on an open chest: each slot's settling clock (3.2). */
export function settleClock(_sim: Sim, _realm: Realm, _x: number, _y: number, _z: number, _before: readonly (Item | null)[], _ent: BlockEnt): void {}
