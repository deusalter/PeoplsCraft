// What the HUD draws of step 5 (docs/rpg/DESIGN.md 2.11, 8.9, 11.9, 1.6): every field declared here, each filled by
// one call into the owning part's model.
import type { RpgMirror } from '../../client/rpg';
import { type EdgeMark, type ListenView, listenMarks } from '../../client/skillsight';
import type { MobView } from '../../render/mobView';
import { type ElderBar, elderBar, elderUp } from './elders';
import { type StateRow, statesModel } from './states';
import { askPips } from './asks';
import { type HeldStrip, bossMarks, heldStrips } from './stones';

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
  /** Where the player's open asks point in this realm (5.9): compass pips. */
  askPips: { x: number; z: number }[];
  /** The growth of the one of the eight whose bar shows: up to four marks beside its name (11.2). */
  bossMarks: number;
}
export interface HudInput { rpg: RpgMirror; buffs: ReadonlyMap<string, number>; elders: readonly MobView[]; x: number; z: number; now: number; listen: ListenView;
  /** The realm the player is in, and the creature key of the one of the eight whose bar shows, or null. */
  dim: number; boss: string | null }
export function hudModel(i: HudInput): HudModel {
  const spots: number[] = [];
  for (const [id, until] of i.rpg.spots) if (until > i.now) spots.push(id);
  return { elderBar: elderBar(i.elders, i.x, i.z, i.now), elderUp: elderUp(i.elders, i.x, i.z, i.now), held: heldStrips(i.rpg, i.x, i.z), frames: statesModel({ buffs: i.buffs, rpg: i.rpg, now: i.now }).filter((f) => f.bad && f.icon), listen: listenMarks(i.listen), spots,
    askPips: askPips(i.rpg, i.dim), bossMarks: Math.max(0, Math.min(4, bossMarks(i.rpg, i.boss))) };
}
