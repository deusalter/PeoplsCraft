// What the HUD draws of step 5 (docs/rpg/DESIGN.md 2.11, 8.9, 11.9, 1.6): every field declared here, each filled by
// one call into the owning part's model.
import type { RpgMirror } from '../../client/rpg';
import { type EdgeMark, type ListenView, listenMarks } from '../../client/skillsight';
import { hasText, tx } from '../../core/text';
import { type WeatherKind, isWeatherKind } from '../../data/weather';
import { type WorldEventId, worldEventOf } from '../../data/worldEvents';
import type { MobView } from '../../render/mobView';
import type { Inventory } from '../../sim/inventory';
import { type ElderBar, elderBar, elderUp } from './elders';
import { type BuffStripInput, type BuffStripModel, buffStripModel } from './buffStrip';
import {
  COMBAT_TOOL_KEYS,
  type CombatReadyInput,
  type CombatReadyModel,
  type CombatToolKey,
  type CombatToolPipModel,
  type CombatToolState,
  combatReadyModel,
  countCombatFlasks,
} from './combatReady';
import {
  type BossPhaseStage,
  type BossTacticalHudModel,
  type TacticalEncounterHudInput,
  type TacticalEncounterHudModel,
  type WorldEventPillModel,
  normalizeWorldEventId,
  tacticalEncounterHudModel,
} from './encounterGuide';
import { type StateRow, statesModel } from './states';
import { askPips } from './asks';
import { type PinnedCraftModel, pinnedCraftModel } from './recipeCodex';
import { type HeldStrip, bossMarks, heldStrips } from './stones';
import { type VictoryCardInput, type VictoryCardModel, victoryCardModel } from './victoryCard';

export {
  type BossPhaseStage,
  type BossTacticalHudModel,
  COMBAT_TOOL_KEYS,
  type CombatReadyInput,
  type CombatReadyModel,
  type CombatToolKey,
  type CombatToolPipModel,
  type CombatToolState,
  type TacticalEncounterHudInput,
  type TacticalEncounterHudModel,
  type WorldEventPillModel,
  combatReadyModel,
  countCombatFlasks,
  normalizeWorldEventId,
  tacticalEncounterHudModel,
};

export interface WorldEventInput {
  readonly active: boolean;
  readonly eventId: string;
  readonly progress: number;
}

export interface WorldEventModel {
  id: WorldEventId;
  progress: number;
  remainingSec: number;
  tag: string;
}

export function worldEventModel(ev: WorldEventInput | null | undefined): WorldEventModel | null {
  if (!ev?.active) return null;
  const id = normalizeWorldEventId(ev.eventId);
  if (!id) return null;
  const def = worldEventOf(id);
  if (!def) return null;
  const progress = Math.max(0, Math.min(1, ev.progress));
  const remainingSec = Math.max(0, Math.ceil((1 - progress) * def.durationSec));
  const tagKey = 'ui.core:wev.tag.' + id;
  const tag = hasText(tagKey) ? tx(tagKey) : '';
  return { id, progress, remainingSec, tag };
}

export interface WeatherHudInput {
  readonly kind: WeatherKind | string;
  readonly intensity: number;
}

export interface WeatherHudModel {
  kind: Exclude<WeatherKind, 'clear'>;
  intensity: number;
  label: string;
  shortLabel: string;
  severe: boolean;
}

type ActiveWeatherKind = Exclude<WeatherKind, 'clear'>;

const WEATHER_SHORT_TOKEN: Readonly<Record<ActiveWeatherKind, string>> = {
  rain: 'rain',
  storm: 'storm',
  blizzard: 'blizz',
  ashfall: 'ash',
  rift_squall: 'rift',
  dust_squall: 'dust',
  petal_drift: 'petal',
};

const WEATHER_SEVERE: Readonly<Record<ActiveWeatherKind, boolean>> = {
  rain: false,
  storm: true,
  blizzard: true,
  ashfall: false,
  rift_squall: true,
  dust_squall: true,
  petal_drift: false,
};

