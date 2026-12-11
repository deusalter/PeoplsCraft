// Pure view-models and studio state store for the Sanctuary Jukebox (22-track OST catalogue
// across Sanctuary, Wilds, Trials, and Domains) and Photo Mode (4 atmospheric presets, 4 FOV
// stops, Clean Frame, Free Orbit, and Pause Frame toggles).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { OST_TRACKS, type OstTrackId } from '../../audio/ostData';
import { type Slots, hasText, tx } from '../../core/text';
import {
  BOSS_TROPHY_BY_MOB,
  STORY_BOSS_TROPHIES,
  resolveBossTrophy,
} from '../../data/trophies';
import type { Colour } from '../kit/palette';
import { isTrophyUnlocked } from './trophyHall';

export type JukeboxRealm = 'sanctuary' | 'wilds' | 'trials' | 'domains';

export const JUKEBOX_REALMS: readonly JukeboxRealm[] = [
  'sanctuary',
  'wilds',
  'trials',
  'domains',
] as const;

export type JukeboxPlaybackMode = 'auto' | 'pinned' | 'muted';

export type JukeboxTrackId = OstTrackId | 'sky_citadel' | 'crucible_trial';

export const JUKEBOX_TRACK_IDS: readonly JukeboxTrackId[] = [
  // sanctuary (3)
  'overworld',
  'biome_sky',
  'sky_citadel',
  // wilds (3)
  'hollow',
  'biome_hollows',
  'islands',
  // trials (6)
  'crucible_trial',
  'boss_generic',
  'boss_harrier',
  'boss_seraph',
  'boss_abyssal',
  'boss_arbiter',
  // domains (10)
  'boss_moonsword_p1',
  'boss_moonsword_p2',
  'boss_tempest_p1',
  'boss_tempest_p2',
  'boss_solar_p1',
  'boss_solar_p2',
  'boss_frost_p1',
  'boss_frost_p2',
  'boss_void_p1',
  'boss_void_p2',
] as const;

export interface JukeboxTrackModel {
  readonly id: JukeboxTrackId;
  readonly realm: JukeboxRealm;
  readonly title: string;
  readonly bpm: number;
  readonly scale: string;
  readonly energy: number;
  readonly unlocked: boolean;
  readonly playing: boolean;
  readonly pinned: boolean;
}

export interface JukeboxCounts {
  readonly sanctuary: number;
  readonly wilds: number;
  readonly trials: number;
  readonly domains: number;
  readonly unlocked: number;
  readonly total: number;
}

export interface JukeboxInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly activeRealm?: JukeboxRealm;
  readonly activeTrackId?: string | null;
  readonly pinnedTrackId?: string | null;
  readonly playbackMode?: JukeboxPlaybackMode;
  readonly onSelectTrack?: (id: JukeboxTrackId) => void;
  readonly onToggleAutoMood?: () => void;
}

export interface JukeboxModel {
  readonly activeRealm: JukeboxRealm;
  readonly playbackMode: JukeboxPlaybackMode;
  readonly activeTrackId: JukeboxTrackId | null;
  readonly pinnedTrackId: JukeboxTrackId | null;
  readonly all: readonly JukeboxTrackModel[];
  readonly tracks: readonly JukeboxTrackModel[];
  readonly counts: JukeboxCounts;
  readonly onSelectTrack: (id: JukeboxTrackId) => void;
  readonly onToggleAutoMood: () => void;
}

export type PhotoPresetId = 'dawn_crest' | 'solar_noon' | 'twilight_rift' | 'aurora_night';

export const PHOTO_PRESET_IDS: readonly PhotoPresetId[] = [
  'dawn_crest',
  'solar_noon',
  'twilight_rift',
  'aurora_night',
] as const;

export type PhotoFov = 50 | 62 | 75 | 85;

export const PHOTO_FOV_OPTIONS: readonly PhotoFov[] = [50, 62, 75, 85] as const;

export interface PhotoPresetModel {
  readonly id: PhotoPresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly clockFrac: number;
  readonly accent: Colour;
  readonly active: boolean;
}

export interface PhotoModeInput {
  readonly preset?: PhotoPresetId;
  readonly fov?: PhotoFov;
  readonly cleanFrame?: boolean;
  readonly freeOrbit?: boolean;
  readonly pausedFrame?: boolean;
}

