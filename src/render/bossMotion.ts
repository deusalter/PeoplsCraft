import { MathUtils } from 'three';
import { easeOutBack } from './bossRig';

// A second stroke needs a short backswing even when the first one is still
// at full extension. Zero slope at both ends keeps the join continuous.
export function backswing(left: number, delay = 0) {
  const t = MathUtils.clamp((1 - left - delay) / 0.33, 0, 1);
  return 16 * t * t * (1 - t) * (1 - t);
}

/** Continuous render channels. A tick can change the target immediately, but
 * the shoulders, legs and banking weight settle at their own rates. */
export class BossMotion {
  walk = 0;
  turn = 0;
  stagger = 0;
  breath = 0;
  hover = 0;
  spin = 0;
  wind = 0;
  strike = 0;
  stroke = 0;
  strokeMix = 0;
  private initialized = false;
  private lastYaw = 0;
  private lastSpin = 0;
  private lastLeft = 0;
  private startWind = 1;
  private startStrike = 0;
  private startStroke = 0;
  private startMix = 1;

  sample(dt: number, yaw: number, walk: number, stagger: number, spin: number, wind = 0) {
    if (!this.initialized) {
      this.walk = walk;
      this.stagger = stagger;
      this.spin = spin;
      this.initialized = true;
    } else if (dt > 0) {
      const delta = yaw - this.lastYaw;
      const rate = Math.atan2(Math.sin(delta), Math.cos(delta)) / dt;
      this.turn = MathUtils.damp(this.turn, MathUtils.clamp(rate * 0.19, -1, 1), 10, dt);
      this.walk = MathUtils.damp(this.walk, walk, walk > this.walk ? 15 : 9, dt);
      this.stagger = MathUtils.damp(this.stagger, stagger, stagger > this.stagger ? 29 : 12, dt);
      // A new telegraph must be able to reach full extension after a break.
      this.stagger = Math.min(this.stagger, Math.max(stagger, 1 - MathUtils.smoothstep(wind, 0.4, 1)));
      if (this.stagger < 0.001) this.stagger = 0;
      // Damp angular velocity only. Scaling total rotation on stagger makes
      // a long-running halo or gullet rewind many revolutions in a frame.
      this.spin += (spin - this.lastSpin) * (1 - 0.72 * this.stagger);
    }
    this.lastYaw = yaw;
    this.lastSpin = spin;
  }

  // The Warden and raptors can fire again before the previous stroke ends.
  // Preserve both the body pose and the wing's blend with the flight cycle.
  release(left: number, wind: number, strike: number) {
    if (left > this.lastLeft) {
      const repeat = this.lastLeft > 0;
      this.startWind = repeat ? this.wind : 1;
      this.startStrike = repeat ? this.strike : 0;
      this.startStroke = repeat ? this.stroke : 0;
      this.startMix = repeat ? this.strokeMix : 1;
    }
    this.lastLeft = left;
    const release = MathUtils.smoothstep(1 - left, 0, 0.29);
    this.wind = MathUtils.lerp(this.startWind, wind, release);
    this.strike = MathUtils.lerp(this.startStrike, strike, release);
    const cut = easeOutBack(MathUtils.smoothstep(1 - left, 0, 0.42), 0.85);
    this.stroke = left > 0 ? MathUtils.lerp(this.startStroke, 1, cut)
      - 0.39 * this.startStroke * backswing(left) : 0;
    this.strokeMix = MathUtils.lerp(this.startMix, Math.max(wind, MathUtils.smoothstep(left, 0, 0.58)), release);
  }
}
