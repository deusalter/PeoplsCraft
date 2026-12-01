// The named old things' behaviours (docs/rpg/DESIGN.md 4), each a function the shared files call. Part 4 fills them;
// as part 1 leaves them, play is as it was.
import type { Item } from '../data/items';
import type { Inventory } from './inventory';
import { laterCmd, laterMsg } from './later';
import type { SimPlayer } from './player';
import type { Sim } from './sim';
import type { PlayerStats } from './stats';
import type { Proj } from './projectiles';
import type { Realm } from './realm';

/** `use: 'net'` and `use: 'jar'` from `onItem`. True when used. */
export function oldUse(sim: Sim, p: SimPlayer, _it: Item): boolean { return laterMsg(sim, p); }
/** Sprint allowed, and the speed multiplier (`nosprint`, `slow10`). */
export interface Gait { sprint: boolean; mul: number }
const PLAIN: Gait = { sprint: true, mul: 1 };
export function oldGait(_st: PlayerStats): Gait { return PLAIN; }
/** A knock leaves the body on the ground (`planted`). */
export function oldPlanted(_st: PlayerStats): boolean { return false; }
/** The `hunter` set rule: counts of set pieces as `recompute` makes them, changed in place. */
export function oldSet(_inv: Inventory, _counts: Map<string, number>): void {}
/** A player's projectile ended (`how`: 0 its time ran out, 1 it struck a block, 2 it struck a creature), where it stopped:
 *  the Wire Net downs the fliers near it and lies there as a drop. */
export function oldProjEnd(_realm: Realm, _proj: Proj, _how: number): void {}
/** The multiplier of the loosening a player's throw leaves (`loose2`). */
export function oldLoose(_p: SimPlayer): number { return 1; }

/** The cheat `droptest` (4.10, scenario `old`): the next drop of an old thing forced. Its reply. */
export function dropTest(_sim: Sim, _p: SimPlayer, _a: readonly string[]): string { return laterCmd(); }
