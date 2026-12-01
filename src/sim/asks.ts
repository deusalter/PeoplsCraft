// Asks: bounties and side tasks (docs/rpg/DESIGN.md 5). Part 6 fills these bodies.
import type { InvOp, OpCtx, OpResult, OpState } from './invops';
import { laterOp } from './later';
import type { AskWire } from '../net/protocol';
import type { Sim } from './sim';

/** The op `give` for askers 0..7 (5.5). */
export function giveOp(_s: OpState, _op: Extract<InvOp, { o: 'give' }>, _ctx: OpCtx): OpResult { return laterOp(); }
/** Called once by the sim: hub listeners. */
export function initAsks(_sim: Sim): void {}
/** Once a second (offset 25). */
export function asksTick(_sim: Sim): void {}
/** A player talks to a townsperson (`tell` asks). */
export function askTalk(_sim: Sim, _pid: string, _npc: string): void {}
/** The open asks as they travel (5.5). */
export function asksWire(_sim: Sim): AskWire[] { return []; }
