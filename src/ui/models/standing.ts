// The journal's Standing tab and a fire's window (docs/rpg/DESIGN.md 6.10). Part 5 fills it.
import type { RpgMirror } from '../../client/rpg';
import type { Inventory } from '../../sim/inventory';

export interface PeopleView {
  key: 'h' | 's'; name: string; holds: string; notches: number; notch: number; toward: number;
  rises: string[]; falls: string[]; opens: { notch: number; text: string; open: boolean }[];
}
export function standingModel(_m: RpgMirror, _flags: ReadonlySet<string>): PeopleView[] { return []; }
/** The three buttons of a fire's window, null where the shop is not a fire's. */
export interface FireShop {
  fuel: { have: number; per: number } | null; night: boolean; walk: boolean; why: string | null;
  /** The buttons' words, and the creature id of the fire's body the player talks to (for `walk`). */
  labels: { fuel: string; night: string; walk: string }; walkId: number | null;
}
export function fireShop(_m: RpgMirror, _inv: Inventory, _flags: ReadonlySet<string>, _npc: string): FireShop | null { return null; }
