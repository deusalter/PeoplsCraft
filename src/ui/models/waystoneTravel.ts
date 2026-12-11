// Pure view-model for the Realm Waystone Fast-Travel Atlas (21 destinations across 5 realm groups).
// Zero DOM or Three.js dependencies. All display copy resolves through tx(...) with token fallbacks.
import type { RpgMirror } from '../../client/rpg';
import { type Slots, hasText, tx } from '../../core/text';
import { cxFlag } from '../../data/codex';
import { DIMS } from '../../data/dims';
import { BOSS_TROPHIES, resolveBossTrophy } from '../../data/trophies';
import { isTrophyUnlocked } from './trophyHall';

export type AtlasRealmGroup = 'all' | 'overworld' | 'dungeons' | 'hollow' | 'islands' | 'domains';
export const ATLAS_REALM_GROUPS: readonly AtlasRealmGroup[] = [
  'all',
  'overworld',
  'dungeons',
  'hollow',
  'islands',
  'domains',
] as const;

export type AtlasDestKind = 'sanctuary' | 'altar' | 'dungeon' | 'hollow' | 'island' | 'monolith' | 'domain';

export interface AtlasDestinationModel {
  readonly id: string;
  readonly group: Exclude<AtlasRealmGroup, 'all'>;
  readonly kind: AtlasDestKind;
  readonly dim: 0 | 1 | 2;
  readonly name: string;
  readonly realmLabel: string;
  readonly summary: string;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly recommendedLevel: number;
  readonly powerLabel: string;
  readonly bossKey: string | null;
  readonly bossName: string | null;
  readonly bossDefeated: boolean;
  readonly discovered: boolean;
  readonly unlocked: boolean;
  readonly activeRealm: boolean;
  readonly waystoneLinked: boolean;
  readonly travelReady: boolean;
  readonly coords: readonly [number, number, number] | null;
}

export interface AtlasCounts {
  readonly all: number;
  readonly overworld: number;
  readonly dungeons: number;
  readonly hollow: number;
  readonly islands: number;
  readonly domains: number;
  readonly discovered: number;
  readonly unlocked: number;
  readonly bossesTotal: number;
  readonly bossesDefeated: number;
}

export interface WaystoneTravelInput {
  readonly dim: number;
  readonly flags: ReadonlySet<string>;
  readonly rpg?: {
    readonly town?: RpgMirror['town'] | null;
    readonly pylons?: RpgMirror['pylons'];
    readonly landmarks?: RpgMirror['landmarks'];
  } | null;
  readonly playerLevel?: number;
  readonly waystoneCharges?: number;
  readonly recallStones?: number;
  readonly activeGroup?: AtlasRealmGroup;
}

export interface WaystoneTravelModel {
  readonly activeGroup: AtlasRealmGroup;
  readonly currentDim: number;
  readonly activeRealmLabel: string;
  readonly waystoneCharges: number;
  readonly freeCharges: number;
  readonly recallStones: number;
  readonly all: readonly AtlasDestinationModel[];
  readonly entries: readonly AtlasDestinationModel[];
  readonly counts: AtlasCounts;
}

interface AtlasDestSpec {
  readonly id: string;
  readonly group: Exclude<AtlasRealmGroup, 'all'>;
  readonly kind: AtlasDestKind;
  readonly dim: 0 | 1 | 2;
  readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
  readonly recommendedLevel: number;
  readonly bossKey: string | null;
  readonly landmarkKinds?: readonly string[];
}