export interface PhotoModeModel {
  readonly preset: PhotoPresetId;
  readonly presets: readonly PhotoPresetModel[];
  readonly fov: PhotoFov;
  readonly fovOptions: readonly PhotoFov[];
  readonly fovLabel: string;
  readonly cleanFrame: boolean;
  readonly hudLabel: string;
  readonly freeOrbit: boolean;
  readonly pausedFrame: boolean;
}

export interface JukeboxState {
  readonly playbackMode: JukeboxPlaybackMode;
  readonly pinnedTrackId: JukeboxTrackId | null;
}

export interface PhotoModeState {
  readonly preset: PhotoPresetId;
  readonly fov: PhotoFov;
  readonly cleanFrame: boolean;
  readonly freeOrbit: boolean;
  readonly pausedFrame: boolean;
}

interface JukeboxTrackSpec {
  readonly id: JukeboxTrackId;
  readonly realm: JukeboxRealm;
  readonly bpm: number;
  readonly energy: number;
  readonly scaleParts: readonly string[];
}

interface PhotoPresetSpec {
  readonly id: PhotoPresetId;
  readonly shortToken: string;
  readonly clockFrac: number;
  readonly accent: Colour;
}

const TRACK_SPECS: readonly JukeboxTrackSpec[] = [
  // sanctuary (3)
  {
    id: 'overworld',
    realm: 'sanctuary',
    bpm: 104,
    energy: 0.36,
    scaleParts: ['d', 'dorian', '/', 'mixolydian'],
  },
  {
    id: 'biome_sky',
    realm: 'sanctuary',
    bpm: 108,
    energy: 0.40,
    scaleParts: ['a', 'lydian'],
  },
  {
    id: 'sky_citadel',
    realm: 'sanctuary',
    bpm: 116,
    energy: 0.48,
    scaleParts: ['f', 'lydian'],
  },
  // wilds (3)
  {
    id: 'hollow',
    realm: 'wilds',
    bpm: 88,
    energy: 0.28,
    scaleParts: ['e', 'phrygian'],
  },
  {
    id: 'biome_hollows',
    realm: 'wilds',
    bpm: 92,
    energy: 0.30,
    scaleParts: ['d', 'dorian', '/', 'phrygian'],
  },
  {
    id: 'islands',
    realm: 'wilds',
    bpm: 112,
    energy: 0.44,
    scaleParts: ['g', 'lydian'],
  },
  // trials (6)
  {
    id: 'crucible_trial',
    realm: 'trials',
    bpm: 152,
    energy: 0.84,
    scaleParts: ['a', 'harmonic', 'minor'],
  },
  {
    id: 'boss_generic',
    realm: 'trials',
    bpm: 152,
    energy: 0.78,
    scaleParts: ['d', 'harmonic', 'minor'],
  },
  {
    id: 'boss_harrier',
    realm: 'trials',
    bpm: 168,
    energy: 0.90,
    scaleParts: ['e', 'phrygian', 'dominant'],
  },
  {
    id: 'boss_seraph',
    realm: 'trials',
    bpm: 150,
    energy: 0.88,
    scaleParts: ['d', 'modal', 'mixture'],
  },
  {
    id: 'boss_abyssal',
    realm: 'trials',
    bpm: 164,
    energy: 0.92,
    scaleParts: ['b', 'harmonic', 'minor'],
  },
  {
    id: 'boss_arbiter',
    realm: 'trials',
    bpm: 174,
    energy: 1.00,
    scaleParts: ['c', 'harmonic', 'minor'],
  },
  // domains (10)
  {
    id: 'boss_moonsword_p1',
    realm: 'domains',
    bpm: 154,
    energy: 0.72,
    scaleParts: ['e', 'harmonic', 'minor'],
  },
  {
    id: 'boss_moonsword_p2',
    realm: 'domains',
    bpm: 168,
    energy: 0.97,
    scaleParts: ['g', 'harmonic', 'minor'],
  },
  {
    id: 'boss_tempest_p1',
    realm: 'domains',
    bpm: 162,
    energy: 0.80,
    scaleParts: ['f#', 'minor'],
  },
  {
    id: 'boss_tempest_p2',
    realm: 'domains',
    bpm: 176,
    energy: 0.98,
    scaleParts: ['a', 'harmonic', 'minor'],
  },
  {
    id: 'boss_solar_p1',
    realm: 'domains',
    bpm: 136,
    energy: 0.82,
    scaleParts: ['c', 'phrygian', 'dominant'],
  },
  {
    id: 'boss_solar_p2',
    realm: 'domains',
    bpm: 160,
    energy: 1.00,
    scaleParts: ['d', 'phrygian', 'dominant'],
  },
  {
    id: 'boss_frost_p1',
    realm: 'domains',
    bpm: 144,
    energy: 0.78,
    scaleParts: ['f#', 'harmonic', 'minor'],
  },
  {
    id: 'boss_frost_p2',
    realm: 'domains',
    bpm: 166,
    energy: 0.98,
    scaleParts: ['g#', 'harmonic', 'minor'],
  },
  {
    id: 'boss_void_p1',
    realm: 'domains',
    bpm: 156,
    energy: 0.84,
    scaleParts: ['c#', 'harmonic', 'minor'],
  },
  {
    id: 'boss_void_p2',
    realm: 'domains',
    bpm: 172,
    energy: 0.99,
    scaleParts: ['e', 'harmonic', 'minor'],
  },
] as const;

