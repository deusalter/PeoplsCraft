// Older animals: the elder job and its target rule (docs/rpg/DESIGN.md 8). Part 7 fills it.
import type { Mob } from './mobs';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

export class ElderSim {
  constructor(readonly sim: Sim) {}
  /** Once a second (offset 20). */
  tick(): void {}
  /** One step of an older animal's body, before its kind's way of moving: its attacks (`runAttack`), its hours and habit.
   *  Where it goes this step as a direction, or null to leave the step to its kind's `ai`. */
  step(_realm: Realm, _m: Mob, _dt: number): [number, number] | null { return null; }
  /** Whom it goes for (8.2 Target), asked on every step of `MobSim.aim`; it keeps its own 4 s pace. */
  target(_realm: Realm, _m: Mob): SimPlayer | null { return null; }
}
