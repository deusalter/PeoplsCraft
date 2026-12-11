// Dynamic World Events data: Blood-Eclipse Surge, Solar-Flare Tempest, and Astral Rift Convergence.
// Pure machine-keyed definitions (all player-facing strings live in docs/world/play/text/system.json).
import { ITEMS } from './items';

export type WorldEventId = 'blood_eclipse' | 'solar_flare' | 'astral_convergence';

export interface WorldEventDropEntry {
  key: string;
  chance: number;
  min: number;
  max: number;
  leaderOnly?: boolean;
}

export interface WorldEventCombatBuffs {
  critChanceBonus: number;
  critDmgMult: number;
  bleedIntensity: number;
  emberDmgMult: number;
  aerialEnergyRate: number;
  resonanceGainMult: number;
  ambientResPerSec: number;
}

export interface WorldEventDef {
  id: WorldEventId;
  bannerStartKey: string;
  bannerSubKey: string;
  bannerEndKey: string;
  bannerEndSubKey: string;
  colorHex: number;
  accentHex: number;
  bannerColor: string;
  durationSec: number;
  killGoal: number;
  timeWindow: 'night' | 'day' | 'any';
  requiresTurning: boolean;
  startSound: string;
  packMobs: readonly string[];
  leaderMob: string;
  leaderHpMult: number;
  leaderDmgMult: number;
  packHpMult: number;
  packDmgMult: number;
  maxActiveMobs: number;
  spawnIntervalSec: number;
  buffs: WorldEventCombatBuffs;
  scrollPool: readonly string[];
  materialDrops: readonly WorldEventDropEntry[];
}

export const WORLD_EVENT_IDS: readonly WorldEventId[] = [
  'blood_eclipse',
  'solar_flare',
  'astral_convergence',
];

export const WORLD_EVENTS: readonly WorldEventDef[] = [
  {
    id: 'blood_eclipse',
    bannerStartKey: 'banner:wev.blood_eclipse.start',
    bannerSubKey: 'banner.sub:wev.blood_eclipse.start',
    bannerEndKey: 'banner:wev.blood_eclipse.end',
    bannerEndSubKey: 'banner.sub:wev.blood_eclipse.end',
    colorHex: 0xd82848,
    accentHex: 0xff5838,
    bannerColor: '#ff5a78',
    durationSec: 120,
    killGoal: 14,
    timeWindow: 'night',
    requiresTurning: false,
    startSound: 'horn',
    packMobs: ['moonspawn', 'gloomshade', 'lunar_howler', 'frost_stalker'],
    leaderMob: 'siege_brute',
    leaderHpMult: 3.0,
    leaderDmgMult: 1.5,
    packHpMult: 1.35,
    packDmgMult: 1.25,
    maxActiveMobs: 10,
    spawnIntervalSec: 4.5,
    buffs: {
      critChanceBonus: 0.16,
      critDmgMult: 1.25,
      bleedIntensity: 0.32,
      emberDmgMult: 1.0,
      aerialEnergyRate: 0,
      resonanceGainMult: 1.15,
      ambientResPerSec: 0,
    },
    scrollPool: [
      'scroll_lunar_rift',
      'scroll_crimson_blossom',
      'scroll_eclipse_domain',
      'scroll_shadow_swap',
      'scroll_abyssal_crown',
    ],
    materialDrops: [
      { key: 'moon_sliver', chance: 0.55, min: 1, max: 2 },
      { key: 'shade_essence', chance: 0.7, min: 1, max: 3 },
      { key: 'umbrite_bar', chance: 0.35, min: 1, max: 2 },
      { key: 'eclipse_bar', chance: 0.45, min: 1, max: 2, leaderOnly: true },
      { key: 'seam_essence', chance: 0.65, min: 1, max: 3, leaderOnly: true },
    ],
  },
  {
    id: 'solar_flare',
    bannerStartKey: 'banner:wev.solar_flare.start',
    bannerSubKey: 'banner.sub:wev.solar_flare.start',
    bannerEndKey: 'banner:wev.solar_flare.end',
    bannerEndSubKey: 'banner.sub:wev.solar_flare.end',
    colorHex: 0xffb830,
    accentHex: 0xff6a1a,
    bannerColor: '#ffd268',
    durationSec: 120,
    killGoal: 14,
    timeWindow: 'day',
    requiresTurning: false,
    startSound: 'horn',
    packMobs: ['cinder_wisp', 'ashen_raider', 'ashen_hexer', 'rustbound'],
    leaderMob: 'siege_brute',
    leaderHpMult: 2.8,
    leaderDmgMult: 1.45,
    packHpMult: 1.3,
    packDmgMult: 1.25,
    maxActiveMobs: 10,
    spawnIntervalSec: 4.5,
    buffs: {
      critChanceBonus: 0.06,
      critDmgMult: 1.0,
      bleedIntensity: 0,
      emberDmgMult: 1.35,
      aerialEnergyRate: 1.6,
      resonanceGainMult: 1.1,
      ambientResPerSec: 0,
    },
    scrollPool: [
      'scroll_solar_aegis',
      'scroll_solar_pillar',
      'scroll_ember_brand',
      'scroll_volcanic_spire',
      'scroll_gale_vault',
    ],
    materialDrops: [
      { key: 'ember_dust', chance: 0.75, min: 2, max: 4 },
      { key: 'cinder_bar', chance: 0.45, min: 1, max: 2 },
      { key: 'gold_bar', chance: 0.5, min: 1, max: 3 },
      { key: 'lumenite', chance: 0.4, min: 1, max: 2 },
      { key: 'star_shard', chance: 0.65, min: 1, max: 3, leaderOnly: true },
    ],
  },
  {
    id: 'astral_convergence',
    bannerStartKey: 'banner:wev.astral_convergence.start',
    bannerSubKey: 'banner.sub:wev.astral_convergence.start',
    bannerEndKey: 'banner:wev.astral_convergence.end',
    bannerEndSubKey: 'banner.sub:wev.astral_convergence.end',
    colorHex: 0x8c5aff,
    accentHex: 0x58e8ff,
    bannerColor: '#b490ff',
    durationSec: 135,
    killGoal: 16,
    timeWindow: 'any',
    requiresTurning: true,
    startSound: 'bell',
    packMobs: ['aether_wisp', 'rift_ray', 'shardling', 'umbral_moth'],
    leaderMob: 'shardling',
    leaderHpMult: 3.2,
    leaderDmgMult: 1.55,
    packHpMult: 1.4,
    packDmgMult: 1.3,
    maxActiveMobs: 10,
    spawnIntervalSec: 4.5,
    buffs: {
      critChanceBonus: 0.08,
      critDmgMult: 1.1,
      bleedIntensity: 0,
      emberDmgMult: 1.0,
      aerialEnergyRate: 0.5,
      resonanceGainMult: 1.75,
      ambientResPerSec: 2.5,
    },
    scrollPool: [
      'scroll_astral_well',
      'scroll_prism_beam',
      'scroll_void_rift_cut',
      'scroll_star_chorus',
      'scroll_comet_barrage',
    ],
    materialDrops: [
      { key: 'star_shard', chance: 0.6, min: 1, max: 2 },
      { key: 'seam_essence', chance: 0.65, min: 1, max: 2 },
      { key: 'shard', chance: 0.55, min: 1, max: 3 },
      { key: 'aether_bar', chance: 0.4, min: 1, max: 2 },
      { key: 'prism_bar', chance: 0.55, min: 1, max: 2, leaderOnly: true },
    ],
  },
];

