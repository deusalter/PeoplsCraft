// What the tests of the skill trees share (docs/rpg/DESIGN.md 1.11): ops on a player's own stats, and ranks set by name.
import { nodeIndex } from '../../src/data/skills';
import { type InvOp, type OpResult, applyOp } from '../../src/sim/invops';
import type { SimPlayer } from '../../src/sim/player';

/** Run a skill op on `p` as the host would. */
export function op(p: SimPlayer, o: 'learn' | 'letgo' | 'keep', id: string): OpResult {
  return applyOp({ inv: p.inv, stats: p.stats, box: null, window: null }, { o, n: nodeIndex(id) } as InvOp, { seq: 1, rnd: () => 0.5, flags: new Set(), creative: false, drop() {}, flag() {} });
}
/** Give `p` ranks by node id, whatever the points. */
export function ranks(p: SimPlayer, r: Record<string, number>): void {
  const a = p.stats.sk.split('');
  for (const [id, n] of Object.entries(r)) a[nodeIndex(id)] = String(n);
  p.stats.sk = a.join(''); p.stats.recompute(p.inv);
}
