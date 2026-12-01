// The map (docs/rpg/DESIGN.md 10.9). Part 9 fills it.
import type { RpgMirror } from '../../client/rpg';
import type { Member, Ping } from '../../client/social';
import type { PlayerView } from '../../render/playerView';
import type { Inventory } from '../../sim/inventory';
import type { Climate } from '../../world/gen/climate';

export interface MapInput {
  seed: number; gen: number; climate: Climate; rpg: RpgMirror; members: readonly Member[]; pings: readonly Ping[];
  me: { dim: number; x: number; z: number; yaw: number }; bed: [number, number, number] | null; fall: [number, number, number, number] | null;
  flags: ReadonlySet<string>; tab: 0 | 1 | 2 | string; scale: 8 | 4 | 2;
  /** Other players in the snapshots (10.2: exact within 160 strides), the pack (a `recall_stone` anywhere in it) and the stone's warmth. */
  players: readonly PlayerView[]; inv: Inventory; recallT: number;
}
export interface MapModel {
  tabs: { key: 0 | 1 | 2 | string; name: string }[]; tab: 0 | 1 | 2 | string;
  scale: 8 | 4 | 2;
  centre: { x: number; z: number };
  cells(x0: number, z0: number, x1: number, z1: number): { cx: number; cz: number; kind: number }[];
  me: { x: number; z: number; yaw: number } | null;
  friends: { seat: number; name: string; x: number; z: number; exact: boolean }[];
  pings: { seat: number; x: number; z: number; age: number }[];
  places: { id: string; kind: string; name: string; icon: string; x: number; z: number; killed: boolean }[];
  marks: { id: number; icon: number; x: number; z: number; by: number | null }[];
  gates: { kind: 1 | 2; x: number; z: number; far: string }[];
  store: { rooms: { x: number; z: number; w: number; d: number; entered: boolean; fitted: boolean }[] } | null;
  bed: { x: number; z: number } | null; fall: { x: number; z: number } | null;
  nearEnds: { seat: number; name: string; x: number; z: number; mine: boolean }[];
  travel: { can: boolean; cooling: number; why: string | null };
}
export function mapModel(v: MapInput): MapModel {
  return { tabs: [], tab: v.tab, scale: v.scale, centre: { x: v.me.x, z: v.me.z }, cells: () => [], me: null, friends: [], pings: [], places: [], marks: [], gates: [], store: null,
    bed: null, fall: null, nearEnds: [], travel: { can: false, cooling: 0, why: null } };
}
