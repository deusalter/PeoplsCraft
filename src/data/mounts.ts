// Rideable mount artifact specs shared by simulation (movement, liquid-skimming, trample damage)
// and rendering (3D mount silhouettes, wake trails). Pure data with zero runtime dependencies.

export type MountKey = 'ash_hound_whistle' | 'cloud_strider_bridle' | 'astral_hoverboard';

export interface MountDef {
  key: MountKey;
  tier: 1 | 2 | 3;
  speedMul: number;
  jumpMul: number;
  extraJumps: number;
  stepHeight: number;
  skimLiquids: boolean;
  noFallDmg: boolean;
  trampleDmg: number;
  rideOffsetY: number;
  color: number;
  wakeColor: number;
}

export const MOUNTS: readonly MountDef[] = [
  {
    key: 'ash_hound_whistle',
    tier: 1,
    speedMul: 1.65,
    jumpMul: 1.35,
    extraJumps: 0,
    stepHeight: 1.05,
    skimLiquids: false,
    noFallDmg: false,
    trampleDmg: 18,
    rideOffsetY: 0.65,
    color: 0xd9582e,
    wakeColor: 0xff9a3c,
  },
  {
    key: 'cloud_strider_bridle',
    tier: 2,
    speedMul: 1.85,
    jumpMul: 1.45,
    extraJumps: 2,
    stepHeight: 1.05,
    skimLiquids: false,
    noFallDmg: true,
    trampleDmg: 12,
    rideOffsetY: 0.8,
    color: 0x9be6ff,
    wakeColor: 0xe6f8ff,
  },
  {
    key: 'astral_hoverboard',
    tier: 3,
    speedMul: 2.05,
    jumpMul: 1.25,
    extraJumps: 1,
    stepHeight: 1.15,
    skimLiquids: true,
    noFallDmg: true,
    trampleDmg: 24,
    rideOffsetY: 0.45,
    color: 0x5ae8ff,
    wakeColor: 0xd07aff,
  },
];

const MOUNT_BY_KEY = new Map<string, MountDef>(MOUNTS.map((m) => [m.key, m]));

/** Look up a rideable mount definition by item key, or null if not a mount. */
export function mountOf(key: string | null | undefined): MountDef | null {
  if (!key) return null;
  return MOUNT_BY_KEY.get(key) ?? null;
}

/** Return the highest-tier mount present in an iterable of item keys (trinkets, hotbar, pack). */
export function bestMountIn(keys: Iterable<string>): MountDef | null {
  let best: MountDef | null = null;
  for (const key of keys) {
    const m = MOUNT_BY_KEY.get(key);
    if (m && (!best || m.tier > best.tier)) {
      best = m;
    }
  }
  return best;
}