const ATLAS_SPECS: readonly AtlasDestSpec[] = [
  // overworld (6)
  { id: 'hearth_sanctuary', group: 'overworld', kind: 'sanctuary', dim: 0, tier: 1, recommendedLevel: 1, bossKey: null },
  { id: 'altar_colossus', group: 'overworld', kind: 'altar', dim: 0, tier: 1, recommendedLevel: 5, bossKey: 'b_colossus' },
  { id: 'altar_maw', group: 'overworld', kind: 'altar', dim: 0, tier: 2, recommendedLevel: 10, bossKey: 'b_maw' },
  { id: 'altar_warden', group: 'overworld', kind: 'altar', dim: 0, tier: 2, recommendedLevel: 15, bossKey: 'b_warden' },
  { id: 'altar_regent', group: 'overworld', kind: 'altar', dim: 0, tier: 4, recommendedLevel: 26, bossKey: 'b_regent' },
  { id: 'altar_cairn', group: 'overworld', kind: 'altar', dim: 0, tier: 5, recommendedLevel: 38, bossKey: 'b_sovereign' },

  // dungeons (4)
  {
    id: 'dng_seam_catacomb',
    group: 'dungeons',
    kind: 'dungeon',
    dim: 0,
    tier: 2,
    recommendedLevel: 12,
    bossKey: null,
    landmarkKinds: ['seam_catacomb', 'dng_seam_catacomb'],
  },
  {
    id: 'dng_sun_reliquary',
    group: 'dungeons',
    kind: 'dungeon',
    dim: 0,
    tier: 3,
    recommendedLevel: 18,
    bossKey: null,
    landmarkKinds: ['sun_reliquary', 'dng_sun_reliquary'],
  },
  {
    id: 'dng_ashen_sanctum',
    group: 'dungeons',
    kind: 'dungeon',
    dim: 1,
    tier: 4,
    recommendedLevel: 28,
    bossKey: null,
    landmarkKinds: ['ashen_sanctum', 'dng_ashen_sanctum'],
  },
  {
    id: 'dng_celestial_citadel',
    group: 'dungeons',
    kind: 'dungeon',
    dim: 2,
    tier: 5,
    recommendedLevel: 36,
    bossKey: null,
    landmarkKinds: ['celestial_citadel', 'dng_celestial_citadel'],
  },

  // hollow (3)
  { id: 'hollow_gate', group: 'hollow', kind: 'hollow', dim: 1, tier: 3, recommendedLevel: 20, bossKey: null },
  { id: 'hollow_sporemother', group: 'hollow', kind: 'hollow', dim: 1, tier: 3, recommendedLevel: 22, bossKey: 'b_sporemother' },
  { id: 'hollow_brimstone', group: 'hollow', kind: 'hollow', dim: 1, tier: 4, recommendedLevel: 28, bossKey: null },

  // islands (3)
  { id: 'islands_sky_citadel', group: 'islands', kind: 'island', dim: 2, tier: 4, recommendedLevel: 30, bossKey: null },
  { id: 'islands_luminarch', group: 'islands', kind: 'island', dim: 2, tier: 4, recommendedLevel: 32, bossKey: 'b_luminarch' },
  { id: 'islands_astral_monolith', group: 'islands', kind: 'monolith', dim: 2, tier: 5, recommendedLevel: 38, bossKey: null },

  // domains (5)
  { id: 'dom_moonsword', group: 'domains', kind: 'domain', dim: 0, tier: 5, recommendedLevel: 36, bossKey: 'b_eclipse' },
  { id: 'dom_tempest', group: 'domains', kind: 'domain', dim: 2, tier: 5, recommendedLevel: 38, bossKey: 'b_tempest' },
  { id: 'dom_frost', group: 'domains', kind: 'domain', dim: 0, tier: 5, recommendedLevel: 40, bossKey: 'b_glacies' },
  { id: 'dom_solar', group: 'domains', kind: 'domain', dim: 1, tier: 6, recommendedLevel: 44, bossKey: 'b_ignis' },
  { id: 'dom_void', group: 'domains', kind: 'domain', dim: 2, tier: 6, recommendedLevel: 50, bossKey: 'b_void' },
] as const;

const TROPHY_BY_KEY = new Map(BOSS_TROPHIES.map((t) => [t.mobKey, t]));

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function nonNegInt(raw: number | undefined, fallback = 0): number {
  if (raw === undefined || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.floor(raw));
}

function resolveDimLabel(dim: number): string {
  const clamped: 0 | 1 | 2 = dim === 1 ? 1 : dim === 2 ? 2 : 0;
  const key = 'ui.books:atl_dim.' + clamped;
  return textOr(key, DIMS[clamped]?.name ?? String(clamped));
}

function isBossDefeated(bossKey: string, flags: ReadonlySet<string>): boolean {
  const trophy = resolveBossTrophy(bossKey) ?? TROPHY_BY_KEY.get(bossKey);
  if (trophy && isTrophyUnlocked(trophy, flags)) return true;
  if (flags.has(cxFlag(bossKey, 'kill'))) return true;
  if (trophy?.aliases) {
    for (const alias of trophy.aliases) {
      if (flags.has(cxFlag(alias, 'kill'))) return true;
    }
  }
  return false;
}

