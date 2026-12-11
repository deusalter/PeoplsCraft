// Pure view-models and state store for Elemental Biome Wayshrine Blessings (4 shrines with live
// buff/flag timers and tracking focus) and Monumental Realm Portal Gateways (4 dimensional thresholds
// with unlock/attunement detection, recommended Gear Power, boss threats, and portal focus).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const WAYSHRINE_IDS = ['sunfire', 'tideglass', 'gale', 'starfall'] as const;
export type WayshrineId = (typeof WAYSHRINE_IDS)[number];

export const REALM_PORTAL_IDS = [
  'hollow_caldera',
  'skyrift_citadel',
  'crucible_trial',
  'nightlord_rift',
] as const;
export type RealmPortalId = (typeof REALM_PORTAL_IDS)[number];

export interface WayshrineEntryModel {
  readonly id: WayshrineId;
  readonly name: string;
  readonly boon: string;
  readonly bonus: string;
  readonly location: string;
  readonly defaultDurationSec: number;
  readonly remainingSec: number;
  readonly durationText: string;
  readonly active: boolean;
  readonly tracked: boolean;
  readonly statusLabel: string;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface ShrineBlessingsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly buffs?: ReadonlyMap<string, number> | Readonly<Record<string, number>> | null;
  readonly activeShrines?:
    | Readonly<Partial<Record<WayshrineId, number | boolean>>>
    | readonly string[]
    | null;
  readonly trackedShrineId?: WayshrineId | null;
  readonly onTrackShrine?: (id: WayshrineId) => void;
}

export interface ShrineBlessingsModel {
  readonly shrines: readonly WayshrineEntryModel[];
  readonly activeCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly trackedShrineId: WayshrineId | null;
  readonly onTrackShrine: (id: WayshrineId) => void;
}

export interface RealmPortalEntryModel {
  readonly id: RealmPortalId;
  readonly name: string;
  readonly destinationRealm: string;
  readonly dim: 0 | 1 | 2;
  readonly recommendedPower: number;
  readonly powerText: string;
  readonly bossThreat: string;
  readonly attuned: boolean;
  readonly focused: boolean;
  readonly statusLabel: string;
  readonly focusLabel: string;
  readonly accent: Colour;
}

export interface RealmPortalsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly attunedPortals?: readonly string[] | ReadonlySet<string> | null;
  readonly focusedPortalId?: RealmPortalId | null;
  readonly onFocusPortal?: (id: RealmPortalId) => void;
}

export interface RealmPortalsModel {
  readonly portals: readonly RealmPortalEntryModel[];
  readonly attunedCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly focusedPortalId: RealmPortalId | null;
  readonly onFocusPortal: (id: RealmPortalId) => void;
}

export interface ShrinePortalGuideStoreState {
  readonly trackedShrineId: WayshrineId | null;
  readonly focusedPortalId: RealmPortalId | null;
}

interface WayshrineSpec {
  readonly id: WayshrineId;
  readonly accent: Colour;
  readonly defaultDurationSec: number;
  readonly boonToken: string;
  readonly bonusToken: string;
  readonly locationToken: string;
}

interface RealmPortalSpec {
  readonly id: RealmPortalId;
  readonly accent: Colour;
  readonly recommendedPower: number;
  readonly dim: 0 | 1 | 2;
  readonly realmToken: string;
  readonly threatToken: string;
  readonly unlockFlags: readonly string[];
  readonly minDim?: number;
  readonly anyFlagPrefixes?: readonly string[];
}

const WAYSHRINE_SPECS: readonly WayshrineSpec[] = [
  {
    id: 'sunfire',
    accent: 'ember.dk',
    defaultDurationSec: 180,
    boonToken: 'solar_boon',
    bonusToken: 'ember_power',
    locationToken: 'ash_basin',
  },
  {
    id: 'tideglass',
    accent: 'cyan.dk',
    defaultDurationSec: 180,
    boonToken: 'tidal_boon',
    bonusToken: 'tide_ward',
    locationToken: 'glass_shoal',
  },
  {
    id: 'gale',
    accent: 'growth.dk',
    defaultDurationSec: 180,
    boonToken: 'gale_boon',
    bonusToken: 'wind_stride',
    locationToken: 'wind_ridge',
  },
  {
    id: 'starfall',
    accent: 'violet.dk',
    defaultDurationSec: 180,
    boonToken: 'astral_boon',
    bonusToken: 'star_focus',
    locationToken: 'star_crater',
  },
] as const;

