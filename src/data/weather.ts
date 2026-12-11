// Deterministic, allocation-free biome weather model shared by simulation and client renderers.
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { BIOME } from './biomes';

export type WeatherKind =
  | 'clear'
  | 'rain'
  | 'storm'
  | 'blizzard'
  | 'ashfall'
  | 'rift_squall'
  | 'dust_squall'
  | 'petal_drift';

export type WeatherOverride = WeatherKind | null;

export const WEATHER_KINDS: readonly WeatherKind[] = [
  'clear',
  'rain',
  'storm',
  'blizzard',
  'ashfall',
  'rift_squall',
  'dust_squall',
  'petal_drift',
] as const;

export const WEATHER_OVERRIDE_MODES: readonly WeatherKind[] = WEATHER_KINDS;

export interface WeatherState {
  kind: WeatherKind;
  intensity: number;         // [0, 1]
  wx: number;                // horizontal wind velocity X (blocks/sec)
  wz: number;                // horizontal wind velocity Z (blocks/sec)
  windSpeed: number;         // sqrt(wx*wx + wz*wz)
  lightningCadence: number;  // expected strikes per second (0 when non-electrical)
  skyDarkening: number;      // [0, 1] sky-darkening factor
  phase: number;             // [0, 1] deterministic phase within current weather window
  overridden: boolean;       // true when explicit override is active
}

export interface BiomeWeatherProfile {
  primary: WeatherKind;
  severe: WeatherKind;
  weatherChance: number;     // probability of active weather in a window
  stormChance: number;       // probability of severe variant when weather is active
  baseWind: number;          // baseline horizontal wind speed
}

const TWO_PI = Math.PI * 2;
const WINDOW_DAYS = 0.35;    // ~2.85 weather windows per in-game day
const RAMP_IN = 0.16;
const RAMP_OUT = 0.84;

const WEATHER_KIND_SET: ReadonlySet<string> = new Set<string>(WEATHER_KINDS);

const WEATHER_ALIASES: Readonly<Record<string, WeatherKind>> = {
  thunderstorm: 'storm',
  thunder: 'storm',
  snow: 'blizzard',
  ash: 'ashfall',
  dust: 'dust_squall',
  petals: 'petal_drift',
  cherry: 'petal_drift',
  blossom: 'petal_drift',
  rift: 'rift_squall',
};

const PROFILE_HOLLOWS: BiomeWeatherProfile = Object.freeze({
  primary: 'ashfall',
  severe: 'ashfall',
  weatherChance: 0.78,
  stormChance: 0,
  baseWind: 2.4,
});

const PROFILE_RIFT: BiomeWeatherProfile = Object.freeze({
  primary: 'rift_squall',
  severe: 'rift_squall',
  weatherChance: 0.72,
  stormChance: 0.35,
  baseWind: 4.2,
});

const PROFILE_SNOW: BiomeWeatherProfile = Object.freeze({
  primary: 'blizzard',
  severe: 'blizzard',
  weatherChance: 0.62,
  stormChance: 0.42,
  baseWind: 6.4,
});

const PROFILE_ARID: BiomeWeatherProfile = Object.freeze({
  primary: 'dust_squall',
  severe: 'dust_squall',
  weatherChance: 0.50,
  stormChance: 0.30,
  baseWind: 7.2,
});

const PROFILE_BLOOM: BiomeWeatherProfile = Object.freeze({
  primary: 'petal_drift',
  severe: 'rain',
  weatherChance: 0.68,
  stormChance: 0.18,
  baseWind: 2.8,
});

const PROFILE_WET: BiomeWeatherProfile = Object.freeze({
  primary: 'rain',
  severe: 'storm',
  weatherChance: 0.66,
  stormChance: 0.42,
  baseWind: 4.6,
});

const PROFILE_TEMPERATE: BiomeWeatherProfile = Object.freeze({
  primary: 'rain',
  severe: 'storm',
  weatherChance: 0.58,
  stormChance: 0.42,
  baseWind: 4.6,
});

