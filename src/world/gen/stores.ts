// The store builder (docs/rpg/DESIGN.md 9.3). Part 8 fills it; `storePlan` is read by part 7's Mud Store site.
import type { Climate } from './climate';

export interface StoreRoom { x: number; y: number; z: number; w: number; h: number; d: number; fitted: boolean }
export interface StorePlan { kind: string; rooms: StoreRoom[] }
/** The rooms of the store of `kind` whose region is (rx, rz), or null where there is none. */
export function storePlan(_kind: string, _rx: number, _rz: number, _seed: number, _cl: Climate, _gen: number): StorePlan | null { return null; }
