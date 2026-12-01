// Stores (docs/rpg/DESIGN.md 9): fitted stones, store chests, the stores job. Part 8 fills these bodies.
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';
import type { BlockEnt } from './voxels';

/** Once a second (offset 55): rooms entered, flooding. */
export function storesTick(_sim: Sim): void {}
/** `use` on a fitted stone (`useBlock` case `fitted`). */
export function fittedUse(_sim: Sim, _p: SimPlayer, _x: number, _y: number, _z: number): boolean { return false; }
/** A chest opened: a store chest's share for this player (9.5), sending `storeOpened` on `sim.hub` at the chest's first open.
 *  True when it was a store chest and was dealt with. */
export function storeChest(_sim: Sim, _p: SimPlayer, _realm: Realm, _x: number, _y: number, _z: number, _ent: BlockEnt): boolean { return false; }
/** A `brood_nest` that puts out nothing this time (9.4: water in one of its six neighbours). */
export function nestQuiet(_realm: Realm, _e: BlockEnt): boolean { return false; }
/** Seconds to a nest's next creature (9.4: 4 in a Sealed Store while a player is in its fitted room, else 7). */
export function nestEvery(_realm: Realm, _e: BlockEnt): number { return 7; }
/** A chest that may not be broken while its shares are open (9.5). */
export function chestHeld(_ent: BlockEnt | null | undefined): boolean { return false; }
