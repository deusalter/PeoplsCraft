// Pure view-models and reactive module store for the Camp Shrines Atlas (4 sculpted world rest
// sanctuaries with kindled progress, filter tabs, and tracking focus) and the Orbital Judgment
// Arts Codex (4 sculpted hero and boss orbital beam strikes with element filters, anticipation
// windows, dodge cues, mastery detection, and detail focus). Zero DOM or Three.js dependencies.
// All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const CAMP_SHRINE_IDS = [
  'hearth_bonfire_shrine',
  'frost_lantern_camp',
  'sky_windchime_perch',
  'eclipse_remembrance_altar',
] as const;
export type CampShrineId = (typeof CAMP_SHRINE_IDS)[number];

export const CAMP_FILTERS = ['all', 'kindled', 'unkindled'] as const;
export type CampFilter = (typeof CAMP_FILTERS)[number];

export const ORBITAL_ART_IDS = [
  'solar_judgment_pillar',
  'glacial_lance_barrage',
  'tempest_sky_smite',
  'nightlord_eclipse_beam',
] as const;
export type OrbitalArtId = (typeof ORBITAL_ART_IDS)[number];

export const ORBITAL_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type OrbitalElementFilter = (typeof ORBITAL_ELEMENT_FILTERS)[number];

export type OrbitalElement = 'solar' | 'frost' | 'storm' | 'void';
export type OrbitalArtSource = 'hero' | 'boss';

export interface CampShrineEntryModel {
  readonly id: CampShrineId;
  readonly name: string;
  readonly biomeZone: string;
  readonly boonSummary: string;
  readonly kindled: boolean;
  readonly statusLabel: string;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface CampShrinesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly kindledIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter?: CampFilter;
  readonly trackedCampId?: CampShrineId | null;
  readonly onFilter?: (f: CampFilter) => void;
  readonly onTrackCamp?: (id: CampShrineId) => void;
}

export interface CampShrinesModel {
  readonly filter
    : CampFilter;
  readonly all: readonly CampShrineEntryModel[];
  readonly entries: readonly CampShrineEntryModel[];
  readonly kindledCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly trackedCampId: CampShrineId | null;
  readonly onFilter: (f: CampFilter) => void;
  readonly onTrackCamp: (id: CampShrineId) => void;
}

export interface OrbitalArtEntryModel {
  readonly id: OrbitalArtId;
  readonly element: OrbitalElement;
  readonly source: OrbitalArtSource;
  readonly sourceLabel: string;
  readonly name: string;
  readonly patternSummary: string;
  readonly dodgeCue: string;
  readonly anticipationSec: number;
  readonly anticipationText: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface OrbitalArtsInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: OrbitalElementFilter;
  readonly selectedArtId?: OrbitalArtId | null;
  readonly onElementFilter?: (el: OrbitalElementFilter) => void;
  readonly onSelectArt?: (id: OrbitalArtId) => void;
}

export interface OrbitalArtsModel {
  readonly elementFilter: OrbitalElementFilter;
  readonly all: readonly OrbitalArtEntryModel[];
  readonly entries: readonly OrbitalArtEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedArtId: OrbitalArtId | null;
  readonly onElementFilter: (el: OrbitalElementFilter) => void;
  readonly onSelectArt: (id: OrbitalArtId) => void;
}

export interface CampArtsStoreState {
  readonly campFilter: CampFilter;
  readonly trackedCampId: CampShrineId | null;
  readonly artFilter: OrbitalElementFilter;
  readonly selectedArtId: OrbitalArtId | null;
}

interface CampShrineSpec {
  readonly id: CampShrineId;
  readonly accent: Colour;
  readonly biomeToken: string;
  readonly boonToken: string;
  readonly minDim?: number;
  readonly kindledFlags: readonly string[];
}

interface OrbitalArtSpec {
  readonly id: OrbitalArtId;
  readonly element: OrbitalElement;
  readonly source: OrbitalArtSource;
  readonly anticipationSec: number;
  readonly accent: Colour;
  readonly patternToken: string;
  readonly cueToken: string;
  readonly masteredFlags: readonly string[];
}