function titleWords(token: string): string {
  return token
    .split('_')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export function weatherHudModel(input: WeatherHudInput | null | undefined): WeatherHudModel | null {
  if (!input || !isWeatherKind(input.kind) || input.kind === 'clear') return null;
  if (!Number.isFinite(input.intensity) || !(input.intensity > 0.02)) return null;
  const kind: ActiveWeatherKind = input.kind;
  const labelKey = 'ui.core:wx.' + kind;
  const shortKey = 'ui.core:wx_s.' + kind;
  return {
    kind,
    intensity: Math.max(0, Math.min(1, input.intensity)),
    label: hasText(labelKey) ? tx(labelKey) : titleWords(kind),
    shortLabel: hasText(shortKey) ? tx(shortKey) : titleWords(WEATHER_SHORT_TOKEN[kind]),
    severe: WEATHER_SEVERE[kind],
  };
}

export type CombatCalloutKind = 'parry' | 'dodge' | 'stagger' | 'resonance';

export const COMBAT_CALLOUT_KINDS: readonly CombatCalloutKind[] = [
  'parry',
  'dodge',
  'stagger',
  'resonance',
] as const;

export interface CombatCalloutInput {
  readonly kind: CombatCalloutKind | string;
  /** Remaining fraction 0..1 (1 = just triggered, 0 = expired). */
  readonly remaining: number;
  /** Optional combo chain count (>= 1). */
  readonly combo?: number;
}

export interface CombatCalloutModel {
  kind: CombatCalloutKind;
  label: string;
  shortLabel: string;
  remaining: number;
  combo: number;
}

const COMBAT_CALLOUT_SET: ReadonlySet<string> = new Set(COMBAT_CALLOUT_KINDS);

const COMBAT_CALLOUT_SHORT_TOKEN: Readonly<Record<CombatCalloutKind, string>> = {
  parry: 'parry',
  dodge: 'dodge',
  stagger: 'break',
  resonance: 'burst',
};

export function isCombatCalloutKind(s: string): s is CombatCalloutKind {
  return COMBAT_CALLOUT_SET.has(s);
}

export function combatCalloutModel(input: CombatCalloutInput | null | undefined): CombatCalloutModel | null {
  if (!input || !isCombatCalloutKind(input.kind)) return null;
  if (!Number.isFinite(input.remaining) || !(input.remaining > 0.01)) return null;
  const kind: CombatCalloutKind = input.kind;
  const labelKey = 'ui.core:cb.' + kind;
  const shortKey = 'ui.core:cb_s.' + kind;
  const rawCombo = input.combo !== undefined && Number.isFinite(input.combo) ? input.combo : 1;
  return {
    kind,
    label: hasText(labelKey) ? tx(labelKey) : titleWords(kind),
    shortLabel: hasText(shortKey) ? tx(shortKey) : titleWords(COMBAT_CALLOUT_SHORT_TOKEN[kind]),
    remaining: Math.max(0, Math.min(1, input.remaining)),
    combo: Math.max(1, Math.min(99, Math.floor(rawCombo))),
  };
}

export type DirectionalPipKind = 'boss' | 'event' | 'waystone' | 'shrine';

export interface DirectionalCompassPip {
  readonly kind: DirectionalPipKind;
  readonly deg: number;
  readonly dist: number;
  readonly x: number;
  readonly z: number;
}

export interface CompassPipsInput {
  readonly x: number;
  readonly z: number;
  readonly dim: number;
  readonly rpg?: Pick<RpgMirror, 'town' | 'pylons' | 'landmarks'> | null;
  readonly bossPos?: { readonly x: number; readonly z: number; readonly dim?: number } | null;
  readonly worldEvent?: WorldEventInput | null;
  readonly worldEventPos?: { readonly x: number; readonly z: number; readonly dim?: number } | null;
  readonly shrines?: readonly { readonly x: number; readonly z: number; readonly dim?: number }[];
}

const COMPASS_PIP_MIN_DIST = 3;
const COMPASS_POI_MAX_DIST = 768;
const COMPASS_DEDUP_DIST = 8;
const COMPASS_MAX_WAYSTONES = 2;
const COMPASS_MAX_SHRINES = 2;

/** Horizontal bearing in degrees from (px, pz) to (tx, tz): 0 = north (-z), 90 = east (+x), 180 = south (+z), 270 = west (-x). */
export function bearingDeg(px: number, pz: number, tx: number, tz: number): number {
  const raw = ((Math.atan2(tx - px, -(tz - pz)) * 180) / Math.PI + 360) % 360;
  return raw >= 360 || raw === 0 ? 0 : raw;
}

function collectNearestPips(
  px: number,
  pz: number,
  kind: DirectionalPipKind,
  candidates: readonly { readonly x: number; readonly z: number }[],
  maxCount: number,
  maxDist: number,
): DirectionalCompassPip[] {
  const scored: { x: number; z: number; dist: number }[] = [];
  for (const c of candidates) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) continue;
    const dist = Math.hypot(c.x - px, c.z - pz);
    if (!Number.isFinite(dist) || dist < COMPASS_PIP_MIN_DIST || dist > maxDist) continue;
    scored.push({ x: c.x, z: c.z, dist });
  }
  scored.sort((a, b) => a.dist - b.dist);

  const kept: DirectionalCompassPip[] = [];
  for (const s of scored) {
    if (kept.length >= maxCount) break;
    let duplicate = false;
    for (const k of kept) {
      if (Math.hypot(s.x - k.x, s.z - k.z) < COMPASS_DEDUP_DIST) {
        duplicate = true;
        break;
      }
    }
    if (duplicate) continue;
    kept.push({
      kind,
      deg: bearingDeg(px, pz, s.x, s.z),
      dist: s.dist,
      x: s.x,
      z: s.z,
    });
  }
  return kept;
}

