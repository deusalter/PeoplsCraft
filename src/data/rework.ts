// Benches, quenches and the ladders of settling (docs/rpg/DESIGN.md 3.2, 3.3).

/** The hardest tier each bench reworks (`TIERS` index). */
export const BENCH_TIER: Record<string, number> = { bench2: 5, bench3: 7, sealed_bench: 7, bench4: 8, bench5: 9 };
/** The great remains each built bench is built round, and which renews its workings. */
export const BENCH_REMAINS: Record<string, string> = { bench2: 'scorched_core', bench3: 'queen_spore', sealed_bench: 'queen_spore', bench4: 'prism_heart', bench5: 'eclipse_ember' };
export type QuenchKey = 'none' | 'bar' | 'remains' | 'elder' | 'crystal' | 'charge';
export interface Quench { key: QuenchKey; hazard: number; plain: number; mul: Record<string, number>; draws: 1 | 2; armor?: Record<string, number> }
/** Modifier keys: keen Keen, savage Quenched, swift Lean, heavy Heavy, blessed Favoured, warding Thick, stalwart Dense,
 *  arcane True, radiant Glowing. `armor` is the Spent Charge's own weights on armour. */
export const QUENCH: readonly Quench[] = [
  { key: 'none', hazard: 0.12, plain: 0.08, mul: { keen: 2, swift: 2 }, draws: 1 },
  { key: 'bar', hazard: 0.12, plain: 0.08, mul: { heavy: 3, warding: 3, stalwart: 3 }, draws: 1 },
  { key: 'remains', hazard: 0.12, plain: 0.08, mul: { savage: 3 }, draws: 1 },
  { key: 'elder', hazard: 0.06, plain: 0.08, mul: { savage: 3, blessed: 3 }, draws: 1 },
  { key: 'crystal', hazard: 0.12, plain: 0.08, mul: { arcane: 3, radiant: 2 }, draws: 1 },
  { key: 'charge', hazard: 0, plain: 0, mul: { savage: 3, blessed: 3 }, armor: { stalwart: 3, radiant: 3 }, draws: 2 },
];
export const quench = (k: QuenchKey): Quench => QUENCH.find((q) => q.key === k)!;
/** One rung of a ladder: from these settings ('' for plain), to these with their weights, at this chance a round. */
export interface Rung { from: string[]; to: [string, number][]; chance: number }
export const LADDER: Record<'weapon' | 'armor' | 'acc', Rung[]> = {
  weapon: [
    { from: ['dull'], to: [['', 1]], chance: 1 },
    { from: [''], to: [['keen', 10], ['swift', 8], ['heavy', 6]], chance: 1 },
    { from: ['keen', 'swift', 'heavy', 'vital', 'arcane', 'fleet'], to: [['savage', 1]], chance: 0.25 },
    { from: ['savage'], to: [['blessed', 1]], chance: 0.05 },
  ],
  armor: [
    { from: ['brittle'], to: [['', 1]], chance: 1 },
    { from: [''], to: [['warding', 1]], chance: 1 },
    { from: ['warding', 'vital', 'arcane', 'fleet'], to: [['stalwart', 1]], chance: 0.25 },
    { from: ['stalwart'], to: [['radiant', 1]], chance: 0.05 },
  ],
  acc: [
    { from: [''], to: [['fleet', 6], ['vital', 8], ['arcane', 7]], chance: 1 },
    { from: ['fleet', 'vital', 'arcane'], to: [['lucky', 4], ['menacing', 6]], chance: 0.25 },
    { from: ['lucky', 'menacing'], to: [['radiant', 1]], chance: 0.05 },
  ],
};
export const WORKINGS = 12, SETTLE_ROUND = 8, SETTLE_MAX = 4;
