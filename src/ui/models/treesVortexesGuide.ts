// Pure view-models and reactive module store for the Celestial Lantern-Trees (4 sculpted
// solar/glacial/tempest/nightlord star-trees with bloomed/slumbering progress, grove labels,
// aura radii, filter tabs, and inspection focus) and the Elemental Gravity-Vortex Arts Codex
// (4 elemental gravity-vortex arts with element filters, vortex radii, pull tags, well/effect
// summaries, mastery detection, and selection). Zero DOM or Three.js dependencies. All display
// copy resolves via tx(...) with token fallbacks.
import { type Slots, hasText, tx } from '../../core/text';
import type { Colour } from '../kit/palette';

export const LANTERN_TREE_IDS = [
  'solar_sunbough_tree',
  'glacial_frostwillow_tree',
  'tempest_galebanyan_tree',
  'nightlord_ashyew_tree',
] as const;
export type LanternTreeKind = (typeof LANTERN_TREE_IDS)[number];
export type LanternTreeId = LanternTreeKind;

export const TREE_FILTERS = ['all', 'bloomed', 'slumbering'] as const;
export type TreeFilter = (typeof TREE_FILTERS)[number];

export const CELESTIAL_VORTEX_IDS = [
  'solar_corona_maelstrom',
  'glacial_blizzard_gyre',
  'tempest_cyclone_eye',
  'nightlord_event_horizon',
] as const;
export type CelestialVortexKind = (typeof CELESTIAL_VORTEX_IDS)[number];
export type CelestialVortexId = CelestialVortexKind;

export const VORTEX_ELEMENT_FILTERS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type VortexElementFilter = (typeof VORTEX_ELEMENT_FILTERS)[number];

export type VortexElement = 'solar' | 'frost' | 'storm' | 'void';

export interface LanternTreeEntryModel {
  readonly id: LanternTreeKind;
  readonly name: string;
  readonly groveLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly bloomed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface LanternTreesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly dim?: number;
  readonly bloomedIds?: readonly string[] | ReadonlySet<string> | null;
  readonly filter
    ?: TreeFilter;
  readonly selectedTreeId?: LanternTreeKind | null;
  readonly onFilter?: (f: TreeFilter) => void;
  readonly onSelectTree?: (id: LanternTreeKind) => void;
}

export interface LanternTreesModel {
  readonly filter
    : TreeFilter;
  readonly all: readonly LanternTreeEntryModel[];
  readonly entries: readonly LanternTreeEntryModel[];
  readonly bloomedCount: number;
  readonly totalCount: number;
  readonly shortTally: string;
  readonly tallyText: string;
  readonly selectedTreeId: LanternTreeKind | null;
  readonly onFilter: (f: TreeFilter) => void;
  readonly onSelectTree: (id: LanternTreeKind) => void;
}

