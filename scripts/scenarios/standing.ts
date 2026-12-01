// Scenario standing (docs/rpg/DESIGN.md 6.11): standing with each people. Registered by part 1 so that part 5 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function standing(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario standing is part 5\'s, not built yet');
}
