// The step's time by phase (6.6 item 3): the rows of the budget table, each step's share kept for the last RING steps.
// The clock is the host's; the simulation only reads it through `lap`, and only while a host has armed the timers.

export const PHASES = ['inbox', 'chunks', 'players', 'creatures', 'projectiles', 'drops', 'world', 'snapshots', 'fxstate'] as const;
export type Phase = (typeof PHASES)[number];
export const PH = Object.fromEntries(PHASES.map((k, i) => [k, i])) as Record<Phase, number>;
/** Steps kept, as `SimHost.stats.tickMs` keeps them. */
export const RING = 3600;

export interface Quantiles { p50: number; p95: number; p99: number; max: number }

export class PhaseTimes {
  /** ms[phase][step % RING]. */
  readonly ms: Float32Array[] = PHASES.map(() => new Float32Array(RING));
  private cur = new Float64Array(PHASES.length);
  /** Steps ended since the timers were armed. */
  steps = 0;

  constructor(readonly now: () => number) {}

  /** Charge the time since `t0` to `phase`; returns the time now, the start of whatever comes next. */
  lap(phase: number, t0: number): number {
    const t = this.now();
    this.cur[phase] += t - t0;
    return t;
  }
  /** The step `n` (the host's count) is over: its shares go into the ring. */
  end(n: number): void {
    const i = n % RING, c = this.cur;
    for (let k = 0; k < c.length; k++) { this.ms[k][i] = c[k]; c[k] = 0; }
    this.steps++;
  }
  /** Each phase over the newest `last` steps that ended up to step `n`, no further back than the arming. */
  quantiles(n: number, last: number): Record<Phase, Quantiles> {
    const k = Math.max(0, Math.min(last, this.steps, RING)), out = {} as Record<Phase, Quantiles>, a = new Float64Array(k);
    PHASES.forEach((name, p) => {
      const r = this.ms[p];
      for (let i = 0; i < k; i++) a[i] = r[(n - i + RING * 2) % RING];
      a.sort();
      out[name] = quantilesOf(a);
    });
    return out;
  }
}

/** p50, p95, p99 and max of sorted values; all 0 for none. */
export function quantilesOf(sorted: ArrayLike<number>): Quantiles {
  const n = sorted.length, at = (f: number): number => (n ? sorted[Math.min(n - 1, Math.floor(f * n))] : 0);
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: n ? sorted[n - 1] : 0 };
}
