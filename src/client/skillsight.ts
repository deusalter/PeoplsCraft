// The client's drawing of Listen at the rock (`k3a`) and the sight test of Spotter's mark (`r6b`) (docs/rpg/DESIGN.md
// 1.6). Part 3 fills them.
import type { MobView } from '../render/mobView';
import type { PlayerStats } from '../sim/stats';
import type { VoxelRead } from '../sim/voxels';

export interface EdgeMark { x: number; y: number; z: number; kind: 'gnawer' | 'nest' }
/** What Listen at the rock reads on the client: the clock (ms), the creature mirror, the loaded chunks' cells, where the
 *  player stands, whether they sneak, the held item's key and their ranks (`stats.sk`). */
export interface ListenView {
  now: number; mobs: readonly MobView[]; world: VoxelRead;
  x: number; y: number; z: number; sneaking: boolean; held: string | null; stats: PlayerStats;
}
/** Marks the HUD draws at the edge of sight while Listen at the rock holds. */
export function listenMarks(_v: ListenView): EdgeMark[] { return []; }
/** Whether the eye at (ex, ey, ez) sees (x, y, z) with no opaque block between. */
export function spotVisible(_w: VoxelRead, _ex: number, _ey: number, _ez: number, _x: number, _y: number, _z: number): boolean { return false; }