/** Build directional compass pips for active bosses, world events, nearest waystones, and shrines/landmarks. */
export function compassPipsModel(input: CompassPipsInput): DirectionalCompassPip[] {
  const { x: px, z: pz, dim, rpg } = input;
  if (!Number.isFinite(px) || !Number.isFinite(pz)) return [];

  const pips: DirectionalCompassPip[] = [];

  if (input.bossPos && (input.bossPos.dim ?? dim) === dim) {
    const bx = input.bossPos.x;
    const bz = input.bossPos.z;
    const dist = Math.hypot(bx - px, bz - pz);
    if (Number.isFinite(dist) && dist >= COMPASS_PIP_MIN_DIST) {
      pips.push({
        kind: 'boss',
        deg: bearingDeg(px, pz, bx, bz),
        dist,
        x: bx,
        z: bz,
      });
    }
  }

  if (input.worldEvent?.active && normalizeWorldEventId(input.worldEvent.eventId)) {
    let target: { x: number; z: number; dist: number } | null = null;
    if (input.worldEventPos && (input.worldEventPos.dim ?? dim) === dim) {
      const ex = input.worldEventPos.x;
      const ez = input.worldEventPos.z;
      const dist = Math.hypot(ex - px, ez - pz);
      if (Number.isFinite(dist) && dist >= COMPASS_PIP_MIN_DIST) {
        target = { x: ex, z: ez, dist };
      }
    }
    if (!target && dim === 0 && rpg?.town?.hub) {
      const hx = rpg.town.hub[0];
      const hz = rpg.town.hub[2];
      const dist = Math.hypot(hx - px, hz - pz);
      if (Number.isFinite(dist) && dist >= COMPASS_PIP_MIN_DIST) {
        target = { x: hx, z: hz, dist };
      }
    }
    if (!target && rpg?.landmarks?.length) {
      for (const l of rpg.landmarks) {
        if (l[1] !== dim) continue;
        const lx = l[2];
        const lz = l[3];
        const dist = Math.hypot(lx - px, lz - pz);
        if (!Number.isFinite(dist) || dist < COMPASS_PIP_MIN_DIST) continue;
        if (!target || dist < target.dist) target = { x: lx, z: lz, dist };
      }
    }
    if (target) {
      pips.push({
        kind: 'event',
        deg: bearingDeg(px, pz, target.x, target.z),
        dist: target.dist,
        x: target.x,
        z: target.z,
      });
    }
  }

  const waystoneCandidates: { x: number; z: number }[] = [];
  if (rpg?.pylons) {
    for (const p of rpg.pylons) {
      if (p[0] === dim) waystoneCandidates.push({ x: p[1], z: p[3] });
    }
  }
  if (dim === 0 && rpg?.town?.hub) {
    waystoneCandidates.push({ x: rpg.town.hub[0], z: rpg.town.hub[2] });
  }
  pips.push(
    ...collectNearestPips(px, pz, 'waystone', waystoneCandidates, COMPASS_MAX_WAYSTONES, COMPASS_POI_MAX_DIST),
  );

  const shrineCandidates: { x: number; z: number }[] = [];
  if (rpg?.landmarks) {
    for (const l of rpg.landmarks) {
      if (l[1] === dim) shrineCandidates.push({ x: l[2], z: l[3] });
    }
  }
  if (input.shrines) {
    for (const s of input.shrines) {
      if ((s.dim ?? dim) === dim) shrineCandidates.push({ x: s.x, z: s.z });
    }
  }
  pips.push(
    ...collectNearestPips(px, pz, 'shrine', shrineCandidates, COMPASS_MAX_SHRINES, COMPASS_POI_MAX_DIST),
  );

  return pips;
}

