// Scenario rework (docs/rpg/DESIGN.md 3.10): rework and settling. Registered by part 1 so that part 4 writes only this file.
import type { Ctx } from '../bot/runner';

export default async function rework(ctx: Ctx): Promise<void> {
  ctx.check(false, 'scenario rework is part 4\'s, not built yet');
}
