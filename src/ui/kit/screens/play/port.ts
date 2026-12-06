// What a slot asks of the hand behind it (docs/ui/WIRING.md 1.6). The mock's `Hand` plays the table of section 7 on
// sample stores; the game's hand sends the same presses to its host as ops. A screen built on this never knows which.
import type { Tip, TipLine } from '../../node';

/** A stack as a slot shows it: the thing's key, how many, and its modifier. */
export interface Stack { key: string; n: number; mod?: string }
export interface Place { store: string; i: number }

/** What the mouse does over a slot, as the last line of its tooltip says it: the take line, none, or a line given. */
export type Hint = 'slot' | 'none' | string;

export interface HandPort {
  readonly held: Stack | null;
  get(p: Place): Stack | null;
  /** Whether a slot takes a stack: the frame of growth while it is held, and the refusal. */
  takes(p: Place, s: Stack): boolean;
  /** A left press: take, put, join or swap; with shift, send the stack across; with a second quick press, gather. */
  left(p: Place, shift?: boolean, double?: boolean): void;
  /** A right press: take the larger half, or put one down. */
  right(p: Place): void;
  /** The right button held and moved onto another slot: one in each as it passes. */
  pass(p: Place): void;
  /** A left press dragged from another slot and let go here. */
  drop(p: Place): void;
  /** 1 to 9 over a slot. */
  swapWithBar(p: Place, cell: number): void;
  /** Q over a slot drops one; Ctrl and Q the stack. */
  dropFrom(p: Place, all: boolean): void;
  /** A press outside every slab with a stack held. */
  dropHeld(): void;
  /** Called with a slot the hand refused, for the frame of blood; set by the screen's bench. */
  onRefuse: ((p: Place) => void) | null;
  /** The icon a stack is drawn with. */
  icon(s: Stack): string;
  /** The tooltip of a stack, in the slot at `p` when one is given. */
  tip(s: Stack, hint: Hint, extra?: TipLine[], p?: Place): Tip | null;
  /** A slot's own words for a refusal the hand knew of, in place of the frame alone (a sale asked again). */
  note?(p: Place): string | null;
}