export interface HudModel {
  elderBar: ElderBar | null;
  /** The `elder.up` line under the compass when an older animal's bar first shows (8.8), else null. */
  elderUp: string | null;
  held: HeldStrip[];
  frames: StateRow[];
  /** Listen at the rock's marks at the edge of sight (`k3a`). */
  listen: EdgeMark[];
  /** Creatures under a Spotter's mark: their ids (`r6b`), drawn while in sight. */
  spots: number[];
  /** Where the player's open asks point in this realm (5.9): compass pips. */
  askPips: { x: number; z: number }[];
  /** Directional compass pips for active bosses, world events, nearest waystones, and shrines/landmarks. */
  compassPips: DirectionalCompassPip[];
  /** The growth of the one of the eight whose bar shows: up to four marks beside its name (11.2). */
  bossMarks: number;
  /** Active dynamic world event state (Blood-Eclipse Surge, Solar-Flare Tempest, Astral Convergence), or null. */
  worldEvent: WorldEventModel | null;
  /** Active non-clear biome weather state, or null. */
  weather: WeatherHudModel | null;
  /** Active combat parry / perfect-dodge / stagger-break / resonance-burst callout, or null. */
  combatCallout: CombatCalloutModel | null;
  /** Active Boss Slain or Crucible Trial Cleared victory summary card, or null. */
  victoryCard: VictoryCardModel | null;
  /** Active Pinned Craft Tracker state, or null. */
  pinnedCraft: PinnedCraftModel | null;
  /** Active combat flasks, timed buffs, and passive aura badge strip. */
  buffStrip: BuffStripModel;
  /** Active 4-pip Combat Readiness Strip (Parry, Flask, Mount, Echo). */
  combatReady: CombatReadyModel;
  /** Active tactical encounter HUD (boss phase/posture bar + world-event pill). */
  tactical: TacticalEncounterHudModel;
}
export type { BuffStripInput, BuffStripModel };
export interface HudInput { rpg: RpgMirror; buffs: ReadonlyMap<string, number>; elders: readonly MobView[]; x: number; z: number; now: number; listen: ListenView;
  /** The realm the player is in, and the creature key of the one of the eight whose bar shows, or null. */
  dim: number; boss: string | null;
  /** Active dynamic world event sky state, if any. */
  worldEvent?: WorldEventInput | null;
  /** Optional current world event wave index (1-based) for the tactical HUD pill. */
  worldEventWave?: number;
  /** Optional total world event wave count for the tactical HUD pill. */
  worldEventWaveTotal?: number;
  /** Optional active boss telemetry for the tactical boss phase/posture bar. */
  tacticalBoss?: TacticalEncounterHudInput['boss'];
  /** Active biome weather state, if any. */
  weather?: WeatherHudInput | null;
  /** Active combat callout state, if any. */
  combatCallout?: CombatCalloutInput | null;
  /** Active Boss Slain or Crucible Trial Cleared victory card state, if any. */
  victoryCard?: VictoryCardInput | null;
  /** Optional active boss position for directional compass pip. */
  bossPos?: { readonly x: number; readonly z: number; readonly dim?: number } | null;
  /** Optional active world event focus position for directional compass pip. */
  worldEventPos?: { readonly x: number; readonly z: number; readonly dim?: number } | null;
  /** Optional extra shrine/dungeon coordinates for directional compass pips. */
  shrines?: readonly { readonly x: number; readonly z: number; readonly dim?: number }[];
  /** Optional pinned recipe output key for the HUD craft tracker. */
  pinnedRecipeId?: string | null;
  /** Optional player inventory used to compute live pinned recipe ingredient counts. */
  inv?: Inventory | null;
  /** Optional precomputed pinned craft model override. */
  pinnedCraft?: PinnedCraftModel | null;
  /** Optional precomputed buff strip model override. */
  buffStrip?: BuffStripModel;
  /** Optional unique Boss Trophy count carried by the player for Sanctuary Aura badge. */
  trophyCount?: number;
  /** Optional wing equipped flag for mobility badge. */
  wingEquipped?: boolean;
  /** Optional active mount flag for mobility badge. */
  mountActive?: boolean;
  /** Optional equipped non-wing relic count for relic aura badge. */
  relicCount?: number;
  /** Optional active combat readiness inputs (parry, flask, mount, echo). */
  combatReady?: CombatReadyInput | null }
