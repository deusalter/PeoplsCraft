// Living 3D Echo Companion specs shared by simulation (autonomous pulses, healing, Arm restore,
// chain lightning, homing moon-slivers, Resonance charging) and rendering (shoulder companions).
// Pure data with zero runtime dependencies.

export type EchoKey =
  | 'wisp_lantern_echo'
  | 'spore_sprite_echo'
  | 'storm_owl_echo'
  | 'prism_seraph_echo'
  | 'cleft_moon_echo';

export interface EchoDef {
  key: EchoKey;
  tier: 1 | 2 | 3 | 4 | 5;
  interval: number;
  range: number;
  proj?: string;
  dmg: number;
  healHp?: number;
  armRestore?: number;
  resGain?: number;
  chainJumps?: number;
  color: number;
  accent: number;
}

export const ECHOES: readonly EchoDef[] = [
  {
    key: 'wisp_lantern_echo',
    tier: 1,
    interval: 5.5,
    range: 10,
    dmg: 0,
    healHp: 3,
    color: 0xffd27a,
    accent: 0xff7a2a,
  },
  {
    key: 'spore_sprite_echo',
    tier: 2,
    interval: 3.8,
    range: 14,
    proj: 'sporebomb',
    dmg: 18,
    color: 0x4ae6b8,
    accent: 0xc07bff,
  },
  {
    key: 'storm_owl_echo',
    tier: 3,
    interval: 4.0,
    range: 18,
    proj: 'lightning',
    dmg: 34,
    chainJumps: 2,
    color: 0x6ce8ff,
    accent: 0xfff0a0,
  },
  {
    key: 'prism_seraph_echo',
    tier: 4,
    interval: 3.4,
    range: 20,
    proj: 'prismray',
    dmg: 54,
    healHp: 4,
    armRestore: 6,
    color: 0xf6a0f0,
    accent: 0x6ce8ff,
  },
  {
    key: 'cleft_moon_echo',
    tier: 5,
    interval: 2.6,
    range: 24,
    proj: 'moonblade',
    dmg: 78,
    resGain: 4,
    color: 0xff5ce0,
    accent: 0xfff0d0,
  },
];

const ECHO_BY_KEY = new Map<string, EchoDef>(ECHOES.map((e) => [e.key, e]));

/** Look up an Echo Companion definition by item key, or null if not an Echo. */
export function echoOf(key: string | null | undefined): EchoDef | null {
  if (!key) return null;
  return ECHO_BY_KEY.get(key) ?? null;
}

/** Return the highest-tier Echo Companion present in an iterable of item keys (trinkets, hotbar). */
export function bestEchoIn(keys: Iterable<string>): EchoDef | null {
  let best: EchoDef | null = null;
  for (const key of keys) {
    const e = ECHO_BY_KEY.get(key);
    if (e && (!best || e.tier > best.tier)) {
      best = e;
    }
  }
  return best;
}
