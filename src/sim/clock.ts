// Simulation time: the fixed step, and what the world clock (counted in days) means for day and night.
import { smoothstep } from '../core/noise';
import { DIMS } from '../data/dims';

export const STEP = 1 / 60;

export const isNight = (clock: number): boolean => { const t = clock % 1; return t > 0.52 && t < 0.98; };

/** The night of the dark moon: the day of the clock whose `day % 8` is this. The event `moon` starts on it. */
export const DARK_MOON_DAY = 7;
/** The phase the renderer draws the moon with: 0 is the dark face, on the night of DARK_MOON_DAY; -1 the whole face, four nights off. */
export const moonPhase = (clock: number): number => ((Math.floor(clock) + 8 - DARK_MOON_DAY + 4) % 8) / 4 - 1;

/** Daylight, 0..1: the number the renderer lights the sky with (Gfx.update), from the clock alone. */
export function dayAmount(clock: number, dim: number): number {
  const a = (DIMS[dim].fixedTime ?? clock % 1) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), z = 0.32;
  // the sun's elevation, in the renderer's own order of operations so the two agree to the last bit
  return smoothstep(-0.1, 0.22, y * (1 / Math.sqrt(x * x + y * y + z * z)));
}
