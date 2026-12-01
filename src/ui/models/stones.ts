// The held-stone strips, the shop's sit list and the journal's Tonight (docs/rpg/DESIGN.md 11.9). Part 10 fills it.
import type { RpgMirror } from '../../client/rpg';

export interface HeldStrip { stone: string; hand: number; roads: { bearing: number; pending: number; here: boolean }[]; sitter: string }
export function heldStrips(_m: RpgMirror, _px: number, _pz: number): HeldStrip[] { return []; }
export interface SitChoice { n: number; name: string; distance: number; least: string }
/** The stones a townsperson can be asked to sit at tonight, null where the ask is not open. */
export function sitList(_m: RpgMirror, _flags: ReadonlySet<string>, _npc: string): SitChoice[] | null { return null; }
/** The growth `g` of the one of the eight whose bar shows (`key` its creature key), 0..4 marks beside its name (11.2 Shown). */
export function bossMarks(_m: RpgMirror, _key: string | null): number { return 0; }
export function stonesTonight(_m: RpgMirror): { stone: string; sitter: string }[] { return []; }