const REALM_PORTAL_SPECS: readonly RealmPortalSpec[] = [
  {
    id: 'hollow_caldera',
    accent: 'ember.dk',
    recommendedPower: 180,
    dim: 1,
    realmToken: 'hollow_realm',
    threatToken: 'caldera_lord',
    minDim: 1,
    unlockFlags: ['dim:1', 'portal:hollow_caldera', 'gate:hollow', 'boss:2', 'boss:3', 'boss:4'],
  },
  {
    id: 'skyrift_citadel',
    accent: 'cyan.dk',
    recommendedPower: 380,
    dim: 2,
    realmToken: 'skyrift_islands',
    threatToken: 'citadel_warden',
    minDim: 2,
    unlockFlags: ['dim:2', 'portal:skyrift_citadel', 'gate:skyrift', 'boss:5', 'boss:6', 'boss:7'],
  },
  {
    id: 'crucible_trial',
    accent: 'violet.dk',
    recommendedPower: 520,
    dim: 0,
    realmToken: 'crucible_arena',
    threatToken: 'trial_gauntlet',
    unlockFlags: ['portal:crucible_trial', 'crucible:unlocked', 'boss:4', 'boss:8'],
    anyFlagPrefixes: ['trial_grade:'],
  },
  {
    id: 'nightlord_rift',
    accent: 'rose.dk',
    recommendedPower: 820,
    dim: 2,
    realmToken: 'void_rift',
    threatToken: 'nightlord',
    unlockFlags: [
      'portal:nightlord_rift',
      'domain:domain_void',
      'domain_boss:domain_void',
      'boss:8',
      'boss:void',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const GP_TAG = 'GP';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

/** Normalize canonical and alias elemental wayshrine IDs into a `WayshrineId` (or `null`). */
export function normalizeWayshrineId(raw: string | null | undefined): WayshrineId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'sunfire':
    case 'sunfire_wayshrine':
    case 'solar':
    case 'sun':
      return 'sunfire';
    case 'tideglass':
    case 'tideglass_wayshrine':
    case 'tidal':
    case 'tide':
      return 'tideglass';
    case 'gale':
    case 'gale_wayshrine':
    case 'tempest':
    case 'wind':
      return 'gale';
    case 'starfall':
    case 'starfall_wayshrine':
    case 'astral':
    case 'star':
      return 'starfall';
    default:
      return null;
  }
}

/** Normalize canonical and alias realm portal gateway IDs into a `RealmPortalId` (or `null`). */
export function normalizeRealmPortalId(raw: string | null | undefined): RealmPortalId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'hollow_caldera':
    case 'hollow':
    case 'hollow_gate':
    case 'caldera':
      return 'hollow_caldera';
    case 'skyrift_citadel':
    case 'skyrift':
    case 'islands':
    case 'citadel':
      return 'skyrift_citadel';
    case 'crucible_trial':
    case 'crucible':
    case 'trial':
    case 'arena':
      return 'crucible_trial';
    case 'nightlord_rift':
    case 'nightlord':
    case 'void':
    case 'void_rift':
    case 'shattered_night':
      return 'nightlord_rift';
    default:
      return null;
  }
}

