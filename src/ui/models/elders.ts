// The HUD's older animal bar (docs/rpg/DESIGN.md 8.9). Part 7 fills it.
import type { MobView } from '../../render/mobView';

export interface ElderBar { name: string; life: number; most: number; seat: null }
/** The bar of the nearest older animal in view that is after a crew member or was struck lately, or null. */
export function elderBar(_elders: readonly MobView[], _px: number, _pz: number): ElderBar | null { return null; }
/** The `elder.up` line of the older animal whose bar has just first shown, for the HUD to put under the compass once. */
export function elderUp(_elders: readonly MobView[], _px: number, _pz: number): string | null { return null; }