function isBossSeen(bossKey: string, flags: ReadonlySet<string>): boolean {
  if (flags.has(cxFlag(bossKey, 'seen')) || flags.has(cxFlag(bossKey, 'sight'))) return true;
  const trophy = resolveBossTrophy(bossKey) ?? TROPHY_BY_KEY.get(bossKey);
  if (trophy?.aliases) {
    for (const alias of trophy.aliases) {
      if (flags.has(cxFlag(alias, 'seen')) || flags.has(cxFlag(alias, 'sight'))) return true;
    }
  }
  return false;
}

function resolveBossName(bossKey: string): string {
  const mobKey = 'mob:' + bossKey;
  if (hasText(mobKey)) return tx(mobKey);
  const trophy = resolveBossTrophy(bossKey) ?? TROPHY_BY_KEY.get(bossKey);
  if (trophy) return trophy.title;
  return titleWords(bossKey);
}

/** Resolve all 21 Waystone Atlas destinations with deterministic discovery, unlock, and travel readiness. */
export function allAtlasDestinations(
  input: Omit<WaystoneTravelInput, 'activeGroup'>,
): readonly AtlasDestinationModel[] {
  const currentDim = input.dim === 1 ? 1 : input.dim === 2 ? 2 : 0;
  const flags = input.flags;
  const rpg = input.rpg ?? null;
  const pylons = rpg?.pylons ?? [];
  const landmarks = rpg?.landmarks ?? [];
  const playerLevel = Math.max(1, nonNegInt(input.playerLevel, 1));
  const freeCharges = nonNegInt(rpg?.town?.freeCharges, 0);
  const waystoneCharges = nonNegInt(input.waystoneCharges, 0);
  const recallStones = nonNegInt(input.recallStones, 0);
  const hasTravelCharge = freeCharges > 0 || waystoneCharges > 0 || recallStones > 0;

  const pylonByDim = new Map<number, readonly [number, number, number]>();
  for (const p of pylons) {
    if (!pylonByDim.has(p[0])) {
      pylonByDim.set(p[0], [p[1], p[2], p[3]] as const);
    }
  }

  const dimOpen: Readonly<Record<0 | 1 | 2, boolean>> = {
    0: true,
    1:
      currentDim === 1 ||
      flags.has('dim1') ||
      flags.has('place:1') ||
      flags.has(cxFlag('place:1', 'seen')) ||
      isBossDefeated('b_warden', flags) ||
      pylonByDim.has(1),
    2:
      currentDim === 2 ||
      flags.has('dim2') ||
      flags.has('place:2') ||
      flags.has(cxFlag('place:2', 'seen')) ||
      isBossDefeated('b_regent', flags) ||
      pylonByDim.has(2),
  };

  const endgameOpen =
    isBossDefeated('b_sovereign', flags) || flags.has('turning') || flags.has('endgame');

  const townHub: readonly [number, number, number] = rpg?.town?.hub
    ? ([rpg.town.hub[0], rpg.town.hub[1], rpg.town.hub[2]] as const)
    : ([0, 64, 0] as const);

  return ATLAS_SPECS.map((spec): AtlasDestinationModel => {
    const realmOpen = dimOpen[spec.dim];
    const dimPylon = pylonByDim.get(spec.dim) ?? null;
    const bossDefeated = spec.bossKey ? isBossDefeated(spec.bossKey, flags) : false;
    const bossSeen = spec.bossKey ? isBossSeen(spec.bossKey, flags) : false;
    const atlasFlagged = flags.has('atlas:' + spec.id);
    const landmarkFlagged = flags.has('lm:' + spec.id);

    const matchingLandmark = landmarks.find((lm) => {
      if (lm[1] !== spec.dim) return false;
      if (lm[0] === spec.id) return true;
      return spec.landmarkKinds ? spec.landmarkKinds.includes(lm[0]) : false;
    });

    let waystoneLinked = dimPylon !== null;
    let coords: readonly [number, number, number] | null = matchingLandmark
      ? ([matchingLandmark[2], 64, matchingLandmark[3]] as const)
      : dimPylon;
    let discovered = false;
    let unlocked = false;

    if (spec.id === 'hearth_sanctuary') {
      waystoneLinked = true;
      coords = townHub;
      discovered = true;
      unlocked = true;
    } else if (spec.kind === 'domain') {
      discovered = bossDefeated || bossSeen || atlasFlagged || endgameOpen;
      unlocked = bossDefeated || atlasFlagged || endgameOpen;
    } else if (spec.kind === 'altar') {
      discovered = bossDefeated || bossSeen || atlasFlagged || (realmOpen && spec.tier <= 2);
      unlocked =
        bossDefeated ||
        atlasFlagged ||
        (realmOpen && (waystoneLinked || bossDefeated || spec.tier <= 2));
    } else {
      const levelNear = playerLevel >= spec.recommendedLevel - 4;
      const realmEntryAuto = spec.kind === 'hollow' || spec.kind === 'island';
      discovered =
        atlasFlagged ||
        landmarkFlagged ||
        matchingLandmark !== undefined ||
        bossDefeated ||
        bossSeen ||
        (realmOpen && (realmEntryAuto || levelNear));
      unlocked = (discovered && realmOpen) || bossDefeated || atlasFlagged;
    }

    const travelReady = unlocked && (spec.id === 'hearth_sanctuary' ? true : hasTravelCharge);
    const powerLabel = textOr('ui.books:atl_power', `${spec.tier}/${spec.recommendedLevel}`, {
      t: String(spec.tier),
      lv: String(spec.recommendedLevel),
    });

    return {
      id: spec.id,
      group: spec.group,
      kind: spec.kind,
      dim: spec.dim,
      name: textOr('ui.books:atl_d.' + spec.id, titleWords(spec.id)),
      realmLabel: resolveDimLabel(spec.dim),
      summary: textOr('ui.books:atl_s.' + spec.id, ''),
      tier: spec.tier,
      recommendedLevel: spec.recommendedLevel,
      powerLabel,
      bossKey: spec.bossKey,
      bossName: spec.bossKey ? resolveBossName(spec.bossKey) : null,
      bossDefeated,
      discovered,
      unlocked,
      activeRealm: spec.dim === currentDim,
      waystoneLinked,
      travelReady,
      coords,
    };
  });
}