const PHOTO_PRESET_SPECS: readonly PhotoPresetSpec[] = [
  { id: 'dawn_crest', shortToken: 'dawn', clockFrac: 0.24, accent: 'ember.lt' },
  { id: 'solar_noon', shortToken: 'noon', clockFrac: 0.50, accent: 'ember.hi' },
  { id: 'twilight_rift', shortToken: 'dusk', clockFrac: 0.76, accent: 'violet.lt' },
  { id: 'aurora_night', shortToken: 'night', clockFrac: 0.94, accent: 'cyan.lt' },
] as const;

const PLAYBACK_MODES: readonly JukeboxPlaybackMode[] = ['auto', 'pinned', 'muted'] as const;
const TRACK_ID_SET: ReadonlySet<string> = new Set<string>(JUKEBOX_TRACK_IDS);
const EMPTY_FLAGS: ReadonlySet<string> = new Set<string>();

const DEFAULT_PHOTO_PRESET: PhotoPresetId = 'dawn_crest';
const DEFAULT_PHOTO_FOV: PhotoFov = 62;

// ---- Pure Studio State Store ----

let studioPlaybackMode: JukeboxPlaybackMode = 'auto';
let studioPinnedTrackId: JukeboxTrackId | null = null;
let studioPhotoPreset: PhotoPresetId = DEFAULT_PHOTO_PRESET;
let studioPhotoFov: PhotoFov = DEFAULT_PHOTO_FOV;
let studioPhotoCleanFrame = false;
let studioPhotoFreeOrbit = false;
let studioPhotoPausedFrame = false;
let studioRev = 0;

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function formatScale(parts: readonly string[]): string {
  return parts.map((p) => (p === '/' ? '/' : capWord(p))).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function isPlaybackMode(val: unknown): val is JukeboxPlaybackMode {
  return val === 'auto' || val === 'pinned' || val === 'muted';
}

function isBossDefeated(mobKey: string, flags: ReadonlySet<string>): boolean {
  if (flags.has('boss:' + mobKey)) return true;
  const def = BOSS_TROPHY_BY_MOB.get(mobKey) ?? resolveBossTrophy(mobKey);
  return def ? isTrophyUnlocked(def, flags) : false;
}

function isDomainBossUnlocked(
  mobKey: string,
  flags: ReadonlySet<string>,
  aliases: readonly string[] = [],
): boolean {
  if (isBossDefeated(mobKey, flags) || flags.has('seen:' + mobKey)) return true;
  for (const alias of aliases) {
    if (flags.has('boss:' + alias) || flags.has('seen:' + alias)) return true;
  }
  return false;
}

function isTrackUnlocked(
  id: JukeboxTrackId,
  flags: ReadonlySet<string>,
  dim: number,
): boolean {
  if (id === 'overworld') return true;
  if (flags.has('ost:all') || flags.has('ost:' + id)) return true;

  switch (id) {
    case 'hollow':
    case 'biome_hollows':
      return (
        dim === 1 ||
        flags.has('dim:1') ||
        flags.has('hollow_entered') ||
        isBossDefeated('b_sporemother', flags)
      );

    case 'islands':
    case 'biome_sky':
    case 'sky_citadel':
      return (
        dim === 2 ||
        flags.has('dim:2') ||
        flags.has('islands_entered') ||
        isBossDefeated('b_luminarch', flags)
      );

    case 'crucible_trial':
      return (
        flags.has('trial:meadow') ||
        flags.has('seen:crucible') ||
        flags.has('cleared:tr_meadow') ||
        flags.has('trial:hollow') ||
        flags.has('trial:rift') ||
        flags.has('trial:mythic') ||
        flags.has('trial:bossrush')
      );

    case 'boss_generic':
      return STORY_BOSS_TROPHIES.some(
        (def) => isTrophyUnlocked(def, flags) || flags.has('boss:' + def.mobKey),
      );

    case 'boss_harrier':
      return flags.has('turning') || isBossDefeated('b_regent', flags);

    case 'boss_seraph':
      return flags.has('turning') || isBossDefeated('b_luminarch', flags);

    case 'boss_abyssal':
      return (
        flags.has('turning') ||
        isBossDefeated('b_hart', flags) ||
        isBossDefeated('b_sovereign', flags)
      );

    case 'boss_arbiter':
      return flags.has('turning') || isBossDefeated('b_sovereign', flags);

    case 'boss_moonsword_p1':
    case 'boss_moonsword_p2':
      return isDomainBossUnlocked('b_eclipse', flags, ['b_moonsword']);

    case 'boss_tempest_p1':
    case 'boss_tempest_p2':
      return isDomainBossUnlocked('b_tempest', flags);

    case 'boss_solar_p1':
    case 'boss_solar_p2':
      return isDomainBossUnlocked('b_ignis', flags, ['b_solar']);

    case 'boss_frost_p1':
    case 'boss_frost_p2':
      return isDomainBossUnlocked('b_glacies', flags, ['b_frost']);

    case 'boss_void_p1':
    case 'boss_void_p2':
      return (
        flags.has('ost:kala_nasa') ||
        isDomainBossUnlocked('b_void', flags, ['b_void_sovereign', 'void_sovereign'])
      );
  }
}

/** Normalize canonical and alias track IDs (e.g., `kala_nasa` -> `boss_void_p2`) into a valid `JukeboxTrackId` or `null`. */
export function normalizeJukeboxTrackId(raw: string | null | undefined): JukeboxTrackId | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed === 'kala_nasa' || trimmed === 'kala_nasa_p2') return 'boss_void_p2';
  if (trimmed === 'kala_nasa_p1') return 'boss_void_p1';
  return TRACK_ID_SET.has(trimmed) ? (trimmed as JukeboxTrackId) : null;
}

