// What a step 5 stub answers until its part fills it (docs/rpg/DESIGN.md 13): a refusal with the text `toast:rpg_later`.
import { tx } from '../core/text';
import type { OpResult } from './invops';
import type { SimPlayer } from './player';
import type { Sim } from './sim';

/** An op refused until its part comes. */
export const laterOp = (): OpResult => ({ ok: false, snd: 'error', msg: tx('toast:rpg_later') });
/** A cheat's reply until its part comes. */
export const laterCmd = (): string => tx('toast:rpg_later');
/** A message refused until its part comes: the sender is told. */
export function laterMsg(sim: Sim, p: SimPlayer): false {
  sim.sink.emit({ p: p.slot }, ['t', tx('toast:rpg_later'), '#ff9a8a']);
  return false;
}
