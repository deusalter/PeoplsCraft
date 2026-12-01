// Older animals: the elder job and its target rule (docs/rpg/DESIGN.md 8). Part 7 fills it.
import type { Mob } from './mobs';
import type { SimPlayer } from './player';
import type { Realm } from './realm';
import type { Sim } from './sim';

export class ElderSim {
  constructor(readonly sim: Sim) {}
  /** Once a second (offset 20). */
  tick(): void {}
  /** One step of an older animal's body. */
  step(_realm: Realm, _m: Mob, _dt: number): void {}
  /** Whom it goes for (8.2 Target). */
  target(_realm: Realm, _m: Mob): SimPlayer | null { return null; }
}