/** Format a remaining wayshrine duration in seconds as `M:SS` (e.g., `135 -> "2:15"`, `45 -> "0:45"`, `0 -> ""`). */
export function formatShrineDuration(sec: number): string {
  if (!Number.isFinite(sec)) return '';
  const safe = Math.max(0, Math.floor(sec));
  if (safe <= 0) return '';
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function clampPositiveSec(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.max(1, Math.floor(val));
}

function resolveWayshrineBuffKey(rawKey: string): WayshrineId | null {
  const trimmed = rawKey.trim().toLowerCase();
  if (!trimmed) return null;
  const direct = normalizeWayshrineId(trimmed);
  if (direct) return direct;
  if (trimmed.startsWith('shrine_')) {
    return normalizeWayshrineId(trimmed.slice(7));
  }
  if (trimmed.startsWith('wayshrine_')) {
    return normalizeWayshrineId(trimmed.slice(10));
  }
  if (trimmed.endsWith('_boon')) {
    return normalizeWayshrineId(trimmed.slice(0, -5));
  }
  if (trimmed.endsWith('_blessing')) {
    return normalizeWayshrineId(trimmed.slice(0, -9));
  }
  return null;
}

function collectBuffTimers(
  buffs: ReadonlyMap<string, number> | Readonly<Record<string, number>> | null | undefined,
): ReadonlyMap<WayshrineId, number> {
  const timers = new Map<WayshrineId, number>();
  if (!buffs) return timers;

  const entries: Iterable<[string, number]> =
    buffs instanceof Map ? buffs.entries() : Object.entries(buffs);

  for (const [key, rawSec] of entries) {
    if (typeof rawSec !== 'number') continue;
    const id = resolveWayshrineBuffKey(key);
    if (!id) continue;
    const sec = clampPositiveSec(rawSec);
    if (sec <= 0) continue;
    const prev = timers.get(id) ?? 0;
    if (sec > prev) timers.set(id, sec);
  }
  return timers;
}

function collectFlagShrines(flags: ReadonlySet<string>): ReadonlySet<WayshrineId> {
  const active = new Set<WayshrineId>();
  for (const f of flags) {
    let rawId: string | null = null;
    if (f.startsWith('wayshrine:')) rawId = f.slice(10);
    else if (f.startsWith('shrine:')) rawId = f.slice(7);
    else if (f.startsWith('boon:')) rawId = f.slice(5);
    if (!rawId) continue;
    const id = normalizeWayshrineId(rawId);
    if (id) active.add(id);
  }
  return active;
}

function resolveOverrideShrineState(
  spec: WayshrineSpec,
  activeShrines: ShrineBlessingsInput['activeShrines'],
): { readonly active: boolean; readonly remainingSec: number } | null {
  if (!activeShrines) return null;

  if (Array.isArray(activeShrines)) {
    for (const raw of activeShrines) {
      if (normalizeWayshrineId(raw) === spec.id) {
        return { active: true, remainingSec: spec.defaultDurationSec };
      }
    }
    return null;
  }

  const record = activeShrines as Readonly<Record<string, number | boolean | undefined>>;
  let matched = false;
  let value: number | boolean | undefined;

  if (Object.prototype.hasOwnProperty.call(record, spec.id) && record[spec.id] !== undefined) {
    matched = true;
    value = record[spec.id];
  } else {
    for (const [k, v] of Object.entries(record)) {
      if (v === undefined) continue;
      if (normalizeWayshrineId(k) === spec.id) {
        matched = true;
        value = v;
        break;
      }
    }
  }

  if (!matched) return null;
  if (typeof value === 'boolean') {
    return value
      ? { active: true, remainingSec: spec.defaultDurationSec }
      : { active: false, remainingSec: 0 };
  }
  if (typeof value === 'number') {
    const sec = clampPositiveSec(value);
    return sec > 0 ? { active: true, remainingSec: sec } : { active: false, remainingSec: 0 };
  }
  return null;
}

function resolveShrineState(
  spec: WayshrineSpec,
  activeShrines: ShrineBlessingsInput['activeShrines'],
  buffTimers: ReadonlyMap<WayshrineId, number>,
  flagShrines: ReadonlySet<WayshrineId>,
): { readonly active: boolean; readonly remainingSec: number } {
  const override = resolveOverrideShrineState(spec, activeShrines);
  if (override !== null) return override;

  const buffSec = buffTimers.get(spec.id) ?? 0;
  if (buffSec > 0) return { active: true, remainingSec: buffSec };

  if (flagShrines.has(spec.id)) return { active: true, remainingSec: 0 };

  return { active: false, remainingSec: 0 };
}

function collectAttunedPortals(
  rawPortals: RealmPortalsInput['attunedPortals'],
  flags: ReadonlySet<string>,
): ReadonlySet<RealmPortalId> {
  const explicit = new Set<RealmPortalId>();
  if (rawPortals) {
    for (const raw of rawPortals) {
      const id = normalizeRealmPortalId(raw);
      if (id) explicit.add(id);
    }
  }
  for (const f of flags) {
    if (f.startsWith('portal:')) {
      const id = normalizeRealmPortalId(f.slice(7));
      if (id) explicit.add(id);
    }
  }
  return explicit;
}

function isPortalAttuned(
  spec: RealmPortalSpec,
  currentDim: number,
  flags: ReadonlySet<string>,
  explicitPortals: ReadonlySet<RealmPortalId>,
): boolean {
  if (explicitPortals.has(spec.id)) return true;
  if (spec.minDim !== undefined && currentDim >= spec.minDim) return true;
  for (const f of spec.unlockFlags) {
    if (flags.has(f)) return true;
  }
  if (spec.anyFlagPrefixes && flags.size > 0) {
    for (const f of flags) {
      for (const prefix of spec.anyFlagPrefixes) {
        if (f.startsWith(prefix)) return true;
      }
    }
  }
  return false;
}

// ---- Pure Module Store ----

let storeTrackedShrineId: WayshrineId | null = null;
let storeFocusedPortalId: RealmPortalId | null = null;
let shrinePortalGuideRev = 0;

/** Snapshot of the current module-level Wayshrine & Realm Portal Guide store state. */
export function getShrinePortalGuideState(): ShrinePortalGuideStoreState {
  return {
    trackedShrineId: storeTrackedShrineId,
    focusedPortalId: storeFocusedPortalId,
  };
}

/** Track a wayshrine (`sunfire`..`starfall`) in the module store (or pass `null` to clear tracking). */
export function trackWayshrine(id: WayshrineId | null): void {
  if (id === null) {
    if (storeTrackedShrineId === null) return;
    storeTrackedShrineId = null;
    shrinePortalGuideRev++;
    return;
  }
  const normalized = normalizeWayshrineId(id);
  if (!normalized || storeTrackedShrineId === normalized) return;
  storeTrackedShrineId = normalized;
  shrinePortalGuideRev++;
}

/** Focus a realm portal gateway in the module store (or pass `null` to clear focus). */
export function focusRealmPortal(id: RealmPortalId | null): void {
  if (id === null) {
    if (storeFocusedPortalId === null) return;
    storeFocusedPortalId = null;
    shrinePortalGuideRev++;
    return;
  }
  const normalized = normalizeRealmPortalId(id);
  if (!normalized || storeFocusedPortalId === normalized) return;
  storeFocusedPortalId = normalized;
  shrinePortalGuideRev++;
}

/** Reset the Wayshrine & Realm Portal Guide module store back to defaults. */
export function resetShrinePortalGuideState(): void {
  const changed = storeTrackedShrineId !== null || storeFocusedPortalId !== null;
  storeTrackedShrineId = null;
  storeFocusedPortalId = null;
  if (changed) shrinePortalGuideRev++;
}

/** Monotonic revision counter bumped whenever tracked wayshrine or focused portal state changes. */
export function getShrinePortalGuideRev(): number {
  return shrinePortalGuideRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-wayshrine Elemental Blessings view-model. */
export function shrineBlessingsModel(input: ShrineBlessingsInput = {}): ShrineBlessingsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const buffTimers = collectBuffTimers(input.buffs);
  const flagShrines = collectFlagShrines(flags);

  const trackedShrineId: WayshrineId | null =
    input.trackedShrineId !== undefined
      ? normalizeWayshrineId(input.trackedShrineId)
      : storeTrackedShrineId;

  const activeWord = textOr('ui.books:sh_active', capWord('active'));
  const dormantWord = textOr('ui.books:sh_dormant', capWord('dormant'));
  const trackWord = textOr('ui.books:sh_track', capWord('track'));
  const trackedWord = textOr('ui.books:sh_tracked', capWord('tracked'));

  let activeCount = 0;
  const shrines: readonly WayshrineEntryModel[] = WAYSHRINE_SPECS.map((spec) => {
    const { active, remainingSec } = resolveShrineState(
      spec,
      input.activeShrines,
      buffTimers,
      flagShrines,
    );
    if (active) activeCount++;

    const durationText = formatShrineDuration(remainingSec);
    const statusLabel = active
      ? durationText
        ? `${activeWord} ${durationText}`
        : activeWord
      : dormantWord;
    const tracked = spec.id === trackedShrineId;

    return {
      id: spec.id,
      name: textOr('ui.books:sh_n.' + spec.id, titleWords(spec.id)),
      boon: textOr('ui.books:sh_b.' + spec.id, titleWords(spec.boonToken)),
      bonus: textOr('ui.books:sh_e.' + spec.id, titleWords(spec.bonusToken)),
      location: textOr('ui.books:sh_l.' + spec.id, titleWords(spec.locationToken)),
      defaultDurationSec: spec.defaultDurationSec,
      remainingSec,
      durationText,
      active,
      tracked,
      statusLabel,
      trackLabel: tracked ? trackedWord : trackWord,
      accent: spec.accent,
    };
  });

  const totalCount = WAYSHRINE_SPECS.length;
  const tallyText = textOr('ui.books:sh_active_tally', `${activeCount}/${totalCount}`, {
    n: activeCount,
  });

  const onTrackShrine =
    input.onTrackShrine ??
    ((id: WayshrineId) => {
      trackWayshrine(id);
    });

  return {
    shrines,
    activeCount,
    totalCount,
    tallyText,
    trackedShrineId,
    onTrackShrine,
  };
}

/** Build the pure 4-gateway Realm Portals view-model. */
export function realmPortalsModel(input: RealmPortalsInput = {}): RealmPortalsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const currentDim =
    typeof input.dim === 'number' && Number.isFinite(input.dim) ? input.dim : 0;
  const explicitPortals = collectAttunedPortals(input.attunedPortals, flags);

  const focusedPortalId: RealmPortalId | null =
    input.focusedPortalId !== undefined
      ? normalizeRealmPortalId(input.focusedPortalId)
      : storeFocusedPortalId;

  const attunedWord = textOr('ui.books:sh_attuned', capWord('attuned'));
  const lockedWord = textOr('ui.books:sh_locked', capWord('locked'));
  const focusWord = textOr('ui.books:sh_focus', capWord('focus'));
  const focusedWord = textOr('ui.books:sh_focused', capWord('focused'));

  let attunedCount = 0;
  const portals: readonly RealmPortalEntryModel[] = REALM_PORTAL_SPECS.map((spec) => {
    const attuned = isPortalAttuned(spec, currentDim, flags, explicitPortals);
    if (attuned) attunedCount++;
    const focused = spec.id === focusedPortalId;

    return {
      id: spec.id,
      name: textOr('ui.books:sh_p_n.' + spec.id, titleWords(spec.id)),
      destinationRealm: textOr('ui.books:sh_p_r.' + spec.id, titleWords(spec.realmToken)),
      dim: spec.dim,
      recommendedPower: spec.recommendedPower,
      powerText: textOr('ui.books:sh_gp', `${GP_TAG} ${spec.recommendedPower}`, {
        n: spec.recommendedPower,
      }),
      bossThreat: textOr('ui.books:sh_p_t.' + spec.id, titleWords(spec.threatToken)),
      attuned,
      focused,
      statusLabel: attuned ? attunedWord : lockedWord,
      focusLabel: focused ? focusedWord : focusWord,
      accent: spec.accent,
    };
  });

  const totalCount = REALM_PORTAL_SPECS.length;
  const tallyText = textOr('ui.books:sh_portal_tally', `${attunedCount}/${totalCount}`, {
    n: attunedCount,
  });

  const onFocusPortal =
    input.onFocusPortal ??
    ((id: RealmPortalId) => {
      focusRealmPortal(id);
    });

  return {
    portals,
    attunedCount,
    totalCount,
    tallyText,
    focusedPortalId,
    onFocusPortal,
  };
}
