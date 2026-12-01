// Scenario old (docs/rpg/DESIGN.md 4.10): named old things. Registered by part 1 so that part 4 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function old(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario old is part 4\'s, not built yet');
}