/** Build the pure Realm Waystone Fast-Travel Atlas model for the active realm group. */
export function waystoneTravelModel(input: WaystoneTravelInput): WaystoneTravelModel {
  const currentDim = input.dim === 1 ? 1 : input.dim === 2 ? 2 : 0;
  const activeGroup: AtlasRealmGroup =
    input.activeGroup && ATLAS_REALM_GROUPS.includes(input.activeGroup) ? input.activeGroup : 'all';

  const freeCharges = nonNegInt(input.rpg?.town?.freeCharges, 0);
  const waystoneCharges = nonNegInt(input.waystoneCharges, 0);
  const recallStones = nonNegInt(input.recallStones, 0);

  const all = allAtlasDestinations(input);
  const entries = activeGroup === 'all' ? all : all.filter((d) => d.group === activeGroup);

  let overworld = 0;
  let dungeons = 0;
  let hollow = 0;
  let islands = 0;
  let domains = 0;
  let discovered = 0;
  let unlocked = 0;
  let bossesTotal = 0;
  let bossesDefeated = 0;

  for (const d of all) {
    if (d.group === 'overworld') overworld++;
    else if (d.group === 'dungeons') dungeons++;
    else if (d.group === 'hollow') hollow++;
    else if (d.group === 'islands') islands++;
    else if (d.group === 'domains') domains++;

    if (d.discovered) discovered++;
    if (d.unlocked) unlocked++;
    if (d.bossKey !== null) {
      bossesTotal++;
      if (d.bossDefeated) bossesDefeated++;
    }
  }

  return {
    activeGroup,
    currentDim,
    activeRealmLabel: resolveDimLabel(currentDim),
    waystoneCharges,
    freeCharges,
    recallStones,
    all,
    entries,
    counts: {
      all: all.length,
      overworld,
      dungeons,
      hollow,
      islands,
      domains,
      discovered,
      unlocked,
      bossesTotal,
      bossesDefeated,
    },
  };
}
