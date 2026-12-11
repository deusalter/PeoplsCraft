// Pure view-models and reactive module store for the Sky-Ship Docks Network (4 sculpted world
// sky-ship docks with active/unbuilt progress, zone perks, filter tabs, and inspection focus)
// and the Blade-Wave Techniques Grimoire (4 elemental boss blade-wave arcs with element filters,
// travel speeds, arc spans, arc summaries, counter cues, mastery detection, and selection).
// Zero DOM or Three.js dependencies. All display copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const SKY_DOCK_IDS = [
  'harbor_gondola_crane',
  'sky_skiff_mooring',
  'siege_sun_ballista',
  'rift_anchor_winch',
] as const;
export type SkyDockId = (typeof SKY_DOCK_IDS)[number];

export const SKY_DOCK_FILTERS = ['all', 'active', 'unbuilt'] as const;
export type SkyDockFilter = (typeof SKY_DOCK_FILTERS)[number];

export const BLADE_WAVE_IDS = [
  'solar_dawn_wave',
  'glacial_moonlight_arc',
  'tempest_gale_crescent',
  'nightlord_destined_cleave',
] as const;
export type BladeWaveId = (typeof BLADE_WAVE_IDS)[number];

export const WAVE_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type WaveElementFilter = (typeof WAVE_ELEMENT_FILTERS)[number];

export type WaveElement = 'solar' | 'frost' | 'storm' | 'void';

export interface SkyDockEntryModel {
  readonly id: SkyDockId;
  readonly name: string;
  readonly zoneLabel: string;
  readonly perkSummary: string;
  readonly active: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SkyDocksInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly activeIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: SkyDockFilter;
  readonly selectedDockId?: SkyDockId | null;
  readonly onFilter?: (f: SkyDockFilter) => void;
  readonly onSelectDock?: (id: SkyDockId) => void;
}

export interface SkyDocksModel {
  readonly filter
    : SkyDockFilter;
  readonly all: readonly SkyDockEntryModel[];
  readonly entries: readonly SkyDockEntryModel[];
  readonly activeCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedDockId: SkyDockId | null;
  readonly onFilter: (f: SkyDockFilter) => void;
  readonly onSelectDock: (id: SkyDockId) => void;
}

export interface BladeWaveEntryModel {
  readonly id: BladeWaveId;
  readonly element: WaveElement;
  readonly name: string;
  readonly speedMps: number;
  readonly speedText: string;
  readonly spanM: number;
  readonly spanText: string;
  readonly arcSummary: string;
  readonly counterCue: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface BladeWavesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: WaveElementFilter;
  readonly selectedWaveId?: BladeWaveId | null;
  readonly onElementFilter?: (el: WaveElementFilter) => void;
  readonly onSelectWave?: (id: BladeWaveId) => void;
}

export interface BladeWavesModel {
  readonly elementFilter: WaveElementFilter;
  readonly all: readonly BladeWaveEntryModel[];
  readonly entries: readonly BladeWaveEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedWaveId: BladeWaveId | null;
  readonly onElementFilter: (el: WaveElementFilter) => void;
  readonly onSelectWave: (id: BladeWaveId) => void;
}

export interface DocksWavesStoreState {
  readonly dockFilter: SkyDockFilter;
  readonly selectedDockId: SkyDockId | null;
  readonly waveFilter: WaveElementFilter;
  readonly selectedWaveId: BladeWaveId | null;
}

interface SkyDockSpec {
  readonly id: SkyDockId;
  readonly accent: Colour;
  readonly zoneToken: string;
  readonly perkToken: string;
  readonly activeFlags: readonly string[];
}

interface BladeWaveSpec {
  readonly id: BladeWaveId;
  readonly element: WaveElement;
  readonly speedMps: number;
  readonly spanM: number;
  readonly accent: Colour;
  readonly arcToken: string;
  readonly counterToken: string;
  readonly masteredFlags: readonly string[];
}