/** Snapshot of the current Jukebox studio store state. */
export function getJukeboxState(): JukeboxState {
  return {
    playbackMode: studioPlaybackMode,
    pinnedTrackId: studioPinnedTrackId,
  };
}

/** Pin a track (entering `pinned` mode) or pass `null` to clear the pin and return to `auto` if pinned. */
export function setJukeboxPinnedTrack(id: JukeboxTrackId | null): void {
  const nextId = normalizeJukeboxTrackId(id);
  if (nextId !== null) {
    if (studioPinnedTrackId === nextId && studioPlaybackMode === 'pinned') return;
    studioPinnedTrackId = nextId;
    studioPlaybackMode = 'pinned';
    studioRev++;
    return;
  }
  const nextMode: JukeboxPlaybackMode =
    studioPlaybackMode === 'pinned' ? 'auto' : studioPlaybackMode;
  if (studioPinnedTrackId === null && studioPlaybackMode === nextMode) return;
  studioPinnedTrackId = null;
  studioPlaybackMode = nextMode;
  studioRev++;
}

/** Toggle between `auto` realm mood and `pinned` playback (restoring/selecting a pinned track when leaving `auto`). */
export function toggleJukeboxAutoMood(): JukeboxPlaybackMode {
  if (studioPlaybackMode === 'auto') {
    studioPlaybackMode = 'pinned';
    if (studioPinnedTrackId === null) studioPinnedTrackId = 'overworld';
  } else {
    studioPlaybackMode = 'auto';
  }
  studioRev++;
  return studioPlaybackMode;
}

