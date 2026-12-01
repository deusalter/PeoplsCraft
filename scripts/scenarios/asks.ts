// Scenario asks (docs/rpg/DESIGN.md 5.10): asks. Registered by part 1 so that part 6 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function asks(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario asks is part 6\'s, not built yet');
}
