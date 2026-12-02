// The bench window (docs/rpg/DESIGN.md 3.9): what the piece wants, what the quench does to the odds, and whether it can
// be worked now.
import { tx } from '../../core/text';
import { MODIFIERS, TIERS, item } from '../../data/items';
import { type QuenchKey, quench } from '../../data/rework';
import { gearKind, workCheck } from '../../sim/bench';
import type { Inventory, Slot } from '../../sim/inventory';

export interface BenchBox { s: Slot[]; u: number; tier: number; x: number; y: number; z: number }
export interface ReworkModel {
  bench: string; tier: number; left: number;
  piece: Slot; bar: Slot; fuel: Slot; quench: Slot;
  needBars: number; barKey: string | null;
  quenchKind: QuenchKey;
  odds: { hazard: number; plain: number; likely: string[] };
  can: boolean; why: string | null;
  /** A `work` sent and not yet answered: the piece slot is drawn as working, and its setting is the host's to write. */
  working: boolean;
}
export function reworkModel(box: BenchBox, _inv: Inventory, bench: string, working = false): ReworkModel {
  const s = box.s, piece = s[0] ?? null, { why, need, q } = workCheck(s, box.u, box.tier);
  const t = piece ? item(piece.k).tier : undefined, mat = t !== undefined ? TIERS[t].mat : null;
  const qk: QuenchKey = q ?? 'none', qq = quench(qk);
  let likely: string[] = [];
  if (piece && gearKind(piece.k)) {
    const kind = gearKind(piece.k) === 'armor' ? 'armor' : 'weapon', mul = kind === 'armor' && qq.armor ? qq.armor : qq.mul;
    likely = MODIFIERS.filter((m) => (m.on === kind || m.on === 'any') && m.key !== 'dull' && m.key !== 'brittle')
      .map((m) => [m.name, m.weight * (mul[m.key] ?? 1)] as const).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
  }
  return { bench, tier: box.tier, left: box.u, piece, bar: s[1] ?? null, fuel: s[2] ?? null, quench: s[3] ?? null,
    needBars: need, barKey: mat ? (mat.startsWith('#') ? 'oak_planks' : mat) : null, quenchKind: qk,
    odds: { hazard: qq.hazard, plain: qq.plain, likely }, can: !why && !working, why: why && piece ? tx(why) : null, working };
}
