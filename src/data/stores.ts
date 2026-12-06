// The stores of step 5 (docs/rpg/DESIGN.md 9.3): what each kind holds, room by room. The builder in
// src/world/gen/stores.ts lays the rooms out and reads this table for what goes in them.

export type StoreKind = 'sea_store' | 'mud_store' | 'quarry_store' | 'sand_store' | 'air_store' | 'dungeon';
export interface StoreSpec {
  /** Rooms, or the least of a range the walk draws (the Sealed Store keeps its own 3 to 5). */
  rooms: number;
  /** The block of every shell that is not fitted. */
  shell: string;
  /** The room whose whole shell is fitted stone, counted from the last when negative; null for none. */
  fittedRoom: number | null;
  nests: [room: number, mob: string][];
  /** Rooms filled from the floor with a block, so deep. */
  fill: [room: number, block: string, height: number][];
  /** Store chests: the room and the table (a `_jar` or `_net` variant is chosen by the build's hashes). */
  chests: [room: number, table: string][];
  /** The room an older animal lies in (the Mud Store's Mahakaddam, section 8). */
  elderRoom?: number;
}

export const STORE_SPECS: Record<StoreKind, StoreSpec> = {
  sea_store: { rooms: 6, shell: 'wardstone', fittedRoom: 5, nests: [[1, 'stonegnawer'], [3, 'rustbound']], fill: [], chests: [[5, 'sea_inner'], [4, 'sea']] },
  mud_store: { rooms: 4, shell: 'fitted_stone', fittedRoom: null, nests: [[0, 'bog_lurker'], [1, 'bog_lurker'], [2, 'bog_lurker'], [3, 'bog_lurker']],
    fill: [[0, 'mud', 2], [1, 'mud', 2], [2, 'mud', 2], [3, 'mud', 3]], chests: [[3, 'mud']], elderRoom: 3 },
  quarry_store: { rooms: 2, shell: 'rough_block', fittedRoom: 1, nests: [[0, 'stonegnawer'], [1, 'stonegnawer']], fill: [], chests: [[1, 'quarry_inner']] },
  sand_store: { rooms: 4, shell: 'wardstone', fittedRoom: null, nests: [[3, 'cinder_wisp']], fill: [[0, 'sand', 3], [1, 'sand', 3], [2, 'sand', 3], [3, 'sand', 3]], chests: [[3, 'sand']] },
  air_store: { rooms: 2, shell: 'wardstone', fittedRoom: 1, nests: [], fill: [], chests: [[0, 'air'], [1, 'air_inner']] },
  dungeon: { rooms: 3, shell: 'wardstone', fittedRoom: -2, nests: [], fill: [], chests: [[-2, 'sealed'], [-1, 'store']] },
};
/** A store's key in `shared.stores` and on the wire: `<row>@<rx>,<rz>`. */
export const storeKeyOf = (kind: string, rx: number, rz: number): string => `${kind}@${rx},${rz}`;
/** Seconds a loosened stone lies loose before it sets again (9.2). */
export const LOOSE_S = 60;
/** A nest's pace while a player is inside a Sealed Store's fitted room, and otherwise (9.4). */
export const NEST_FAST = 4, NEST_SLOW = 7;
/** The long bridge (9.4): a player more than BRIDGE_FAR from any island top draws a ray within BRIDGE_RAY_R every
 *  BRIDGE_EVERY seconds, while fewer than BRIDGE_MAX are alive. */
export const BRIDGE_FAR = 16, BRIDGE_RAY_R = 32, BRIDGE_EVERY = 20, BRIDGE_MAX = 3;
/** How far from a player the stores job looks for stores (9.14). */
export const STORES_NEAR = 64;
