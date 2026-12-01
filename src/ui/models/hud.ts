// What the HUD draws of step 5 (docs/rpg/DESIGN.md 2.11, 8.9, 11.9, 1.6): every field declared here, each filled by
// one call into the owning part's model.
import type { RpgMirror } from '../../client/rpg';
import { type EdgeMark, type ListenView, listenMarks } from '../../client/skillsight';
import type { MobView } from '../../render/mobView';
import { type ElderBar, elderBar, elderUp } from './elders';
import { type StateRow, statesModel } from './states';
import { type HeldStrip, heldStrips } from './stones';

export interface HudModel {
  elderBar: ElderBar | null;
  /** The `elder.up` line under the compass when an older animal's bar first shows (8.8), else null. */
  elderUp: string | null;
  held: HeldStrip[];
  frames: StateRow[];
  /** Listen at the rock's marks at the edge of sight (`k3a`). */
  listen: EdgeMark[];
  /** Creatures under a Spotter's mark: their ids (`r6b`), drawn while in sight. */
  spots: number[];
}
export interface HudInput { rpg: RpgMirror; buffs: ReadonlyMap<string, number>; elders: readonly MobView[]; x: number; z: number; now: number; listen: ListenView }
export function hudModel(i: HudInput): HudModel {
  const spots: number[] = [];
  for (const [id, until] of i.rpg.spots) if (until > i.now) spots.push(id);
  return { elderBar: elderBar(i.elders, i.x, i.z), elderUp: elderUp(i.elders, i.x, i.z), held: heldStrips(i.rpg, i.x, i.z), frames: statesModel({ buffs: i.buffs, rpg: i.rpg }), listen: listenMarks(i.listen), spots };
}