export function hudModel(i: HudInput): HudModel {
  const spots: number[] = [];
  for (const [id, until] of i.rpg.spots) if (until > i.now) spots.push(id);
  return { elderBar: elderBar(i.elders, i.x, i.z, i.now), elderUp: elderUp(i.elders, i.x, i.z, i.now), held: heldStrips(i.rpg, i.x, i.z), frames: statesModel({ buffs: i.buffs, rpg: i.rpg, now: i.now }).filter((f) => f.bad && f.icon), listen: listenMarks(i.listen), spots,
    askPips: askPips(i.rpg, i.dim),
    compassPips: compassPipsModel({ x: i.x, z: i.z, dim: i.dim, rpg: i.rpg, bossPos: i.bossPos, worldEvent: i.worldEvent, worldEventPos: i.worldEventPos, shrines: i.shrines }),
    bossMarks: Math.max(0, Math.min(4, bossMarks(i.rpg, i.boss))),
    worldEvent: worldEventModel(i.worldEvent),
    weather: weatherHudModel(i.weather),
    combatCallout: combatCalloutModel(i.combatCallout),
    victoryCard: victoryCardModel(i.victoryCard),
    pinnedCraft: i.pinnedCraft !== undefined ? i.pinnedCraft : pinnedCraftModel(i.inv, i.pinnedRecipeId),
    buffStrip: i.buffStrip ?? buffStripModel({ buffs: i.buffs, rpg: i.rpg, now: i.now, trophyCount: i.trophyCount, wingEquipped: i.wingEquipped, mountActive: i.mountActive, relicCount: i.relicCount }),
    combatReady: combatReadyModel(i.combatReady ? { ...i.combatReady, inv: i.combatReady.inv ?? i.inv } : { inv: i.inv }),
    tactical: tacticalEncounterHudModel({ boss: i.tacticalBoss ?? null, worldEvent: i.worldEvent ?? null, worldEventWave: i.worldEventWave, worldEventWaveTotal: i.worldEventWaveTotal }) };
}
