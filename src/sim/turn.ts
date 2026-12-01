// The turn in the middle of the world (docs/rpg/DESIGN.md 7). Part 10 fills these bodies.
import type { BlockHit } from './actions';
import type { MobDef } from '../data/mobs';
import type { Mob } from './mobs';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

/** The draw count `D` at dusk (7.2). */
export function drawSources(_sim: Sim): number { return 0; }
/** Tonight's hearths not supplied (7.2). */
export function unsupplied(_sim: Sim): boolean { return false; }
/** A march fighter with no player near: what it goes for (7.2). */
export function marchTarget(_realm: Realm, _m: Mob): BlockHit | null { return null; }
/** A line of the house's said when a townsperson's trade opens (7.2: `folk.unsupplied:<who>` after an unsupplied night;
 *  `folk.draw` from the wayfinder when the draw count is 3 or more): a text id, or null. */
export function turnLine(_sim: Sim, _npc: string): string | null { return null; }
/** Raids fall on the dark night too (from `boss:7`, 7.2). */
export function darkRaids(_sim: Sim): boolean { return false; }
/** Whether a spawn rule's `event` holds now: the running event, or the dark night's moon rules during a raid (7.2). */
export function eventOn(sim: Sim, ev: string): boolean { return sim.shared.events.a === ev; }
/** A gate frame of `kind` within `r` of (x, z) on the living ground (7.2). */
export function nearGate(_realm: Realm, _x: number, _z: number, _kind: number, _r: number): boolean { return false; }
/** Gates draw: the players a spawn attempt near a frame counts more, and the hostile cap added (7.2). */
export function gateNear(_realm: Realm, _p: SimPlayer): number { return 0; }
export function gateCap(_realm: Realm, _p: SimPlayer): number { return 0; }
/** A held house ward's spawn rule covers creature kind `d` (7.2: an air feeder that never lands is not covered, so it may
 *  come up within 28 strides of a held home). */
export function homeHolds(_d: MobDef): boolean { return true; }
