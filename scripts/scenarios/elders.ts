// Scenario elders (docs/rpg/DESIGN.md 8.10): older animals. Registered by part 1 so that part 7 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function elders(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario elders is part 7\'s, not built yet');
}