const CAMP_SHRINE_SPECS: readonly CampShrineSpec[] = [
  {
    id: 'hearth_bonfire_shrine',
    accent: 'ember.dk',
    biomeToken: 'hearth_meadow',
    boonToken: 'hearth_rest',
    kindledFlags: ['camp:hearth_bonfire_shrine', 'camp:all', 'spawn_set', 'boss:1'],
  },
  {
    id: 'frost_lantern_camp',
    accent: 'cyan.dk',
    biomeToken: 'frost_ridge',
    boonToken: 'lantern_warmth',
    minDim: 1,
    kindledFlags: [
      'camp:frost_lantern_camp',
      'camp:all',
      'dim:1',
      'boss:3',
      'domain_boss:domain_frost',
    ],
  },
  {
    id: 'sky_windchime_perch',
    accent: 'growth.dk',
    biomeToken: 'sky_canopy',
    boonToken: 'chime_breeze',
    minDim: 2,
    kindledFlags: [
      'camp:sky_windchime_perch',
      'camp:all',
      'dim:2',
      'boss:5',
      'domain_boss:domain_tempest',
    ],
  },
  {
    id: 'eclipse_remembrance_altar',
    accent: 'violet.dk',
    biomeToken: 'eclipse_sanctum',
    boonToken: 'void_respite',
    kindledFlags: [
      'camp:eclipse_remembrance_altar',
      'camp:all',
      'domain_boss:domain_void',
      'boss:8',
    ],
  },
] as const;

const ORBITAL_ART_SPECS: readonly OrbitalArtSpec[] = [
  {
    id: 'solar_judgment_pillar',
    element: 'solar',
    source: 'hero',
    anticipationSec: 0.9,
    accent: 'ember.dk',
    patternToken: 'solar_column',
    cueToken: 'radiant_ring',
    masteredFlags: [
      'art:solar_judgment_pillar',
      'art:all',
      'domain_boss:domain_solar',
      'boss:3',
    ],
  },
  {
    id: 'glacial_lance_barrage',
    element: 'frost',
    source: 'hero',
    anticipationSec: 0.8,
    accent: 'cyan.dk',
    patternToken: 'glacial_volley',
    cueToken: 'frost_prism',
    masteredFlags: [
      'art:glacial_lance_barrage',
      'art:all',
      'domain_boss:domain_frost',
      'boss:6',
    ],
  },
  {
    id: 'tempest_sky_smite',
    element: 'storm',
    source: 'boss',
    anticipationSec: 0.7,
    accent: 'arm.dk',
    patternToken: 'storm_bolt',
    cueToken: 'thunder_flash',
    masteredFlags: [
      'art:tempest_sky_smite',
      'art:all',
      'domain_boss:domain_tempest',
      'boss:5',
    ],
  },
  {
    id: 'nightlord_eclipse_beam',
    element: 'void',
    source: 'boss',
    anticipationSec: 1.1,
    accent: 'rose.dk',
    patternToken: 'eclipse_ray',
    cueToken: 'void_corona',
    masteredFlags: [
      'art:nightlord_eclipse_beam',
      'art:all',
      'domain_boss:domain_void',
      'boss:8',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const CAMP_PREFIX = 'camp:';
const ART_PREFIX = 'art:';
const SEC_UNIT = 's';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function normalizeCampFilter(raw: string | null | undefined): CampFilter | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'all' || trimmed === 'kindled' || trimmed === 'unkindled') {
    return trimmed;
  }
  return null;
}

function normalizeOrbitalElementFilter(
  raw: string | null | undefined,
): OrbitalElementFilter | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (
    trimmed === 'all' ||
    trimmed === 'solar' ||
    trimmed === 'frost' ||
    trimmed === 'storm' ||
    trimmed === 'void'
  ) {
    return trimmed;
  }
  return null;
}

