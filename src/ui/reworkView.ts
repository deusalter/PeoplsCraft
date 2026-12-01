// The bench window (docs/rpg/DESIGN.md 3.9). Part 4 draws it; until then it draws nothing beside the four slots.
import type { WireOp } from '../net/protocol';
import type { ReworkModel } from './models/rework';

export function drawRework(_root: HTMLElement, _m: ReworkModel, _send: (op: WireOp) => void): void {}