const OVERRIDE_INTENSITY: Readonly<Record<WeatherKind, number>> = {
  clear: 0,
  rain: 0.72,
  storm: 0.96,
  blizzard: 0.92,
  ashfall: 0.85,
  rift_squall: 0.88,
  dust_squall: 0.86,
  petal_drift: 0.76,
};

const OVERRIDE_BASE_WIND: Readonly<Record<WeatherKind, number>> = {
  clear: 1.2,
  rain: 4.6,
  storm: 5.6,
  blizzard: 6.4,
  ashfall: 2.4,
  rift_squall: 4.2,
  dust_squall: 7.2,
  petal_drift: 2.8,
};

const SKY_DARKENING_PEAK: Readonly<Record<WeatherKind, number>> = {
  clear: 0,
  storm: 0.64,
  blizzard: 0.44,
  rain: 0.34,
  dust_squall: 0.32,
  rift_squall: 0.30,
  ashfall: 0.28,
  petal_drift: 0.06,
};

export function isWeatherKind(s: string): s is WeatherKind {
  return WEATHER_KIND_SET.has(s);
}

export function parseWeatherOverride(
  arg: string | undefined,
): { valid: boolean; override: WeatherOverride; label: string } {
  if (!arg) return { valid: false, override: null, label: '' };
  const key = arg.trim().toLowerCase();
  if (!key) return { valid: false, override: null, label: '' };
  if (key === 'auto' || key === 'off' || key === 'reset' || key === 'cycle') {
    return { valid: true, override: null, label: 'auto' };
  }
  if (isWeatherKind(key)) {
    return { valid: true, override: key, label: key };
  }
  const alias = WEATHER_ALIASES[key];
  if (alias) {
    return { valid: true, override: alias, label: alias };
  }
  return { valid: false, override: null, label: '' };
}

export function biomeWeatherProfile(dim: number, biomeId: number): BiomeWeatherProfile {
  if (dim === 1 || biomeId === BIOME.hollows || biomeId === BIOME.hollows_crystal) {
    return PROFILE_HOLLOWS;
  }
  if (dim === 2 || biomeId === BIOME.rift || biomeId === BIOME.rift_shards) {
    return PROFILE_RIFT;
  }
  if (biomeId === BIOME.taiga || biomeId === BIOME.tundra || biomeId === BIOME.peaks) {
    return PROFILE_SNOW;
  }
  if (biomeId === BIOME.desert || biomeId === BIOME.savanna) {
    return PROFILE_ARID;
  }
  if (biomeId === BIOME.bloomvale) {
    return PROFILE_BLOOM;
  }
  if (biomeId === BIOME.swamp || biomeId === BIOME.ocean || biomeId === BIOME.jungle) {
    return PROFILE_WET;
  }
  return PROFILE_TEMPERATE;
}

export function createWeatherState(): WeatherState {
  return {
    kind: 'clear',
    intensity: 0,
    wx: 0,
    wz: 0,
    windSpeed: 0,
    lightningCadence: 0,
    skyDarkening: 0,
    phase: 0,
    overridden: false,
  };
}

function shortAngleDelta(from: number, to: number): number {
  let d = (to - from) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  else if (d < -Math.PI) d += TWO_PI;
  return d;
}

function windScaleFor(kind: WeatherKind, intensity: number): number {
  switch (kind) {
    case 'clear': return 0.22;
    case 'petal_drift': return 0.45 + 0.55 * intensity;
    case 'ashfall': return 0.50 + 0.60 * intensity;
    case 'rain': return 0.65 + 0.65 * intensity;
    case 'rift_squall': return 0.85 + 0.85 * intensity;
    case 'storm': return 1.05 + 1.05 * intensity;
    case 'blizzard': return 1.00 + 1.00 * intensity;
    case 'dust_squall': return 1.05 + 1.05 * intensity;
  }
}

function lightningCadenceFor(kind: WeatherKind, intensity: number, overridden: boolean): number {
  if (kind === 'storm') {
    if (overridden) return 0.55;
    return intensity > 0.35 ? 0.55 * smoothstep(0.35, 0.96, intensity) : 0;
  }
  if (kind === 'rift_squall') {
    if (overridden) return 0.22;
    return intensity > 0.55 ? 0.22 * smoothstep(0.55, 0.88, intensity) : 0;
  }
  return 0;
}

