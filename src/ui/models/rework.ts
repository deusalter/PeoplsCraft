// The bench window (docs/rpg/DESIGN.md 3.9). Part 4 fills it.
import type { Slot } from '../../sim/inventory';
import type { Inventory } from '../../sim/inventory';

export interface BenchBox { s: Slot[]; u: number; tier: number; x: number; y: number; z: number }
export interface ReworkModel {
  bench: string; tier: number; left: number;
  piece: Slot; bar: Slot; fuel: Slot; quench: Slot;
  needBars: number; barKey: string | null;
  quenchKind: 'none' | 'bar' | 'remains' | 'elder' | 'crystal' | 'charge';
  odds: { hazard: number; plain: number; likely: string[] };
  can: boolean; why: string | null;
}
export function reworkModel(box: BenchBox, _inv: Inventory, bench: string): ReworkModel {
  return { bench, tier: box.tier, left: box.u, piece: box.s[0] ?? null, bar: box.s[1] ?? null, fuel: box.s[2] ?? null, quench: box.s[3] ?? null,
    needBars: 0, barKey: null, quenchKind: 'none', odds: { hazard: 0, plain: 0, likely: [] }, can: false, why: null };
}
