// The Practice tab (docs/rpg/DESIGN.md 1.10). Part 3 draws it; until then it draws nothing.
import type { WireOp } from '../net/protocol';
import type { SkillsModel } from './models/skills';

export function drawSkills(_root: HTMLElement, _m: SkillsModel, _send: (op: WireOp) => void): void {}