export interface CelestialVortexEntryModel {
  readonly id: CelestialVortexKind;
  readonly element: VortexElement;
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly pullTag: string;
  readonly wellSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface CelestialVortexesInput {
  readonly flags?: ReadonlySet<string> | null;
  readonly masteredIds?: readonly string[] | ReadonlySet<string> | null;
  readonly elementFilter?: VortexElementFilter;
  readonly selectedVortexId?: CelestialVortexKind | null;
  readonly onElementFilter?: (el: VortexElementFilter) => void;
  readonly onSelectVortex?: (id: CelestialVortexKind) => void;
}

export interface CelestialVortexesModel {
  readonly elementFilter: VortexElementFilter;
  readonly all: readonly CelestialVortexEntryModel[];
  readonly entries: readonly CelestialVortexEntryModel[];
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tallyText: string;
  readonly selectedVortexId: CelestialVortexKind | null;
  readonly onElementFilter: (el: VortexElementFilter) => void;
  readonly onSelectVortex: (id: CelestialVortexKind) => void;
}

export interface TreesVortexesStoreState {
  readonly treeFilter: TreeFilter;
  readonly selectedTreeId: LanternTreeKind | null;
  readonly vortexFilter: VortexElementFilter;
  readonly selectedVortexId: CelestialVortexKind | null;
}

interface LanternTreeSpec {
  readonly id: LanternTreeKind;
  readonly auraRadiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly groveToken: string;
  readonly auraToken: string;
  readonly bloomedFlags: readonly string[];
}

interface CelestialVortexSpec {
  readonly id: CelestialVortexKind;
  readonly element: VortexElement;
  readonly radiusM: number;
  readonly accent: Colour;
  readonly nameToken: string;
  readonly tagToken: string;
  readonly wellToken: string;
  readonly effectToken: string;
  readonly masteredFlags: readonly string[];
}

const LANTERN_TREE_SPECS: readonly LanternTreeSpec[] = [
  {
    id: 'solar_sunbough_tree',
    auraRadiusM: 20,
    accent: 'ember.hi',
    nameToken: 'sunbough_tree',
    groveToken: 'dawn_grove',
    auraToken: 'sun-bloom_vigor_aura',
    bloomedFlags: [
      'tree:solar_sunbough_tree',
      'lantern_tree:solar_sunbough_tree',
      'star_tree:solar_sunbough_tree',
      'tree_bloomed:solar_sunbough_tree',
      'tree_solar_sunbough_tree',
      'lantern_tree_solar_sunbough_tree',
      'lantern_tree_dawn',
      'lantern_tree_solar',
      'lantern_tree_sunbough',
      'solar_sunbough_tree',
      'dim:1',
      'town_tier_4',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_frostwillow_tree',
    auraRadiusM: 18,
    accent: 'cyan.lt',
    nameToken: 'frostwillow',
    groveToken: 'frost_glade',
    auraToken: 'rime-sap_clarity_aura',
    bloomedFlags: [
      'tree:glacial_frostwillow_tree',
      'lantern_tree:glacial_frostwillow_tree',
      'star_tree:glacial_frostwillow_tree',
      'tree_bloomed:glacial_frostwillow_tree',
      'tree_glacial_frostwillow_tree',
      'lantern_tree_glacial_frostwillow_tree',
      'lantern_tree_glacial',
      'lantern_tree_frost',
      'lantern_tree_frostwillow',
      'lantern_tree_willow',
      'glacial_frostwillow_tree',
      'dim:2',
      'town_tier_4',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_galebanyan_tree',
    auraRadiusM: 22,
    accent: 'arm.lt',
    nameToken: 'galebanyan',
    groveToken: 'sky_orchard',
    auraToken: 'gale-leaf_haste_aura',
    bloomedFlags: [
      'tree:tempest_galebanyan_tree',
      'lantern_tree:tempest_galebanyan_tree',
      'star_tree:tempest_galebanyan_tree',
      'tree_bloomed:tempest_galebanyan_tree',
      'tree_tempest_galebanyan_tree',
      'lantern_tree_tempest_galebanyan_tree',
      'lantern_tree_tempest',
      'lantern_tree_storm',
      'lantern_tree_galebanyan',
      'lantern_tree_banyan',
      'tempest_galebanyan_tree',
      'dim:2',
      'town_tier_4',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_ashyew_tree',
    auraRadiusM: 24,
    accent: 'violet.lt',
    nameToken: 'ashyew_tree',
    groveToken: 'dusk_hollow',
    auraToken: 'dusk-root_focus_aura',
    bloomedFlags: [
      'tree:nightlord_ashyew_tree',
      'lantern_tree:nightlord_ashyew_tree',
      'star_tree:nightlord_ashyew_tree',
      'tree_bloomed:nightlord_ashyew_tree',
      'tree_nightlord_ashyew_tree',
      'lantern_tree_nightlord_ashyew_tree',
      'lantern_tree_nightlord',
      'lantern_tree_void',
      'lantern_tree_ashyew',
      'lantern_tree_yew',
      'lantern_tree_dusk',
      'nightlord_ashyew_tree',
      'dim:3',
      'town_tier_4',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const CELESTIAL_VORTEX_SPECS: readonly CelestialVortexSpec[] = [
  {
    id: 'solar_corona_maelstrom',
    element: 'solar',
    radiusM: 7,
    accent: 'ember.hi',
    nameToken: 'corona_maelstrom',
    tagToken: 'solar_pull',
    wellToken: 'sun-flare_well',
    effectToken: 'solar_pull_burn__collapse',
    masteredFlags: [
      'vortex:solar_corona_maelstrom',
      'gravity_vortex:solar_corona_maelstrom',
      'celestial_vortex:solar_corona_maelstrom',
      'vortex_mastered:solar_corona_maelstrom',
      'vortex_solar_corona_maelstrom',
      'celestial_vortex_solar_corona_maelstrom',
      'celestial_vortex_solar',
      'celestial_vortex_corona',
      'celestial_vortex_maelstrom',
      'solar_corona_maelstrom',
      'boss_ignis',
      'boss_ignis_solar_forge',
      'boss_solar_forge',
      'boss_luminarch',
      'b_luminarch',
      'domain_solar_cleared',
    ],
  },
  {
    id: 'glacial_blizzard_gyre',
    element: 'frost',
    radiusM: 6.5,
    accent: 'cyan.lt',
    nameToken: 'blizzard_gyre',
    tagToken: 'frost_pull',
    wellToken: 'frost-vortex_pull',
    effectToken: 'cryo_gyre_snare__frost_slow',
    masteredFlags: [
      'vortex:glacial_blizzard_gyre',
      'gravity_vortex:glacial_blizzard_gyre',
      'celestial_vortex:glacial_blizzard_gyre',
      'vortex_mastered:glacial_blizzard_gyre',
      'vortex_glacial_blizzard_gyre',
      'celestial_vortex_glacial_blizzard_gyre',
      'celestial_vortex_frost',
      'celestial_vortex_glacial',
      'celestial_vortex_blizzard',
      'celestial_vortex_gyre',
      'glacial_blizzard_gyre',
      'boss_glacies',
      'boss_glacies_frost_crown',
      'boss_frost_crown',
      'b_glacies',
      'domain_frost_cleared',
    ],
  },
  {
    id: 'tempest_cyclone_eye',
    element: 'storm',
    radiusM: 8,
    accent: 'arm.lt',
    nameToken: 'cyclone_eye',
    tagToken: 'storm_pull',
    wellToken: 'storm-tempest_eye',
    effectToken: 'updraft_vortex__shock_spin',
    masteredFlags: [
      'vortex:tempest_cyclone_eye',
      'gravity_vortex:tempest_cyclone_eye',
      'celestial_vortex:tempest_cyclone_eye',
      'vortex_mastered:tempest_cyclone_eye',
      'vortex_tempest_cyclone_eye',
      'celestial_vortex_tempest_cyclone_eye',
      'celestial_vortex_storm',
      'celestial_vortex_tempest',
      'celestial_vortex_cyclone',
      'tempest_cyclone_eye',
      'boss_tempest',
      'boss_vajra',
      'boss_vajra_jimut',
      'b_tempest',
      'domain_storm_cleared',
    ],
  },
  {
    id: 'nightlord_event_horizon',
    element: 'void',
    radiusM: 8.5,
    accent: 'violet.lt',
    nameToken: 'event_horizon',
    tagToken: 'void_pull',
    wellToken: 'abyss_singularity',
    effectToken: 'gravity_crush__poise_drain',
    masteredFlags: [
      'vortex:nightlord_event_horizon',
      'gravity_vortex:nightlord_event_horizon',
      'celestial_vortex:nightlord_event_horizon',
      'vortex_mastered:nightlord_event_horizon',
      'vortex_nightlord_event_horizon',
      'celestial_vortex_nightlord_event_horizon',
      'celestial_vortex_void',
      'celestial_vortex_nightlord',
      'celestial_vortex_horizon',
      'celestial_vortex_singularity',
      'nightlord_event_horizon',
      'boss_kalanasa',
      'boss_nightlord',
      'b_kalanasa',
      'kalanasa_slain',
      'domain_void_cleared',
    ],
  },
] as const;

const EMPTY_FLAGS: ReadonlySet<string> = new Set();
const LANTERN_TREE_FLAG_PREFIXES = [
  'tree_bloomed:',
  'tree_lit:',
  'lantern_tree:',
  'lantern_tree_',
  'star_tree:',
  'star_tree_',
  'bloomed_tree:',
  'tree:',
  'tree_',
  'grove:',
  'halcyon:',
] as const;
const CELESTIAL_VORTEX_FLAG_PREFIXES = [
  'vortex_mastered:',
  'celestial_vortex:',
  'celestial_vortex_',
  'gravity_vortex:',
  'gravity_vortex_',
  'vortex_art:',
  'vortex_art_',
  'vortex:',
  'vortex_',
  'gyre:',
  'halcyon:',
] as const;
const METER_UNIT = 'm';

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function phraseWords(token: string): string {
  const parts = token.split('__').map((part) => part.split('_').join(' '));
  return capWord(parts.join(', '));
}

function t(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function normalizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/** Normalize canonical and alias celestial lantern-tree IDs into a `LanternTreeKind` (or `null`). */
export function normalizeLanternTreeId(
  raw: string | null | undefined,
): LanternTreeKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_sunbough_tree':
    case 'solar_sunbough':
    case 'sunbough_tree':
    case 'sunbough':
    case 'solar_tree':
    case 'dawn_tree':
    case 'sun_tree':
    case 'dawn_grove':
    case 'grove':
    case 'dawn':
    case 'solar':
    case 'sun':
    case 'sunfire':
    case 'ignis':
    case 'luminarch':
      return 'solar_sunbough_tree';
    case 'glacial_frostwillow_tree':
    case 'glacial_frostwillow':
    case 'frostwillow_tree':
    case 'frostwillow':
    case 'willow':
    case 'glacial_tree':
    case 'frost_tree':
    case 'frost_glade':
    case 'glade':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_frostwillow_tree';
    case 'tempest_galebanyan_tree':
    case 'tempest_galebanyan':
    case 'galebanyan_tree':
    case 'galebanyan':
    case 'banyan':
    case 'tempest_tree':
    case 'storm_tree':
    case 'sky_orchard':
    case 'orchard':
    case 'gale':
    case 'sky':
    case 'tempest':
    case 'storm':
    case 'wind':
    case 'lightning':
    case 'vajra':
      return 'tempest_galebanyan_tree';
    case 'nightlord_ashyew_tree':
    case 'nightlord_ashyew':
    case 'ashyew_tree':
    case 'ashyew':
    case 'yew':
    case 'nightlord_tree':
    case 'void_tree':
    case 'dusk_tree':
    case 'dusk_hollow':
    case 'hollow':
    case 'dusk':
    case 'nightlord':
    case 'void':
    case 'eclipse':
    case 'kalanasa':
      return 'nightlord_ashyew_tree';
    default:
      return null;
  }
}

/** Normalize canonical and alias lantern-tree filter tokens into a `TreeFilter` (or `null`). */
export function normalizeTreeFilter(raw: string | null | undefined): TreeFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'bloomed':
    case 'bloom':
    case 'awake':
    case 'active':
    case 'open':
    case 'lit':
    case 'ready':
    case 'built':
    case 'radiant':
      return 'bloomed';
    case 'slumbering':
    case 'slumber':
    case 'dormant':
    case 'asleep':
    case 'unlit':
    case 'locked':
    case 'inactive':
    case 'stilled':
    case 'cold':
    case 'dark':
    case 'dimmed':
    case 'quiet':
    case 'idle':
    case 'sealed':
    case 'pending':
      return 'slumbering';
    default:
      return null;
  }
}

/** Normalize canonical and alias elemental gravity-vortex combat art IDs into a `CelestialVortexKind` (or `null`). */
export function normalizeCelestialVortexId(
  raw: string | null | undefined,
): CelestialVortexKind | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'solar_corona_maelstrom':
    case 'solar_corona':
    case 'corona_maelstrom':
    case 'maelstrom':
    case 'corona':
    case 'solar_vortex':
    case 'sun_flare_well':
    case 'sun_well':
    case 'solar_pull':
    case 'solar':
    case 'dawn':
    case 'sun':
    case 'ignis':
    case 'luminarch':
      return 'solar_corona_maelstrom';
    case 'glacial_blizzard_gyre':
    case 'glacial_blizzard':
    case 'blizzard_gyre':
    case 'blizzard':
    case 'gyre':
    case 'glacial_vortex':
    case 'frost_vortex':
    case 'frost_vortex_pull':
    case 'frost_pull':
    case 'glacial':
    case 'frost':
    case 'ice':
    case 'cryo':
    case 'rime':
    case 'glacies':
      return 'glacial_blizzard_gyre';
    case 'tempest_cyclone_eye':
    case 'tempest_cyclone':
    case 'cyclone_eye':
    case 'cyclone':
    case 'tempest_vortex':
    case 'storm_vortex':
    case 'storm_tempest_eye':
    case 'storm_pull':
    case 'tempest':
    case 'storm':
    case 'gale':
    case 'wind':
    case 'thunder':
    case 'lightning':
    case 'vajra':
      return 'tempest_cyclone_eye';
    case 'nightlord_event_horizon':
    case 'event_horizon':
    case 'horizon':
    case 'singularity':
    case 'abyss_singularity':
    case 'nightlord_vortex':
    case 'void_vortex':
    case 'void_pull':
    case 'nightlord':
    case 'void':
    case 'abyss':
    case 'abyssal':
    case 'eclipse':
    case 'dusk':
    case 'kalanasa':
      return 'nightlord_event_horizon';
    default:
      return null;
  }
}

/** Normalize canonical and alias gravity-vortex element filter tokens into a `VortexElementFilter` (or `null`). */
export function normalizeVortexElementFilter(
  raw: string | null | undefined,
): VortexElementFilter | null {
  const token = normalizeToken(raw);
  if (!token) return null;
  switch (token) {
    case 'all':
    case 'any':
      return 'all';
    case 'solar':
    case 'fire':
    case 'dawn':
    case 'ember':
    case 'sun':
    case 'corona':
    case 'maelstrom':
    case 'radiant':
      return 'solar';
    case 'frost':
    case 'ice':
    case 'glacial':
    case 'cryo':
    case 'rime':
    case 'blizzard':
    case 'gyre':
      return 'frost';
    case 'storm':
    case 'tempest':
    case 'gale':
    case 'cyclone':
    case 'thunder':
    case 'wind':
    case 'lightning':
      return 'storm';
    case 'void':
    case 'nightlord':
    case 'night':
    case 'abyssal':
    case 'abyss':
    case 'singularity':
    case 'horizon':
    case 'dusk':
    case 'eclipse':
    case 'shadow':
      return 'void';
    default:
      return null;
  }
}

function collectBloomedTrees(
  bloomedIds: LanternTreesInput['bloomedIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<LanternTreeKind> {
  const result = new Set<LanternTreeKind>();
  if (bloomedIds) {
    for (const raw of bloomedIds) {
      const id = normalizeLanternTreeId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('halcyon:all') || flags.has('tree:all')) {
    for (const id of LANTERN_TREE_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of LANTERN_TREE_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of LANTERN_TREE_IDS) result.add(id);
      } else {
        const id = normalizeLanternTreeId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isLanternTreeBloomed(
  spec: LanternTreeSpec,
  flags: ReadonlySet<string>,
  explicitTrees: ReadonlySet<LanternTreeKind>,
): boolean {
  if (explicitTrees.has(spec.id)) return true;
  for (const f of spec.bloomedFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

function collectMasteredVortexes(
  masteredIds: CelestialVortexesInput['masteredIds'],
  flags: ReadonlySet<string>,
): ReadonlySet<CelestialVortexKind> {
  const result = new Set<CelestialVortexKind>();
  if (masteredIds) {
    for (const raw of masteredIds) {
      const id = normalizeCelestialVortexId(raw);
      if (id) result.add(id);
    }
  }
  if (flags.has('halcyon:all') || flags.has('vortex:all') || flags.has('gravity_vortex:all')) {
    for (const id of CELESTIAL_VORTEX_IDS) result.add(id);
  }
  for (const f of flags) {
    for (const prefix of CELESTIAL_VORTEX_FLAG_PREFIXES) {
      if (!f.startsWith(prefix)) continue;
      const tail = f.slice(prefix.length).trim().toLowerCase();
      if (tail === 'all') {
        for (const id of CELESTIAL_VORTEX_IDS) result.add(id);
      } else {
        const id = normalizeCelestialVortexId(tail);
        if (id) result.add(id);
      }
      break;
    }
  }
  return result;
}

function isCelestialVortexMastered(
  spec: CelestialVortexSpec,
  flags: ReadonlySet<string>,
  explicitVortexes: ReadonlySet<CelestialVortexKind>,
): boolean {
  if (explicitVortexes.has(spec.id)) return true;
  for (const f of spec.masteredFlags) {
    if (flags.has(f)) return true;
  }
  return false;
}

// ---- Pure Reactive Module Store ----

const DEFAULT_TREE_FILTER: TreeFilter = 'all';
const DEFAULT_SELECTED_TREE_ID: LanternTreeKind | null = null;
const DEFAULT_VORTEX_FILTER: VortexElementFilter = 'all';
const DEFAULT_SELECTED_VORTEX_ID: CelestialVortexKind | null = null;

let storeTreeFilter: TreeFilter = DEFAULT_TREE_FILTER;
let storeSelectedTreeId: LanternTreeKind | null = DEFAULT_SELECTED_TREE_ID;
let storeVortexFilter: VortexElementFilter = DEFAULT_VORTEX_FILTER;
let storeSelectedVortexId: CelestialVortexKind | null = DEFAULT_SELECTED_VORTEX_ID;
let treesVortexesRev = 0;

/** Snapshot of the current module-level Celestial Lantern-Trees & Elemental Gravity-Vortex Arts store state. */
export function getTreesVortexesState(): TreesVortexesStoreState {
  return {
    treeFilter: storeTreeFilter,
    selectedTreeId: storeSelectedTreeId,
    vortexFilter: storeVortexFilter,
    selectedVortexId: storeSelectedVortexId,
  };
}

/** Update the active lantern-tree bloomed/slumbering filter in the module store. */
export function setTreeFilter(f: TreeFilter): void {
  const normalized = normalizeTreeFilter(f);
  if (!normalized || storeTreeFilter === normalized) return;
  storeTreeFilter = normalized;
  treesVortexesRev++;
}

/** Select a celestial lantern-tree in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectLanternTree(id: LanternTreeKind | null): void {
  if (id === null) {
    if (storeSelectedTreeId === null) return;
    storeSelectedTreeId = null;
    treesVortexesRev++;
    return;
  }
  const normalized = normalizeLanternTreeId(id);
  if (!normalized) return;
  storeSelectedTreeId = storeSelectedTreeId === normalized ? null : normalized;
  treesVortexesRev++;
}

/** Update the active gravity-vortex element filter in the module store. */
export function setVortexFilter(el: VortexElementFilter): void {
  const normalized = normalizeVortexElementFilter(el);
  if (!normalized || storeVortexFilter === normalized) return;
  storeVortexFilter = normalized;
  treesVortexesRev++;
}

/** Select an elemental gravity-vortex combat art in the module store (toggles off if already selected, or pass `null` to clear). */
export function selectCelestialVortex(id: CelestialVortexKind | null): void {
  if (id === null) {
    if (storeSelectedVortexId === null) return;
    storeSelectedVortexId = null;
    treesVortexesRev++;
    return;
  }
  const normalized = normalizeCelestialVortexId(id);
  if (!normalized) return;
  storeSelectedVortexId = storeSelectedVortexId === normalized ? null : normalized;
  treesVortexesRev++;
}

/** Reset the Celestial Lantern-Trees & Elemental Gravity-Vortex Arts module store back to initial defaults. */
export function resetTreesVortexesState(): void {
  const changed =
    storeTreeFilter !== DEFAULT_TREE_FILTER ||
    storeSelectedTreeId !== DEFAULT_SELECTED_TREE_ID ||
    storeVortexFilter !== DEFAULT_VORTEX_FILTER ||
    storeSelectedVortexId !== DEFAULT_SELECTED_VORTEX_ID;
  storeTreeFilter = DEFAULT_TREE_FILTER;
  storeSelectedTreeId = DEFAULT_SELECTED_TREE_ID;
  storeVortexFilter = DEFAULT_VORTEX_FILTER;
  storeSelectedVortexId = DEFAULT_SELECTED_VORTEX_ID;
  if (changed) treesVortexesRev++;
}

/** Monotonic revision counter bumped whenever tree filter, tree selection, vortex filter, or vortex selection changes. */
export function getTreesVortexesRev(): number {
  return treesVortexesRev;
}

// ---- Pure View-Model Builders ----

/** Build the pure 4-tree Celestial Lantern-Trees view-model. */
export function lanternTreesModel(
  input: LanternTreesInput = {},
): LanternTreesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const activeFilter: TreeFilter =
    input.filter !== undefined
      ? (normalizeTreeFilter(input.filter) ?? DEFAULT_TREE_FILTER)
      : storeTreeFilter;
  const filter = activeFilter;
  const selectedTreeId: LanternTreeKind | null =
    input.selectedTreeId !== undefined
      ? normalizeLanternTreeId(input.selectedTreeId)
      : storeSelectedTreeId;

  const explicitTrees = collectBloomedTrees(input.bloomedIds, flags);

  const bloomedWord = t('ui.books:hl_tr_bloom', capWord('bloomed'));
  const slumberWord = t('ui.books:hl_tr_slum', capWord('slumber'));
  const selectedWord = t('ui.books:hl_tr_sel', capWord('focused'));
  const pickWord = t('ui.books:hl_tr_pick', capWord('select'));

  let bloomedCount = 0;

  const all: readonly LanternTreeEntryModel[] = LANTERN_TREE_SPECS.map((spec) => {
    const bloomed = isLanternTreeBloomed(spec, flags, explicitTrees);
    if (bloomed) bloomedCount++;
    const selected = spec.id === selectedTreeId;

    return {
      id: spec.id,
      name: t('ui.books:hl_tr_n.' + spec.id, titleWords(spec.nameToken)),
      groveLabel: t('ui.books:hl_tr_g.' + spec.id, titleWords(spec.groveToken)),
      auraRadiusM: spec.auraRadiusM,
      auraText: t('ui.books:hl_tr_rad', `${spec.auraRadiusM}${METER_UNIT}`, {
        m: spec.auraRadiusM,
      }),
      auraSummary: t('ui.books:hl_tr_a.' + spec.id, phraseWords(spec.auraToken)),
      bloomed,
      statusLabel: bloomed ? bloomedWord : slumberWord,
      selected,
      actionLabel: selected ? selectedWord : pickWord,
      accent: spec.accent,
    };
  });

  const entries: readonly LanternTreeEntryModel[] =
    filter === 'all'
      ? all
      : filter === 'bloomed'
        ? all.filter((entry) => entry.bloomed)
        : all.filter((entry) => !entry.bloomed);

  const totalCount = LANTERN_TREE_SPECS.length;
  const rawTally = `${bloomedCount}/${totalCount}`;
  const shortTally = t('ui.books:hl_tr_short', rawTally, { n: bloomedCount });
  const tallyText = t('ui.books:hl_tr_tally', rawTally, { n: bloomedCount });

  const onFilter =
    input.onFilter ??
    ((f: TreeFilter) => {
      setTreeFilter(f);
    });

  const onSelectTree =
    input.onSelectTree ??
    ((id: LanternTreeKind) => {
      selectLanternTree(id);
    });

  return {
    filter,
    all,
    entries,
    bloomedCount,
    totalCount,
    shortTally,
    tallyText,
    selectedTreeId,
    onFilter,
    onSelectTree,
  };
}

/** Build the pure 4-vortex Elemental Gravity-Vortex Arts Codex view-model. */
export function celestialVortexesModel(
  input: CelestialVortexesInput = {},
): CelestialVortexesModel {
  const flags = input.flags ?? EMPTY_FLAGS;
  const elementFilter: VortexElementFilter =
    input.elementFilter !== undefined
      ? (normalizeVortexElementFilter(input.elementFilter) ?? DEFAULT_VORTEX_FILTER)
      : storeVortexFilter;
  const selectedVortexId: CelestialVortexKind | null =
    input.selectedVortexId !== undefined
      ? normalizeCelestialVortexId(input.selectedVortexId)
      : storeSelectedVortexId;

  const explicitVortexes = collectMasteredVortexes(input.masteredIds, flags);

  let masteredCount = 0;

  const all: readonly CelestialVortexEntryModel[] = CELESTIAL_VORTEX_SPECS.map((spec) => {
    const mastered = isCelestialVortexMastered(spec, flags, explicitVortexes);
    if (mastered) masteredCount++;
    const selected = spec.id === selectedVortexId;

    return {
      id: spec.id,
      element: spec.element,
      name: t('ui.books:hl_vx_n.' + spec.id, titleWords(spec.nameToken)),
      radiusM: spec.radiusM,
      radiusText: t('ui.books:hl_vx_rad', `${spec.radiusM}${METER_UNIT}`, {
        m: String(spec.radiusM),
      }),
      pullTag: t('ui.books:hl_vx_t.' + spec.id, titleWords(spec.tagToken)),
      wellSummary: t('ui.books:hl_vx_w.' + spec.id, phraseWords(spec.wellToken)),
      effectSummary: t('ui.books:hl_vx_e.' + spec.id, phraseWords(spec.effectToken)),
      mastered,
      selected,
      accent: spec.accent,
    };
  });

  const entries: readonly CelestialVortexEntryModel[] =
    elementFilter === 'all'
      ? all
      : all.filter((entry) => entry.element === elementFilter);

  const totalCount = CELESTIAL_VORTEX_SPECS.length;
  const tallyText = t('ui.books:hl_vx_tally', `${masteredCount}/${totalCount}`, {
    n: masteredCount,
  });

  const onElementFilter =
    input.onElementFilter ??
    ((el: VortexElementFilter) => {
      setVortexFilter(el);
    });

  const onSelectVortex =
    input.onSelectVortex ??
    ((id: CelestialVortexKind) => {
      selectCelestialVortex(id);
    });

  return {
    elementFilter,
    all,
    entries,
    masteredCount,
    totalCount,
    tallyText,
    selectedVortexId,
    onElementFilter,
    onSelectVortex,
  };
}
