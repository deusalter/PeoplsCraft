// Scenario stores (docs/rpg/DESIGN.md 9.13): stores. Registered by part 1 so that part 8 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function stores(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario stores is part 8\'s, not built yet');
}
