// Standing with each people (docs/rpg/DESIGN.md 6): the hub listeners, the fire's trade and the walkers. Part 5 fills
// these bodies.
import type { C2SOf } from '../net/protocol';
import type { Camp } from './fires';
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import { laterCmd, laterMsg, laterOp } from './later';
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
/** A townsperson's price as the householders' notch makes it (`PRICE`, 6.3), host and client alike: `buy` for what a
 *  player buys in `currency`, `sell` for what a player sells. */
export function notchPrice(price: number, _currency: string, _flags: ReadonlySet<string>, _way: 'buy' | 'sell'): number { return price; }
/** The multiplier of the dawn chance of a march (6.2: x0.4 at sand notch 1). */
export function marchMul(_sim: Sim): number { return 1; }
/** `use` on a `great_fire` with an empty hand (`useBlock` case `burn`, 6.6): lees burned at the fire. True when it was. */
export function burnLees(_sim: Sim, _p: SimPlayer, _x: number, _y: number, _z: number): boolean { return false; }
/** `talk` to one of a fire's people: true when the fire's window may open for this player (notch 2, 6.6). */
export function fireTalk(_sim: Sim, _p: SimPlayer, _m: Mob): boolean { return false; }
/** The player took a night inside this fire's light (`SimPlayer.fireNight`): its people do not strike them tonight. */
export function fireGuest(_camp: Camp, _p: SimPlayer): boolean { return false; }
/** Once a second (offset 25): send `standing` when it changed, the dusk and dawn moves. */
export function standingTick(_sim: Sim): void {}

/** The cheat `standing h|s <n>` (6.11, 5.10, 11.10): a people's standing set to `n`, its notches with it. Its reply. */
export function standingCheat(_sim: Sim, _a: readonly string[]): string { return laterCmd(); }

/** After a successful `give` with `a` 9 (6.6): `p.fireNight` set to the fire of the open window, and `fed` given. */
export function fireNight(_sim: Sim, _p: SimPlayer): void {}