/** Normalize canonical and alias camp shrine IDs into a `CampShrineId` (or `null`). */
export function normalizeCampShrineId(raw: string | null | undefined): CampShrineId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'hearth_bonfire_shrine':
    case 'hearth_bonfire':
    case 'hearth_shrine':
    case 'bonfire_shrine':
    case 'hearth':
    case 'bonfire':
      return 'hearth_bonfire_shrine';
    case 'frost_lantern_camp':
    case 'frost_lantern':
    case 'lantern_camp':
    case 'frost_camp':
    case 'frost':
    case 'lantern':
      return 'frost_lantern_camp';
    case 'sky_windchime_perch':
    case 'sky_windchime':
    case 'windchime_perch':
    case 'sky_perch':
    case 'sky':
    case 'windchime':
    case 'perch':
      return 'sky_windchime_perch';
    case 'eclipse_remembrance_altar':
    case 'eclipse_remembrance':
    case 'remembrance_altar':
    case 'eclipse_altar':
    case 'eclipse':
    case 'remembrance':
    case 'altar':
      return 'eclipse_remembrance_altar';
    default:
      return null;
  }
}

/** Normalize canonical and alias orbital judgment art IDs into an `OrbitalArtId` (or `null`). */
export function normalizeOrbitalArtId(raw: string | null | undefined): OrbitalArtId | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  switch (trimmed) {
    case 'solar_judgment_pillar':
    case 'solar_judgment':
    case 'solar_pillar':
    case 'judgment_pillar':
    case 'solar':
    case 'pillar':
    case 'judgment':
      return 'solar_judgment_pillar';
    case 'glacial_lance_barrage':
    case 'glacial_lance':
    case 'lance_barrage':
    case 'glacial_barrage':
    case 'glacial':
    case 'barrage':
    case 'lance':
      return 'glacial_lance_barrage';
    case 'tempest_sky_smite':
    case 'tempest_smite':
    case 'tempest_sky':
    case 'sky_smite':
    case 'tempest':
    case 'smite':
      return 'tempest_sky_smite';
    case 'nightlord_eclipse_beam':
    case 'nightlord_eclipse':
    case 'nightlord_beam':
    case 'eclipse_beam':
    case 'nightlord':
    case 'eclipse':
    case 'beam':
      return 'nightlord_eclipse_beam';
    default:
      return null;
  }
}