/** Set the Jukebox playback mode directly (`auto`, `pinned`, or `muted`). */
export function setJukeboxPlaybackMode(mode: JukeboxPlaybackMode): void {
  if (!isPlaybackMode(mode) || studioPlaybackMode === mode) return;
  studioPlaybackMode = mode;
  studioRev++;
}

/** Cycle Jukebox playback mode through `auto` -> `pinned` -> `muted` -> `auto`. */
export function cycleJukeboxPlaybackMode(): JukeboxPlaybackMode {
  const idx = PLAYBACK_MODES.indexOf(studioPlaybackMode);
  const next = PLAYBACK_MODES[(idx + 1) % PLAYBACK_MODES.length];
  setJukeboxPlaybackMode(next);
  return studioPlaybackMode;
}

/** Snapshot of the current Photo Mode studio store state. */
export function getPhotoModeState(): PhotoModeState {
  return {
    preset: studioPhotoPreset,
    fov: studioPhotoFov,
    cleanFrame: studioPhotoCleanFrame,
    freeOrbit: studioPhotoFreeOrbit,
    pausedFrame: studioPhotoPausedFrame,
  };
}

/** Set the active Photo Mode lighting preset. */
export function setPhotoPreset(p: PhotoPresetId): void {
  if (!PHOTO_PRESET_IDS.includes(p) || studioPhotoPreset === p) return;
  studioPhotoPreset = p;
  studioRev++;
}

/** Set the active Photo Mode camera FOV stop. */
export function setPhotoFov(f: PhotoFov): void {
  if (!PHOTO_FOV_OPTIONS.includes(f) || studioPhotoFov === f) return;
  studioPhotoFov = f;
  studioRev++;
}

/** Toggle Clean Frame (HUD hidden) in Photo Mode. */
export function togglePhotoCleanFrame(): boolean {
  studioPhotoCleanFrame = !studioPhotoCleanFrame;
  studioRev++;
  return studioPhotoCleanFrame;
}

/** Toggle Free Orbit camera in Photo Mode. */
export function togglePhotoFreeOrbit(): boolean {
  studioPhotoFreeOrbit = !studioPhotoFreeOrbit;
  studioRev++;
  return studioPhotoFreeOrbit;
}

/** Toggle Pause Frame in Photo Mode. */
export function togglePhotoPausedFrame(): boolean {
  studioPhotoPausedFrame = !studioPhotoPausedFrame;
  studioRev++;
  return studioPhotoPausedFrame;
}

/** Reset both Jukebox and Photo Mode studio state to defaults. */
export function resetStudioState(): void {
  const changed =
    studioPlaybackMode !== 'auto' ||
    studioPinnedTrackId !== null ||
    studioPhotoPreset !== DEFAULT_PHOTO_PRESET ||
    studioPhotoFov !== DEFAULT_PHOTO_FOV ||
    studioPhotoCleanFrame !== false ||
    studioPhotoFreeOrbit !== false ||
    studioPhotoPausedFrame !== false;
  studioPlaybackMode = 'auto';
  studioPinnedTrackId = null;
  studioPhotoPreset = DEFAULT_PHOTO_PRESET;
  studioPhotoFov = DEFAULT_PHOTO_FOV;
  studioPhotoCleanFrame = false;
  studioPhotoFreeOrbit = false;
  studioPhotoPausedFrame = false;
  if (changed) studioRev++;
}

/** Monotonic revision counter bumped whenever any studio Jukebox or Photo Mode state changes. */
export function getStudioRev(): number {
  return studioRev;
}

