// States of a body (docs/rpg/DESIGN.md 2.3, 2.5): their names, icons and the text ids that say what they do.
// Player states travel in `stats.ps` by key; creature states in the `ms` fx as one mask, by bit.

export type PStateKey = 'draw' | 'spore' | 'overdrive' | 'burn' | 'loose' | 'carry';
export interface PState { key: PStateKey | 'fed' | 'dawn' | 'ironbark' | 'swift'; icon: string; name: string; does: string; ends: string; bad: boolean }
const P = (key: PState['key'], icon: string, bad: boolean): PState => ({ key, icon, name: `state.name:${key}`, does: `state.does:${key}`, ends: `state.ends:${key}`, bad });
/** The draw, spore, overdrive, burning, loosened and carrying raw remains, then the four buffs (2.11). Carrying has no
 *  icon of its own (2.3): its row is named in the States tab, and the HUD draws no frame for it. */
export const PSTATES: readonly PState[] = [
  P('draw', 'draw', true), P('spore', 'spore', true), P('overdrive', 'overdrive', true), P('burn', 'burn', true), P('loose', 'loose', true), P('carry', '', true),
  P('fed', 'fed', false), P('dawn', 'dawn', false), P('ironbark', 'ironbark', false), P('swift', 'swift', false),
];

export const MS_LOOSE = 1, MS_BURN = 2, MS_DOWN = 4, MS_PIN = 8, MS_GRIP = 16, MS_TURNED = 32;
export interface MState { bit: number; key: 'loose' | 'burn' | 'down' | 'pin' | 'grip' | 'turned'; name: string }
/** The six bits of `Mob.st`; the index of a row is its slot in `Mob.stT`. */
export const MSTATES: readonly MState[] = (['loose', 'burn', 'down', 'pin', 'grip', 'turned'] as const).map((key, i) => ({ bit: 1 << i, key, name: `state.name:m_${key}` }));
export const msIndex = (bit: number): number => 31 - Math.clz32(bit);

/** The arm a working costs for `steps` of overdrive (2.3: a fifth more for each), on the host and in the client's guess. */
export const OD_STEP = 0.2;
export const odMul = (steps: number): number => 1 + OD_STEP * steps;
