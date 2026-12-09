// What the sim keeps per creature outside the Mob object. `MobSim.spawn` hands a dead creature's pool object to the
// next one (Object.assign of a fresh Mob), so a map keyed by Mob would pass the dead one's entry to the newcomer; every
// such map is made through `perCreature`, and `MobSim.spawn` calls `forgetCreature` before it reuses an object.
import type { Mob } from './mobs';
import type { Sim } from './sim';

const maps: { delete(m: Mob): unknown }[] = [];
const hooks: ((sim: Sim, m: Mob) => void)[] = [];

/** Register a module-level map keyed by Mob; its entry for a creature is dropped when the creature's object is reused. */
export function perCreature<T extends { delete(m: Mob): unknown }>(map: T): T { maps.push(map); return map; }
/** Register a call made with a creature's object as it was (life, strikers) just before the object is reused. */
export function onReuse(fn: (sim: Sim, m: Mob) => void): void { hooks.push(fn); }
/** The pool object `m` is about to become a new creature: settle and drop what was kept for the old one. */
export function forgetCreature(sim: Sim, m: Mob): void {
  for (const fn of hooks) fn(sim, m);
  for (const w of maps) w.delete(m);
}