/** Build the pure 22-track Sanctuary Jukebox view-model across Sanctuary, Wilds, Trials, and Domains. */
export function jukeboxModel(input?: JukeboxInput): JukeboxModel {
  const flags = input?.flags ?? EMPTY_FLAGS;
  const dim = input?.dim ?? 0;
  const activeRealm: JukeboxRealm =
    input?.activeRealm && JUKEBOX_REALMS.includes(input.activeRealm)
      ? input.activeRealm
      : 'sanctuary';

  const playbackMode: JukeboxPlaybackMode = isPlaybackMode(input?.playbackMode)
    ? input.playbackMode
    : studioPlaybackMode;

  const pinnedTrackId: JukeboxTrackId | null =
    input?.pinnedTrackId !== undefined
      ? normalizeJukeboxTrackId(input.pinnedTrackId)
      : studioPinnedTrackId;

  const fallbackActive: JukeboxTrackId | null =
    input?.activeTrackId === undefined
      ? 'overworld'
      : normalizeJukeboxTrackId(input.activeTrackId);

  const effectiveTrackId: JukeboxTrackId | null =
    playbackMode === 'muted'
      ? null
      : playbackMode === 'pinned' && pinnedTrackId !== null
        ? pinnedTrackId
        : fallbackActive;

  const ostLookup = OST_TRACKS as Record<string, { bpm?: number; energy?: number }>;

  let sanctuary = 0;
  let wilds = 0;
  let trials = 0;
  let domains = 0;
  let unlockedCount = 0;

  const all: JukeboxTrackModel[] = TRACK_SPECS.map((spec) => {
    const liveTrack = ostLookup[spec.id];
    const bpm = liveTrack?.bpm ?? spec.bpm;
    const energy = liveTrack?.energy ?? spec.energy;
    const unlocked = isTrackUnlocked(spec.id, flags, dim);
    const playing = effectiveTrackId === spec.id;
    const pinned = pinnedTrackId === spec.id;

    if (spec.realm === 'sanctuary') sanctuary++;
    else if (spec.realm === 'wilds') wilds++;
    else if (spec.realm === 'trials') trials++;
    else domains++;
    if (unlocked) unlockedCount++;

    return {
      id: spec.id,
      realm: spec.realm,
      title: textOr('ui.books:jk_t.' + spec.id, titleWords(spec.id)),
      bpm,
      scale: textOr('ui.books:jk_sc.' + spec.id, formatScale(spec.scaleParts)),
      energy,
      unlocked,
      playing,
      pinned,
    };
  });

  const tracks = all.filter((t) => t.realm === activeRealm);

  const onSelectTrack =
    input?.onSelectTrack ??
    ((id: JukeboxTrackId) => {
      setJukeboxPinnedTrack(id);
    });

  const onToggleAutoMood =
    input?.onToggleAutoMood ??
    (() => {
      toggleJukeboxAutoMood();
    });

  return {
    activeRealm,
    playbackMode,
    activeTrackId: effectiveTrackId,
    pinnedTrackId,
    all,
    tracks,
    counts: {
      sanctuary,
      wilds,
      trials,
      domains,
      unlocked: unlockedCount,
      total: all.length,
    },
    onSelectTrack,
    onToggleAutoMood,
  };
}

/** Build the pure Photo Mode view-model with 4 lighting presets, 4 FOV stops, and camera/HUD toggles. */
export function photoModeModel(input?: PhotoModeInput): PhotoModeModel {
  const preset: PhotoPresetId =
    input?.preset && PHOTO_PRESET_IDS.includes(input.preset)
      ? input.preset
      : studioPhotoPreset;

  const fov: PhotoFov =
    input?.fov !== undefined && PHOTO_FOV_OPTIONS.includes(input.fov)
      ? input.fov
      : studioPhotoFov;

  const cleanFrame =
    input?.cleanFrame !== undefined ? Boolean(input.cleanFrame) : studioPhotoCleanFrame;
  const freeOrbit =
    input?.freeOrbit !== undefined ? Boolean(input.freeOrbit) : studioPhotoFreeOrbit;
  const pausedFrame =
    input?.pausedFrame !== undefined ? Boolean(input.pausedFrame) : studioPhotoPausedFrame;

  const presets: readonly PhotoPresetModel[] = PHOTO_PRESET_SPECS.map((spec) => ({
    id: spec.id,
    label: textOr('ui.books:jk_pre.' + spec.id, titleWords(spec.id)),
    shortLabel: textOr('ui.books:jk_pre_s.' + spec.id, capWord(spec.shortToken)),
    clockFrac: spec.clockFrac,
    accent: spec.accent,
    active: spec.id === preset,
  }));

  const fovLabel = textOr('ui.books:jk_fov_val', `${fov} deg`, { n: fov });
  const hudLabel = cleanFrame
    ? textOr('ui.books:jk_clean_frame', titleWords('clean_frame'))
    : textOr('ui.books:jk_show_hud', titleWords('show_hud'));

  return {
    preset,
    presets,
    fov,
    fovOptions: PHOTO_FOV_OPTIONS,
    fovLabel,
    cleanFrame,
    hudLabel,
    freeOrbit,
    pausedFrame,
  };
}
