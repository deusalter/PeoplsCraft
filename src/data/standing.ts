// Standing with each people (docs/rpg/DESIGN.md 6.2, 6.3): the notches, the bounds, and every rise and fall by the
// event that sends it. Read by the host's src/sim/standing.ts and by the client's goods and Standing tab.

export const H_NOTCH = [100, 300, 700, 1500] as const;
export const S_NOTCH = [60, 180, 400, 800, 1500] as const;
/** A notch is lost below this share of its threshold. */
export const LOSE_AT = 0.9;
export const MIN = -500, MAX = 2000;

export type StandingKey =
  | 'buy' | 'firstKill' | 'housed' | 'dawnHeld' | 'raidWon' | 'walkerSeen' | 'ask' | 'stoneHeld'
  | 'bedBroken' | 'overrun' | 'remainsByWall' | 'burnedKill' | 'leesBurned' | 'fireDeal' | 'unsupplied' | 'stoneDark'
  | 'spentLeft' | 'sitterLost' | 'nestBroken' | 'forgeDown' | 'gateShut' | 'fuel' | 'altar2Left' | 'marchLost'
  | 'altar2Bait' | 'marchBroken' | 'fireStruck';

/** `per`: what one step of the move is counted in. `coins20` 20 coins, `items4` 4 fuel items, `housed` each housed
 *  householder, `each` each thing named (a bed, a chest, a stone, a dealing). Absent: once. `ask` moves as the ask says. */
export const MOVE: Record<StandingKey, { h?: number; s?: number; per?: 'coins20' | 'items4' | 'housed' | 'each' }> = {
  buy: { h: 1, per: 'coins20' },
  firstKill: { h: 80 },
  housed: { h: 40, s: -20 },
  dawnHeld: { h: 2, per: 'housed' },
  raidWon: { h: 30 },
  walkerSeen: { h: 5 },
  ask: {},
  stoneHeld: { h: 40, s: -30, per: 'each' },
  bedBroken: { h: -80 },
  overrun: { h: -30, per: 'each' },
  remainsByWall: { h: -5, per: 'each' },
  burnedKill: { h: -1, s: 2 },
  leesBurned: { h: -2, s: 2, per: 'coins20' },
  fireDeal: { h: -5, per: 'each' },
  unsupplied: { h: -3, per: 'housed' },
  stoneDark: { h: -20, per: 'each' },
  spentLeft: { h: -10, per: 'each' },
  sitterLost: { h: -150 },
  nestBroken: { s: 5 },
  forgeDown: { s: 15 },
  gateShut: { s: 15 },
  fuel: { s: 1, per: 'items4' },
  altar2Left: { s: 20 },
  marchLost: { s: 10 },
  altar2Bait: { s: -60 },
  marchBroken: { s: -40 },
  fireStruck: { s: -10, per: 'each' },
};

/** The crew's fuel rise a day, across all fires. */
export const FUEL_DAY_MAX = 20;
/** Buy and sell multipliers by householder notch (0..4). */
export const PRICE = { buy: [1, 0.95, 0.95, 0.9, 0.9], sell: [1, 1.15, 1.15, 1.3, 1.3] } as const;
export const FUEL_PER_TOKEN = 16;
/** Tokens a night inside a fire's light costs. */
export const NIGHT_TOKENS = 1;
/** Coins burned at a fire with one use of an empty hand (6.6). */
export const BURN_COINS = 20;

/** The forges and benches of remains whose pulling down raises the sand-country people (6.2 `forgeDown`). */
export const FORGES = ['emberforge', 'voidkiln', 'prism_crucible', 'eclipse_forge', 'bench2', 'bench3', 'bench4', 'bench5', 'sealed_bench'] as const;
/** What the walkers will not go near (6.4): a forge of remains, a bench, a guest bed; they wait outside `door` strides. */
export const SHUNNED = [...FORGES, 'guest_bed', 'guest_bed_held'] as const;

/** Which line of `fire.say:walk_refused` names each cause a walk is refused for (6.4). */
export const WALK_REFUSED = { feeder: 0, staff: 1 } as const;
/** The walkers of sand notch 4 (6.4). */
export const WALK = {
  /** They keep between these strides of the player. */
  near: 3, far: 6,
  /** Hostile feeders within this of the player are struck; a nest within `nest` is broken in `nestT` seconds. */
  strike: 12, nest: 8, nestT: 4,
  /** They go home when the player is this far off. */
  leash: 64,
  /** One farther than this from its place by the player, or held this many seconds beyond `far` without drawing nearer, is set down there. */
  catchUp: 16, stuck: 3,
  /** At the walk's end each goes to a place this far from its fire. */
  home: 4,
  /** The player must stand within this of the body to ask. */
  ask: 5,
  /** They wait this far from a gate frame, and from what they shun. */
  gate: 3, door: 4,
  /** A walker's blow, as the table gives an `ashen_raider`. */
  dmg: 24,
} as const;

/** The notch reached by `v` points from notch `had`: gained at a threshold, lost only below `LOSE_AT` of it. */
export function notchOf(v: number, th: readonly number[], had: number): number {
  let n = 0;
  for (let i = 0; i < th.length; i++) if (v >= th[i] || (i < had && v >= th[i] * LOSE_AT)) n = i + 1; else break;
  return n;
}
/** The householder notch the flags hold (0..4). */
export function hNotch(flags: ReadonlySet<string>): number {
  let n = 0;
  for (let i = 1; i <= H_NOTCH.length; i++) if (flags.has('notch:h.' + i)) n = i;
  return n;
}
