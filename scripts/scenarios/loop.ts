// Scenarios loop and loop1 (docs/rpg/DESIGN.md 11.10): holding a great stone. Registered by part 1 so that part 10
// writes only this file.
import type { Ctx } from '../bot/runner';

export default async function loop(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario loop is part 10\'s, not built yet');
}
export async function loop1(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario loop1 is part 10\'s, not built yet');
}
