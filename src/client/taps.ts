// Two presses of one key close together, told from one press and from a hold. The burst is let go on R twice so that
// holding R to sprint, or one stray press of it, never spends a full gauge.

/** Counts presses of one key: `press(now)` is true on the second of two within `gap` seconds. */
export class DoubleTap {
  private last = -Infinity;
  constructor(readonly gap = 0.3) {}
  /** One press at time `now` (seconds). True when it completes a double tap; the press after that starts again. */
  press(now: number): boolean {
    if (now - this.last <= this.gap) { this.last = -Infinity; return true; }
    this.last = now;
    return false;
  }
}