export const WORLD_EVENT_TEXT_KEYS: readonly string[] = [
  'banner:wev.blood_eclipse.start',
  'banner.sub:wev.blood_eclipse.start',
  'banner:wev.blood_eclipse.end',
  'banner.sub:wev.blood_eclipse.end',
  'banner:wev.solar_flare.start',
  'banner.sub:wev.solar_flare.start',
  'banner:wev.solar_flare.end',
  'banner.sub:wev.solar_flare.end',
  'banner:wev.astral_convergence.start',
  'banner.sub:wev.astral_convergence.start',
  'banner:wev.astral_convergence.end',
  'banner.sub:wev.astral_convergence.end',
  'toast:wev_leader',
  'toast:wev_complete',
  'toast:wev_stopped',
] as const;

const BY_ID = new Map<WorldEventId, WorldEventDef>(WORLD_EVENTS.map((d) => [d.id, d]));

export function isWorldEventId(v: string | undefined): v is WorldEventId {
  return v === 'blood_eclipse' || v === 'solar_flare' || v === 'astral_convergence';
}

export function worldEventOf(id: string | undefined): WorldEventDef | undefined {
  return isWorldEventId(id) ? BY_ID.get(id) : undefined;
}

/** Deterministically roll bonus material and scroll drops for a defeated dynamic world event mob. */
export function rollWorldEventDrops(
  def: WorldEventDef,
  isLeader: boolean,
  rnd: () => number,
  luck = 1,
): { k: string; n: number }[] {
  const out: { k: string; n: number }[] = [];
  const safeLuck = Math.max(0.25, luck);

  for (let i = 0; i < def.materialDrops.length; i++) {
    const entry = def.materialDrops[i];
    if (entry.leaderOnly && !isLeader) continue;
    if (!ITEMS.has(entry.key)) continue;
    const chance = Math.min(1, entry.chance * (isLeader ? 1.45 : 1) * safeLuck);
    if (rnd() < chance) {
      const span = Math.max(1, entry.max - entry.min + 1);
      const base = entry.min + Math.floor(rnd() * span);
      const count = Math.max(1, isLeader ? base + 1 : base);
      out.push({ k: entry.key, n: count });
    }
  }

  const validScrolls: string[] = [];
  for (let i = 0; i < def.scrollPool.length; i++) {
    const sk = def.scrollPool[i];
    if (ITEMS.has(sk)) validScrolls.push(sk);
  }
  if (validScrolls.length > 0) {
    const scrollChance = isLeader ? 1 : Math.min(0.65, 0.12 * safeLuck);
    if (isLeader || rnd() < scrollChance) {
      const pick = validScrolls[Math.floor(rnd() * validScrolls.length)];
      out.push({ k: pick, n: 1 });
    }
  }

  return out;
}