export function sampleWeatherState(
  seed: number,
  clock: number,
  dim: number,
  biomeId: number,
  override: WeatherOverride = null,
  out?: WeatherState,
): WeatherState {
  const state = out ?? createWeatherState();
  const safeSeed = Number.isFinite(seed) ? (seed | 0) : 0;
  const safeClock = Number.isFinite(clock) ? clamp(clock, -1e9, 1e9) : 0;
  const safeDim = Number.isFinite(dim) ? (dim | 0) : 0;
  const safeBiome = Number.isFinite(biomeId) ? (biomeId | 0) : 0;

  const rawWin = safeClock / WINDOW_DAYS;
  const win = Math.floor(rawWin);
  const phase = clamp(rawWin - win, 0, 1);

  const azPrev = hash01(win - 1, safeDim, 409, safeSeed) * TWO_PI;
  const azCur = hash01(win, safeDim, 409, safeSeed) * TWO_PI;
  const azNext = hash01(win + 1, safeDim, 409, safeSeed) * TWO_PI;

  const tIn = smoothstep(0, RAMP_IN, phase);
  const tOut = smoothstep(RAMP_OUT, 1, phase);

  const azStart = azCur + 0.5 * shortAngleDelta(azCur, azPrev);
  const azEnd = azCur + 0.5 * shortAngleDelta(azCur, azNext);
  const azBlended = lerp(lerp(azStart, azCur, tIn), azEnd, tOut);

  const gustSeed = hash01(safeDim, 0, 521, safeSeed) * TWO_PI;
  const meander = 0.24 * Math.sin(safeClock * 130 + gustSeed) + 0.12 * Math.cos(safeClock * 290 + gustSeed * 1.7);
  const dirAngle = azBlended + meander;
  const gustMul = 1 + 0.22 * Math.sin(safeClock * 240 + gustSeed * 0.6) + 0.12 * Math.cos(safeClock * 510 + gustSeed * 2.1);

  let kind: WeatherKind;
  let intensity: number;
  let baseWind: number;
  const overridden = override !== null;

  if (overridden) {
    kind = override;
    intensity = OVERRIDE_INTENSITY[kind];
    baseWind = OVERRIDE_BASE_WIND[kind];
  } else {
    const profile = biomeWeatherProfile(safeDim, safeBiome);
    const active = hash01(win, safeDim, 101, safeSeed) < profile.weatherChance;
    baseWind = profile.baseWind;
    if (!active) {
      kind = 'clear';
      intensity = 0;
    } else {
      const severe = hash01(win, safeDim, 211, safeSeed) < profile.stormChance;
      kind = severe ? profile.severe : profile.primary;
      const peak = lerp(0.55, 1.0, hash01(win, safeDim, 307, safeSeed));

      const prevActive = hash01(win - 1, safeDim, 101, safeSeed) < profile.weatherChance;
      const nextActive = hash01(win + 1, safeDim, 101, safeSeed) < profile.weatherChance;

      const prevEdge = prevActive
        ? 0.5 * (lerp(0.55, 1.0, hash01(win - 1, safeDim, 307, safeSeed)) + peak)
        : 0;
      const nextEdge = nextActive
        ? 0.5 * (peak + lerp(0.55, 1.0, hash01(win + 1, safeDim, 307, safeSeed)))
        : 0;

      intensity = clamp(lerp(lerp(prevEdge, peak, tIn), nextEdge, tOut), 0, 1);
    }
  }

  const rawWind = baseWind * windScaleFor(kind, intensity) * gustMul;
  const wx = Math.cos(dirAngle) * rawWind;
  const wz = Math.sin(dirAngle) * rawWind;

  state.kind = kind;
  state.intensity = intensity;
  state.wx = wx;
  state.wz = wz;
  state.windSpeed = Math.sqrt(wx * wx + wz * wz);
  state.lightningCadence = lightningCadenceFor(kind, intensity, overridden);
  state.skyDarkening = clamp(SKY_DARKENING_PEAK[kind] * intensity, 0, 0.72);
  state.phase = phase;
  state.overridden = overridden;
  return state;
}
