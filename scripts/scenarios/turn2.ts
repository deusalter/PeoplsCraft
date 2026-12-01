// Scenario turn2 (docs/rpg/DESIGN.md 7.10): the turn. Registered by part 1 so that part 10 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function turn2(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario turn2 is part 10\'s, not built yet');
}
