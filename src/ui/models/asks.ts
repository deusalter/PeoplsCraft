// The journal's Asked list and the ask of a shop (docs/rpg/DESIGN.md 5.9). Part 6 fills it.
import type { RpgMirror } from '../../client/rpg';
import type { Inventory } from '../../sim/inventory';

export interface AskedRow {
  asker: string; seat: null; title: string; said: string;
  where: { dim: number; x: number; z: number } | null;
  pay: string;
  carry: { item: string; have: number; need: number }[];
  state: 'open' | 'met' | 'lapsed';
}
/** The places of the player's open asks in realm `dim`, drawn as compass pips (5.9 `AskedRow.where`). */
export function askPips(_m: RpgMirror, _dim: number): { x: number; z: number }[] { return []; }
export function asksModel(_m: RpgMirror, _inv: Inventory): AskedRow[] { return []; }
/** The ask of the townsperson whose shop is open, and whether `give` can be pressed. */
export function shopAsk(_m: RpgMirror, _inv: Inventory, _npc: string): { ask: AskedRow | null; give: boolean } { return { ask: null, give: false }; }
