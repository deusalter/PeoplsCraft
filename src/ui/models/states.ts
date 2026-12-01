// The pack's States tab and the HUD's state frames (docs/rpg/DESIGN.md 2.11). Part 2 fills it.
import type { RpgMirror } from '../../client/rpg';

export interface StateRow { key: string; name: string; icon: string; does: string; ends: string; stacks: number | null; seconds: number | null; bad: boolean }
/** What the model reads of the player: the buffs of `stats` and the step 5 mirror's `ps`. */
export interface StatsView { buffs: ReadonlyMap<string, number>; rpg: RpgMirror }
export function statesModel(_v: StatsView): StateRow[] { return []; }