function collectKindledCamps(
  kindledIds: CampShrinesInput['kindledIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CampShrineId> {
  const result = new Set<CampShrineId>();
  if (kindledIds) {
    for (const raw of kindledIds) {
      const id = normalizeCampShrineId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    if (!f.startsWith(CAMP_PREFIX)) continue;
    const id = normalizeCampShrineId(f.slice(CAMP_PREFIX.length));
    if (id) result.add(id);
  }
  return result;
}

function isCampKindled(
  spec: CampShrineSpec,
  currentDim: number,
  flags: ReadonlySet<string>,
  explicitCamps: ReadonlySet<CampShrineId>,
): boolean {
  if (explicitCamps.has(spec.id)) return true;
  if (spec.minDim !== undefined && currentDim >= spec.minDim) return true;
  for (const f of spec.kindledFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredArts(
  masteredIds: OrbitalArtsInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<OrbitalArtId> {
  const result = new Set<OrbitalArtId>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeOrbitalArtId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    if (!f.startsWith(ART_PREFIX)) continue;
    const id = normalizeOrbitalArtId(f.slice(ART_PREFIX.length));
    if (id) result.add(id);
  }
  return result;
}

function isArtMastered(
  spec: OrbitalArtSpec,
  flags: ReadonlySet<string>,
  explicitArts: ReadonlySet<OrbitalArtId>,
): boolean {
  if (explicitArts.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_CAMP_FILTER: CampFilter = 'all';
const DEFAULT_TRACKED_CAMP_ID: CampShrineId = 'hearth_bonfire_shrine';
const DEFAULT_ART_FILTER: OrbitalElementFilter = 'all';
const DEFAULT_SELECTED_ART_ID: OrbitalArtId = 'solar_judgment_pillar';

let storeCampFilter: CampFilter = DEFAULT_CAMP_FILTER;
let storeTrackedCampId: CampShrineId | null = DEFAULT_TRACKED_CAMP_ID;
let storeArtFilter: OrbitalElementFilter = DEFAULT_ART_FILTER;
let storeSelectedArtId: OrbitalArtId | null = DEFAULT_SELECTED_ART_ID;
let campArtsRev = 0;

/** Snapshot of the current module-level Camp Shrines & Orbital Judgment Arts store state. */
export function getCampArtsState(): CampArtsStoreState {
  return {
    campFilter: storeCampFilter,
    trackedCampId: storeTrackedCampId,
    artFilter: storeArtFilter,
    selectedArtId: storeSelectedArtId,
  };
}

/** Update the active camp shrine kindled filter in the module store. */
export function setCampFilter(f: CampFilter): void {
  const normalized = normalizeCampFilter(f);
  if (!normalized || storeCampFilter === normalized) return;
  storeCampFilter = normalized;
  campArtsRev++;
}

/** Track a camp shrine in the module store (or pass `null` to clear tracking). */
export function trackCampShrine(id: CampShrineId | null): void {
  if (id === null) {
    if (storeTrackedCampId === null) return;
    storeTrackedCampId = null;
    campArtsRev++;
    return;
  }
  const normalized = normalizeCampShrineId(id);
  if (!normalized || storeTrackedCampId === normalized) return;
  storeTrackedCampId = normalized;
  campArtsRev++;
}

/** Update the active orbital judgment art element filter in the module store. */
export function setOrbitalArtFilter(el: OrbitalElementFilter): void {
  const normalized = normalizeOrbitalElementFilter(el);
  if (!normalized || storeArtFilter === normalized) return;
  storeArtFilter = normalized;
  campArtsRev++;
}

/** Select an orbital judgment art in the module store (or pass `null` to clear selection). */
export function selectOrbitalArt(id: OrbitalArtId | null): void {
  if (id === null) {
    if (storeSelectedArtId === null) return;
    storeSelectedArtId = null;
    campArtsRev++;
    return;
  }
  const normalized = normalizeOrbitalArtId(id);
  if (!normalized || storeSelectedArtId === normalized) return;
  storeSelectedArtId = normalized;
  campArtsRev++;
}

/** Reset the Camp Shrines & Orbital Judgment Arts module store back to initial defaults. */
export function resetCampArtsState(): void {
  const changed =
    storeCampFilter !== DEFAULT_CAMP_FILTER ||
    storeTrackedCampId !== DEFAULT_TRACKED_CAMP_ID ||
    storeArtFilter !== DEFAULT_ART_FILTER ||
    storeSelectedArtId !== DEFAULT_SELECTED_ART_ID;
  storeCampFilter = DEFAULT_CAMP_FILTER;
  storeTrackedCampId = DEFAULT_TRACKED_CAMP_ID;
  storeArtFilter = DEFAULT_ART_FILTER;
  storeSelectedArtId = DEFAULT_SELECTED_ART_ID;
  if (changed) campArtsRev++;
}

/** Monotonic revision counter bumped whenever camp filter, tracking, art filter, or selection changes. */
export function getCampArtsRev(): number {
  return campArtsRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-sanctuary Camp Shrines Atlas view-model. */
export function campShrinesModel(input: CampShrinesInput = {}): CampShrinesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const currentDim = typeof input.dim === 'number' && Number.isFinite(input.dim) ? input.dim : 0;
  const activeFilter: CampFilter =
    input.filter !== undefined
      ? (normalizeCampFilter(input.filter) ?? DEFAULT_CAMP_FILTER)
      : storeCampFilter;
  const filter = activeFilter;
  const trackedCampId: CampShrineId | null =
    input.trackedCampId !== undefined
      ? normalizeCampShrineId(input.trackedCampId)
      : storeTrackedCampId;

  const explicitCamps = collectKindledCamps(input.kindledIds, flags);

  const kindledWord = textOr('ui.books:sn_kindled', capWord('kindled'));
  const coldWord = textOr('ui.books:sn_cold', capWord('cold'));
  const trackedWord = textOr('ui.books:sn_tracked', capWord('tracked'));
  const trackWord = textOr('ui.books:sn_track', capWord('track'));

  let kindledCount = 0;

  const all: readonly CampShrineEntryModel[] = CAMP_SHRINE_SPECS.map((spec) => {
    const kindled = isCampKindled(spec, currentDim, flags, explicitCamps);
    if (kindled) kindledCount++;
    const tracked = spec.id === trackedCampId;

    return {
      id: spec.id,
      name: textOr('ui.books:sn_cp_n.' + spec.id, titleWords(spec.id)),
      biomeZone: textOr('ui.books:sn_cp_z.' + spec.id, titleWords(spec.biomeToken)),
      boonSummary: textOr('ui.books:sn_cp_b.' + spec.id, titleWords(spec.boonToken)),
      kindled,
      statusLabel: kindled ? kindledWord : coldWord,
      tracked,
      trackLabel: tracked ? trackedWord : trackWord,
      accent: spec.accent,
    };
  });

  const entries: readonly CampShrineEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'kindled'
        ? all.filter((entry) => entry.kindled)
        : all.filter((entry) => !entry.kindled);

  const totalCount = CAMP_SHRINE_SPECS.length;
  const shortTally = `${kindledCount}/${totalCount}`;
  const tallyText = textOr('ui.books:sn_camp_tally', shortTally, { n: kindledCount });

  const onFilter =
    input.onFilter ??
    ((f: CampFilter) => {
      setCampFilter(f);
    });

  const onTrackCamp =
    input.onTrackCamp ??
    ((id: CampShrineId) => {
      trackCampShrine(id);
    });

  return {
    filter,
    all,
    entries,
    kindledCount,
    totalCount,
    shortTally,
    tallyText,
    trackedCampId,
    onFilter,
    onTrackCamp,
  };
}

/** Build the pure 4-art Orbital Judgment Arts Codex view-model. */
export function orbitalArtsModel(input: OrbitalArtsInput = {}): OrbitalArtsModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: OrbitalElementFilter =
    input.elementFilter !== undefined
      ? (normalizeOrbitalElementFilter(input.elementFilter) ?? DEFAULT_ART_FILTER)
      : storeArtFilter;
  const selectedArtId: OrbitalArtId | null =
    input.selectedArtId !== undefined
      ? normalizeOrbitalArtId(input.selectedArtId)
      : storeSelectedArtId;

  const explicitArts = collectMasteredArts(input.masteredIds, flags);

  const heroWord = textOr('ui.books:sn_src_hero', capWord('hero'));
  const bossWord = textOr('ui.books:sn_src_boss', capWord('boss'));

  let masteredCount = 0;

  const all: readonly OrbitalArtEntryModel[] = ORBITAL_ART_SPECS.map((spec) => {
    const mastered = isArtMastered(spec, flags, explicitArts);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedArtId;
    const secStr = spec.anticipationSec.toFixed(1);

    return {
      id: spec.id,
      element: spec.element,
      source: spec.source,
      sourceLabel: spec.source === 'hero' ? heroWord : bossWord,
      name: textOr('ui.books:sn_ar_n.' + spec.id, titleWords(spec.id)),
      patternSummary: textOr('ui.books:sn_ar_p.' + spec.id, titleWords(spec.patternToken)),
      dodgeCue: textOr('ui.books:sn_ar_c.' + spec.id, titleWords(spec.cueToken)),
      anticipationSec: spec.anticipationSec,
      anticipationText: textOr('ui.books:sn_ant', `${secStr}${SEC_UNIT}`, { s: secStr }),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly OrbitalArtEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = ORBITAL_ART_SPECS.length;
  const tallyText = textOr('ui.books:sn_art_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: OrbitalElementFilter) => {
      setOrbitalArtFilter(el);
    });

  const onSelectArt =
    input.onSelectArt ??
    ((id: OrbitalArtId) => {
      selectOrbitalArt(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedArtId,
    onElementFilter,
    onSelectArt,
  };
}
