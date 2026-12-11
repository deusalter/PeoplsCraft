// What the HUD draws of step 5 (docs/rpg/DESIGN.md 2.11, 8.9, 11.9, 1.6): every field declared here, each filled by
// one call into the owning part's model.
import type { RpgMirror } from '../../client/rpg';
import { type EdgeMark, type ListenView, listenMarks } from '../../client/skillsight';
import { hasText, tx } from '../../core/text';
import { type WeatherKind, isWeatherKind } from '../../data/weather';
import { type WorldEventId, isWorldEventId, worldEventOf } from '../../data/worldEvents';
import type { MobView } from '../../render/mobView';
import { type ElderBar, elderBar, elderUp } from './elders';
import { type StateRow, statesModel } from './states';
import { askPips } from './asks';
import { type HeldStrip, bossMarks, heldStrips } from './stones';
import { type VictoryCardInput, type VictoryCardModel, victoryCardModel } from './victoryCard';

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
  if (!ev?.active || !isWorldEventId(ev.eventId)) return null;
  const def = worldEventOf(ev.eventId);
  if (!def) return null;
  const progress = Math.max(0, Math.min(1, ev.progress));
  const remainingSec = Math.max(0, Math.ceil((1 - progress) * def.durationSec));
  const tagKey = 'ui.core:wev.tag.' + ev.eventId;
  const tag = hasText(tagKey) ? tx(tagKey) : '';
  return { id: ev.eventId, progress, remainingSec, tag };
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
}
export interface HudInput { rpg: RpgMirror; buffs: ReadonlyMap<string, number>; elders: readonly MobView[]; x: number; z: number; now: number; listen: ListenView;
  /** The realm the player is in, and the creature key of the one of the eight whose bar shows, or null. */
  dim: number; boss: string | null;
  /** Active dynamic world event sky state, if any. */
  worldEvent?: WorldEventInput | null;
  /** Active biome weather state, if any. */
  weather?: WeatherHudInput | null;
  /** Active combat callout state, if any. */
  combatCallout?: CombatCalloutInput | null;
  /** Active Boss Slain or Crucible Trial Cleared victory card state, if any. */
  victoryCard?: VictoryCardInput | null }
export function hudModel(i: HudInput): HudModel {
  const spots: number[] = [];
  for (const [id, until] of i.rpg.spots) if (until > i.now) spots.push(id);
  return { elderBar: elderBar(i.elders, i.x, i.z, i.now), elderUp: elderUp(i.elders, i.x, i.z, i.now), held: heldStrips(i.rpg, i.x, i.z), frames: statesModel({ buffs: i.buffs, rpg: i.rpg, now: i.now }).filter((f) => f.bad && f.icon), listen: listenMarks(i.listen), spots,
    askPips: askPips(i.rpg, i.dim), bossMarks: Math.max(0, Math.min(4, bossMarks(i.rpg, i.boss))),
    worldEvent: worldEventModel(i.worldEvent),
    weather: weatherHudModel(i.weather),
    combatCallout: combatCalloutModel(i.combatCallout),
    victoryCard: victoryCardModel(i.victoryCard) };
}