const SKY_DOCK_SPECS: readonly SkyDockSpec[] = [
  {
    id: 'harbor_gondola_crane',
    accent: 'ember.dk',
    zoneToken: 'dawn_harbor',
    perkToken: 'gondola_hoist',
    activeFlags: [
      'dock:harbor_gondola_crane',
      'skydock:harbor_gondola_crane',
      'dock_active:harbor_gondola_crane',
      'harbor_gondola_crane',
      'port_built',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'sky_skiff_mooring',
    accent: 'cyan.dk',
    zoneToken: 'sky_citadel',
    perkToken: 'skiff_launch',
    activeFlags: [
      'dock:sky_skiff_mooring',
      'skydock:sky_skiff_mooring',
      'dock_active:sky_skiff_mooring',
      'sky_skiff_mooring',
      'sky_citadel_cleared',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'siege_sun_ballista',
    accent: 'arm.dk',
    zoneToken: 'frost_crucible',
    perkToken: 'sun_bolt',
    activeFlags: [
      'dock:siege_sun_ballista',
      'skydock:siege_sun_ballista',
      'dock_active:siege_sun_ballista',
      'siege_sun_ballista',
      'crucible_cleared',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'rift_anchor_winch',
    accent: 'violet.dk',
    zoneToken: 'hollow_abyss',
    perkToken: 'rift_tether',
    activeFlags: [
      'dock:rift_anchor_winch',
      'skydock:rift_anchor_winch',
      'dock_active:rift_anchor_winch',
      'rift_anchor_winch',
      'hollow_abyss_entered',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const BLADE_WAVE_SPECS: readonly BladeWaveSpec[] = [
  {
    id: 'solar_dawn_wave',
    element: 'solar',
    speedMps: 22,
    spanM: 6,
    accent: 'ember.dk',
    arcToken: 'dawn_sweep',
    counterToken: 'shade_dodge',
    masteredFlags: [
      'wave:solar_dawn_wave',
      'blade_wave:solar_dawn_wave',
      'wave_mastered:solar_dawn_wave',
      'solar_dawn_wave',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_moonlight_arc',
    element: 'frost',
    speedMps: 20,
    spanM: 5,
    accent: 'cyan.dk',
    arcToken: 'moon_slice',
    counterToken: 'shatter_break',
    masteredFlags: [
      'wave:glacial_moonlight_arc',
      'blade_wave:glacial_moonlight_arc',
      'wave_mastered:glacial_moonlight_arc',
      'glacial_moonlight_arc',
      'boss_glacies',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_gale_crescent',
    element: 'storm',
    speedMps: 26,
    spanM: 7,
    accent: 'arm.dk',
    arcToken: 'gale_slash',
    counterToken: 'ground_dash',
    masteredFlags: [
      'wave:tempest_gale_crescent',
      'blade_wave:tempest_gale_crescent',
      'wave_mastered:tempest_gale_crescent',
      'tempest_gale_crescent',
      'boss_tempest',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_destined_cleave',
    element: 'void',
    speedMps: 24,
    spanM: 8,
    accent: 'violet.dk',
    arcToken: 'destined_rend',
    counterToken: 'parry_pulse',
    masteredFlags: [
      'wave:nightlord_destined_cleave',
      'blade_wave:nightlord_destined_cleave',
      'wave_mastered:nightlord_destined_cleave',
      'nightlord_destined_cleave',
      'boss_kalanasa',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const SKY_DOCK_FLAG_PREFIXES = ['dock:', 'skydock:', 'dock_active:'] as const;
const BLADE_WAVE_FLAG_PREFIXES = ['wave:', 'blade_wave:', 'wave_mastered:'] as const;
const SPEED_UNIT = 'm/s';
const METER_UNIT = 'm';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function normalizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/** Normalize canonical and alias sky-dock IDs into a `SkyDockId` (or `null`). */
export function normalizeSkyDockId(raw: string | null | undefined): SkyDockId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'harbor_gondola_crane':
    case 'harbor_gondola':
    case 'harbor_crane':
    case 'gondola_crane':
    case 'harbor':
    case 'gondola':
    case 'crane':
    case 'port':
    case 'port_crane':
      return 'harbor_gondola_crane';
    case 'sky_skiff_mooring':
    case 'sky_skiff':
    case 'skiff_mooring':
    case 'sky_mooring':
    case 'skiff':
    case 'mooring':
    case 'sky':
    case 'citadel':
      return 'sky_skiff_mooring';
    case 'siege_sun_ballista':
    case 'siege_ballista':
    case 'sun_ballista':
    case 'siege_sun':
    case 'ballista':
    case 'siege':
    case 'sun':
    case 'crucible':
      return 'siege_sun_ballista';
    case 'rift_anchor_winch':
    case 'rift_anchor':
    case 'rift_winch':
    case 'anchor_winch':
    case 'winch':
    case 'anchor':
    case 'rift':
    case 'abyss':
      return 'rift_anchor_winch';
    default:
      return null;
  }
}

/** Normalize canonical and alias sky-dock filter tokens into a `SkyDockFilter` (or `null`). */
export function normalizeSkyDockFilter(raw: string | null | undefined): SkyDockFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'active':
    case 'built':
    case 'ready':
    case 'online':
    case 'rigged':
      return 'active';
    case 'unbuilt':
    case 'plan':
    case 'planned':
    case 'locked':
    case 'inactive':
    case 'pending':
      return 'unbuilt';
    default:
      return null;
  }
}

/** Normalize canonical and alias blade-wave IDs into a `BladeWaveId` (or `null`). */
export function normalizeBladeWaveId(raw: string | null | undefined): BladeWaveId | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_dawn_wave':
    case 'solar_dawn':
    case 'solar_wave':
    case 'dawn_wave':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'luminarch':
      return 'solar_dawn_wave';
    case 'glacial_moonlight_arc':
    case 'glacial_moonlight':
    case 'glacial_arc':
    case 'moonlight_arc':
    case 'frost':
    case 'glacial':
    case 'moonlight':
    case 'moon':
    case 'ice':
    case 'glacies':
      return 'glacial_moonlight_arc';
    case 'tempest_gale_crescent':
    case 'tempest_gale':
    case 'tempest_crescent':
    case 'gale_crescent':
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'crescent':
    case 'lightning':
      return 'tempest_gale_crescent';
    case 'nightlord_destined_cleave':
    case 'nightlord_destined':
    case 'nightlord_cleave':
    case 'destined_cleave':
    case 'void':
    case 'nightlord':
    case 'cleave':
    case 'scythe':
    case 'eclipse':
    case 'destined':
    case 'kalanasa':
      return 'nightlord_destined_cleave';
    default:
      return null;
  }
}

/** Normalize canonical and alias blade-wave element filter tokens into a `WaveElementFilter` (or `null`). */
export function normalizeWaveElementFilter(
  raw: string | null | undefined,
): WaveElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'sun':
    case 'dawn':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'moonlight':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'lightning':
    case 'thunder':
      return 'storm';
    case 'void':
    case 'eclipse':
    case 'nightlord':
    case 'night':
    case 'scythe':
      return 'void';
    default:
      return null;
  }
}

function collectActiveSkyDocks(
  activeIds: SkyDocksInput['activeIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<SkyDockId> {
  const result = new Set<SkyDockId>();
  if (activeIds) {
    for (const raw of activeIds) {
      const id = normalizeSkyDockId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of SKY_DOCK_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of SKY_DOCK_IDS) result.add(id);
      } else {
        const id = normalizeSkyDockId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isSkyDockActive(
  spec: SkyDockSpec,
  flags: ReadonlySet<string>,
  explicitDocks: ReadonlySet<SkyDockId>,
): boolean {
  if (explicitDocks.has(spec.id)) return true;
  for (const f of spec.activeFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredWaves(
  masteredIds: BladeWavesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<BladeWaveId> {
  const result = new Set<BladeWaveId>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeBladeWaveId(raw);
      if (id) result.add(id);
    }
  }
  for (const f of flags) {
    for (const prefix of BLADE_WAVE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of BLADE_WAVE_IDS) result.add(id);
      } else {
        const id = normalizeBladeWaveId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isBladeWaveMastered(
  spec: BladeWaveSpec,
  flags: ReadonlySet<string>,
  explicitWaves: ReadonlySet<BladeWaveId>,
): boolean {
  if (explicitWaves.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_DOCK_FILTER: SkyDockFilter = 'all';
const DEFAULT_SELECTED_DOCK_ID: SkyDockId | null = null;
const DEFAULT_WAVE_FILTER: WaveElementFilter = 'all';
const DEFAULT_SELECTED_WAVE_ID: BladeWaveId | null = null;

let storeDockFilter: SkyDockFilter = DEFAULT_DOCK_FILTER;
let storeSelectedDockId: SkyDockId | null = DEFAULT_SELECTED_DOCK_ID;
let storeWaveFilter: WaveElementFilter = DEFAULT_WAVE_FILTER;
let storeSelectedWaveId: BladeWaveId | null = DEFAULT_SELECTED_WAVE_ID;
let docksWavesRev = 0;

/** Snapshot of the current module-level Sky-Ship Docks & Blade-Wave store state. */
export function getDocksWavesState(): DocksWavesStoreState {
  return {
    dockFilter: storeDockFilter,
    selectedDockId: storeSelectedDockId,
    waveFilter: storeWaveFilter,
    selectedWaveId: storeSelectedWaveId,
  };
}

/** Update the active sky-dock active/unbuilt filter in the module store. */
export function setSkyDockFilter(f: SkyDockFilter): void {
  const normalized = normalizeSkyDockFilter(f);
  if (!normalized || storeDockFilter === normalized) return;
  storeDockFilter = normalized;
  docksWavesRev++;
}

/** Select a sky-dock in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectSkyDock(id: SkyDockId | null): void {
  if (id === null) {
    if (storeSelectedDockId === null) return;
    storeSelectedDockId = null;
    docksWavesRev++;
    return;
  }
  const normalized = normalizeSkyDockId(id);
  if (!normalized) return;
  storeSelectedDockId = storeSelectedDockId === normalized ? null : normalized;
  docksWavesRev++;
}

/** Update the active blade-wave element filter in the module store. */
export function setWaveElementFilter(el: WaveElementFilter): void {
  const normalized = normalizeWaveElementFilter(el);
  if (!normalized || storeWaveFilter === normalized) return;
  storeWaveFilter = normalized;
  docksWavesRev++;
}

/** Select a blade-wave in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectBladeWave(id: BladeWaveId | null): void {
  if (id === null) {
    if (storeSelectedWaveId === null) return;
    storeSelectedWaveId = null;
    docksWavesRev++;
    return;
  }
  const normalized = normalizeBladeWaveId(id);
  if (!normalized) return;
  storeSelectedWaveId = storeSelectedWaveId === normalized ? null : normalized;
  docksWavesRev++;
}

/** Reset the Sky-Ship Docks & Blade-Wave module store back to initial defaults. */
export function resetDocksWavesState(): void {
  const changed =
    storeDockFilter !== DEFAULT_DOCK_FILTER ||
    storeSelectedDockId !== DEFAULT_SELECTED_DOCK_ID ||
    storeWaveFilter !== DEFAULT_WAVE_FILTER ||
    storeSelectedWaveId !== DEFAULT_SELECTED_WAVE_ID;
  storeDockFilter = DEFAULT_DOCK_FILTER;
  storeSelectedDockId = DEFAULT_SELECTED_DOCK_ID;
  storeWaveFilter = DEFAULT_WAVE_FILTER;
  storeSelectedWaveId = DEFAULT_SELECTED_WAVE_ID;
  if (changed) docksWavesRev++;
}

/** Monotonic revision counter bumped whenever dock filter, dock selection, wave filter, or wave selection changes. */
export function getDocksWavesRev(): number {
  return docksWavesRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-dock Sky-Ship Docks Network view-model. */
export function skyDocksModel(input: SkyDocksInput = {}): SkyDocksModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: SkyDockFilter =
    input.filter !== undefined
      ? (normalizeSkyDockFilter(input.filter) ?? DEFAULT_DOCK_FILTER)
      : storeDockFilter;
  const filter = activeFilter;
  const selectedDockId: SkyDockId | null =
    input.selectedDockId !== undefined
      ? normalizeSkyDockId(input.selectedDockId)
      : storeSelectedDockId;

  const explicitDocks = collectActiveSkyDocks(input.activeIds, flags);

  const activeWord = textOr('ui.books:vg_dk_active', capWord('active'));
  const planWord = textOr('ui.books:vg_dk_plan', capWord('unbuilt'));
  const selectedWord = textOr('ui.books:vg_dk_sel', capWord('selected'));
  const pickWord = textOr('ui.books:vg_dk_pick', capWord('inspect'));

  let activeCount = 0;

  const all: readonly SkyDockEntryModel[] = SKY_DOCK_SPECS.map((spec) => {
    const active = isSkyDockActive(spec, flags, explicitDocks);
    if (active) activeCount++;
    const selected = spec.id === selectedDockId;

    return {
      id: spec.id,
      name: textOr('ui.books:vg_dk_n.' + spec.id, titleWords(spec.id)),
      zoneLabel: textOr('ui.books:vg_dk_z.' + spec.id, titleWords(spec.zoneToken)),
      perkSummary: textOr('ui.books:vg_dk_p.' + spec.id, titleWords(spec.perkToken)),
      active,
      statusLabel: active ? activeWord : planWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly SkyDockEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'active'
        ? all.filter((entry) => entry.active)
        : all.filter((entry) => !entry.active);

  const totalCount = SKY_DOCK_SPECS.length;
  const rawTally = `${activeCount}/${totalCount}`;
  const shortTally = textOr('ui.books:vg_dk_short', rawTally, { n: activeCount });
  const tallyText = textOr('ui.books:vg_dk_tally', rawTally, { n: activeCount });

  const onFilter =
    input.onFilter ??
    ((f: SkyDockFilter) => {
      setSkyDockFilter(f);
    });

  const onSelectDock =
    input.onSelectDock ??
    ((id: SkyDockId) => {
      selectSkyDock(id);
    });

  return {
    filter,
    all,
    entries,
    activeCount,
    totalCount,
    shortTally,
    tallyText,
    selectedDockId,
    onFilter,
    onSelectDock,
  };
}

/** Build the pure 4-wave Blade-Wave Techniques Grimoire view-model. */
export function bladeWavesModel(input: BladeWavesInput = {}): BladeWavesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: WaveElementFilter =
    input.elementFilter !== undefined
      ? (normalizeWaveElementFilter(input.elementFilter) ?? DEFAULT_WAVE_FILTER)
      : storeWaveFilter;
  const selectedWaveId: BladeWaveId | null =
    input.selectedWaveId !== undefined
      ? normalizeBladeWaveId(input.selectedWaveId)
      : storeSelectedWaveId;

  const explicitWaves = collectMasteredWaves(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly BladeWaveEntryModel[] = BLADE_WAVE_SPECS.map((spec) => {
    const mastered = isBladeWaveMastered(spec, flags, explicitWaves);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedWaveId;

    return {
      id: spec.id,
      element: spec.element,
      name: textOr('ui.books:vg_wv_n.' + spec.id, titleWords(spec.id)),
      speedMps: spec.speedMps,
      speedText: textOr('ui.books:vg_wv_spd', `${spec.speedMps}${SPEED_UNIT}`, {
        v: spec.speedMps,
      }),
      spanM: spec.spanM,
      spanText: textOr('ui.books:vg_wv_span', `${spec.spanM}${METER_UNIT}`, {
        m: spec.spanM,
      }),
      arcSummary: textOr('ui.books:vg_wv_a.' + spec.id, titleWords(spec.arcToken)),
      counterCue: textOr('ui.books:vg_wv_c.' + spec.id, titleWords(spec.counterToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly BladeWaveEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = BLADE_WAVE_SPECS.length;
  const tallyText = textOr('ui.books:vg_wv_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: WaveElementFilter) => {
      setWaveElementFilter(el);
    });

  const onSelectWave =
    input.onSelectWave ??
    ((id: BladeWaveId) => {
      selectBladeWave(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedWaveId,
    onElementFilter,
    onSelectWave,
  };
}
