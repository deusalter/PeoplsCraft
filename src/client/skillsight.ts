// The client's drawing of Listen at the rock (`k3a`) and the sight test of Spotter's mark (`r6b`) (docs/rpg/DESIGN.md
// 1.6). Part 3 fills them.
import type { VoxelRead } from '../sim/voxels';

export interface EdgeMark { x: number; y: number; z: number; kind: 'gnawer' | 'nest' }
/** Marks the HUD draws at the edge of sight while Listen at the rock holds. */
export function listenMarks(_now: number): EdgeMark[] { return []; }
/** Whether the eye at (ex, ey, ez) sees (x, y, z) with no opaque block between. */
export function spotVisible(_w: VoxelRead, _ex: number, _ey: number, _ez: number, _x: number, _y: number, _z: number): boolean { return false; }
