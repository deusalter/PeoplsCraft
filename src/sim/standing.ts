// Standing with each people (docs/rpg/DESIGN.md 6): the hub listeners, the fire's trade and the walkers. Part 5 fills
// these bodies.
import type { C2SOf } from '../net/protocol';
import type { Camp } from './fires';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import { laterMsg, laterOp } from './later';
import type { SimPlayer } from './player';
import type { Sim } from './sim';
import type { Mob } from './mobs';
import type { Realm } from './realm';

/** The op `give` with `a` 8 (fuel for tokens) or 9 (a night inside a fire's light) (6.6). */
export function fireOp(_s: OpState, _op: Extract<InvOp, { o: 'give' }>, _ctx: OpCtx): OpResult { return laterOp(); }
/** C2S `walk` (6.4). */
export function walkMsg(sim: Sim, p: SimPlayer, _m: C2SOf<'walk'>): boolean { return laterMsg(sim, p); }
/** One step of a fire's bodies walking with a player (`Camp.walk`). */
export function walkTick(_sim: Sim, _camp: Camp, _dt: number): void {}
/** One step of a body walking with a player: where it goes, or null to leave it to its fire. */
export function walkStep(_realm: Realm, _m: Mob, _dt: number): [number, number] | null { return null; }
/** Called once by the sim: hub listeners. */
export function initStanding(_sim: Sim): void {}
/** Once a second (offset 25): send `standing` when it changed, the dusk and dawn moves. */
export function standingTick(_sim: Sim): void {}
