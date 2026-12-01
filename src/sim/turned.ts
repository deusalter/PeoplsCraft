// Turned (docs/rpg/DESIGN.md 2.4): feeders that will not step inside a held ward at night. Part 2 fills it.
import type { Mob } from './mobs';
import type { Realm } from './realm';

/** Once a tick for the realm: wards, and creatures turned at their edge. */
export function turnedTick(_realm: Realm, _dt: number): void {}
/** The point creature `m` walks toward instead of its target while turned, or null. */
export function turnedGoal(_realm: Realm, _m: Mob): [number, number] | null { return null; }
