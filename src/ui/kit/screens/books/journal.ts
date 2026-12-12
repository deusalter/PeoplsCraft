// The journal (section 6, Journal; docs/ui/WIRING.md 3.1, 3.2): one book shared by the crew, with tabs for the Guide,
// Awakening Compendium, what is asked (with Living Town Bounty Board), standing and the crew. The view carries every
// word; the screen only lays it out.
import { head as paintHead } from '../../parts/plates';
import { AWAY_HEADS, HEADS, HEAD_SIZE } from '../../art/heads';
import type { SilhouetteName } from '../../art/silhouettes';
import { measure } from '../../font/measure';
import { balanced, box, cut, wrap } from '../../font/wrap';
import type { KeyEv, Node, Screen } from '../../node';
import type { Colour } from '../../palette';
import type { Surface } from '../../surface';
import { type Section, BOOK_H, BOOK_TABS, BOOK_W, PAGE_BOTTOM, PAGE_TEXT, book, pageHeading, pageRow } from '../../parts/book';
import { button } from '../../parts/button';
import { channel, segmentEdges } from '../../parts/gauges';
import { CHECK, paintSlot } from '../../parts/slot';
import { pixmap } from '../../pixmap';
import { centred } from '../../scale';
import { firstFocus, inkLine, para, whereLine } from '../books-common';
import { FIGURE_SIZE, type Part as BodyPart, type Tones, figure, floor } from '../play/figure';
import { frameWell } from '../../parts/well';
import {
  AWAKENING_LIST_VISIBLE,
  AWAKENING_SPREADS,
  type AwakeningCompendiumView,
  awakeningIsScrolled,
  awakeningPages,
  awakeningRowCount,
} from './awakening';
import {
  RECIPE_GUIDE_CATEGORIES,
  RECIPE_LIST_VISIBLE,
  type RecipeCodexView,
  recipeCodexPages,
  smallPill,
} from './recipes';
import {
  BESTIARY_FILTER_KEYS,
  BESTIARY_LIST_VISIBLE,
  type BestiaryView,
  bestiaryPages,
} from './bestiary';
import {
  ENCOUNTER_FILTER_KEYS,
  ENCOUNTER_LIST_VISIBLE,
  type EncounterGuideView,
  encounterGuidePages,
} from './encounters';
import {
  BRIEFING_EVENT_KEYS,
  CRUCIBLE_MOD_KEYS,
  CRUCIBLE_TIER_KEYS,
  type CrucibleBriefingSpreadView,
  crucibleBriefingPages,
} from './crucible';
import {
  type LoadoutSpreadView,
  loadoutPages,
} from './loadout';
import {
  BUILD_ARCHETYPE_KEYS,
  type BuildPresetsSpreadView,
  buildPresetsPages,
} from './builds';
import {
  FORGE_RANK_KEYS,
  FORGE_SLOT_KEYS,
  type ForgePlannerSpreadView,
  forgePlannerPages,
} from './forgePlanner';
import {
  MILESTONE_GROUP_KEYS,
  MILESTONE_LIST_VISIBLE,
  type MilestonesSpreadView,
  milestonesPages,
} from './milestones';
import {
  LORE_CATEGORY_KEYS,
  LORE_LIST_VISIBLE,
  type LoreCodexView,
  loreCodexPages,
} from './lore';
import {
  ATLAS_GROUP_KEYS,
  ATLAS_LIST_VISIBLE,
  type AtlasSpreadView,
  atlasPages,
} from './atlas';
import {
  TOWN_GROUP_KEYS,
  TOWN_LIST_VISIBLE,
  type TownRosterSpreadView,
  townRosterPages,
} from './town';
import {
  JUKEBOX_LIST_VISIBLE,
  JUKEBOX_REALM_KEYS,
  type JukeboxPhotoView,
  jukeboxPhotoPages,
} from './jukebox';
import {
  type ShrinesPortalsSpreadView,
  WAYSHRINE_KEYS,
  shrinesPortalsPages,
} from './shrines';
import {
  MARKET_STALL_KEYS,
  RELIQUARY_CATEGORY_KEYS,
  RELIQUARY_LIST_VISIBLE,
  type MarketReliquarySpreadView,
  marketReliquaryPages,
} from './reliquary';
import {
  ECHO_SUMMON_KEYS,
  INFUSION_KEYS,
  type InfusionGrimoireSpreadView,
  infusionGrimoirePages,
} from './grimoire';
import {
  BIOME_RUIN_KEYS,
  DUNGEON_TRAP_KEYS,
  type ExpeditionsSpreadView,
  expeditionsPages,
} from './expeditions';
import {
  TREASURE_CACHE_KEYS,
  WARD_BARRIER_KEYS,
  type VaultsWardsSpreadView,
  vaultsWardsPages,
} from './vaults';
import {
  CAMP_FILTER_KEYS,
  CAMP_SHRINE_KEYS,
  ORBITAL_ART_KEYS,
  ORBITAL_FILTER_KEYS,
  type SanctumSpreadView,
  sanctumPages,
} from './sanctum';
import {
  ARC_TETHER_KEYS,
  TETHER_FILTER_KEYS,
  WORKSHOP_FILTER_KEYS,
  WORKSHOP_KEYS,
  type AtelierSpreadView,
  atelierFocusId,
  atelierPages,
  atelierRightFocusId,
} from './atelier';
import {
  ARSENAL_FILTER_KEYS,
  ARSENAL_FORM_KEYS,
  BOSS_TROPHY_KEYS,
  TROPHY_FILTER_KEYS,
  type ArmorySpreadView,
  armoryFocusId,
  armoryPages,
  armoryRightFocusId,
} from './armory';
import {
  DOMAIN_NOVA_KEYS,
  NOVA_FILTER_KEYS,
  WAYBEACON_FILTER_KEYS,
  WAYBEACON_KEYS,
  type HorizonSpreadView,
  horizonFocusId,
  horizonPages,
  horizonRightFocusId,
} from './horizon';
import {
  BLADE_WAVE_KEYS,
  SKY_DOCK_FILTER_KEYS,
  SKY_DOCK_KEYS,
  WAVE_FILTER_KEYS,
  type VanguardSpreadView,
  vanguardFocusId,
  vanguardPages,
  vanguardRightFocusId,
} from './vanguard';
import {
  CELESTIAL_SUMMON_KEYS,
  CITADEL_FILTER_KEYS,
  CITADEL_RELIC_KEYS,
  SUMMON_FILTER_KEYS,
  type ZenithSpreadView,
  zenithFocusId,
  zenithPages,
  zenithRightFocusId,
} from './zenith';
import {
  BRIDGE_FILTER_KEYS,
  SANCTUARY_BRIDGE_KEYS,
  SIGIL_FIELD_KEYS,
  SIGIL_FILTER_KEYS,
  type DominionSpreadView,
  dominionFocusId,
  dominionPages,
  dominionRightFocusId,
} from './dominion';
import {
  ASTRAL_OBSERVATORY_KEYS,
  METEOR_BARRAGE_KEYS,
  METEOR_FILTER_KEYS,
  OBSERVATORY_FILTER_KEYS,
  type FirmamentSpreadView,
  firmamentFocusId,
  firmamentPages,
  firmamentRightFocusId,
} from './firmament';
import {
  CITADEL_GATE_KEYS,
  GATE_FILTER_KEYS,
  RIFT_FILTER_KEYS,
  RIFT_TEAR_KEYS,
  type BastionSpreadView,
  bastionFocusId,
  bastionPages,
  bastionRightFocusId,
} from './bastion';
import {
  BURST_FILTER_KEYS,
  FOUNTAIN_FILTER_KEYS,
  PARRY_BURST_KEYS,
  SANCTUARY_FOUNTAIN_KEYS,
  type WellspringSpreadView,
  wellspringFocusId,
  wellspringPages,
  wellspringRightFocusId,
} from './wellspring';
import {
  ASTRAL_CHAIN_KEYS,
  CHAIN_FILTER_KEYS,
  CLOCK_TOWER_KEYS,
  TOWER_FILTER_KEYS,
  type ChronicleSpreadView,
  chronicleFocusId,
  chroniclePages,
  chronicleRightFocusId,
} from './chronicle';
import {
  EXECUTION_BURST_KEYS,
  EXECUTION_FILTER_KEYS,
  MONUMENT_FILTER_KEYS,
  WAR_MONUMENT_KEYS,
  type RequiemSpreadView,
  requiemFocusId,
  requiemPages,
  requiemRightFocusId,
} from './requiem';
import {
  PAVILION_FILTER_KEYS,
  PULSE_FILTER_KEYS,
  RESONANCE_PULSE_KEYS,
  SANCTUARY_PAVILION_KEYS,
  type SolsticeSpreadView,
  solsticeFocusId,
  solsticePages,
  solsticeRightFocusId,
} from './solstice';
import {
  CELESTIAL_SPIRE_KEYS,
  PHANTOM_SLASH_KEYS,
  SLASH_FILTER_KEYS,
  SPIRE_FILTER_KEYS,
  type VesperSpreadView,
  vesperFocusId,
  vesperPages,
  vesperRightFocusId,
} from './vesper';
import {
  AEGIS_DOME_KEYS,
  BRAZIER_FILTER_KEYS,
  DOME_FILTER_KEYS,
  SANCTUARY_BRAZIER_KEYS,
  type AegisSpreadView,
  aegisFocusId,
  aegisPages,
  aegisRightFocusId,
} from './aegis';
import {
  ARCHWAY_FILTER_KEYS,
  SANCTUARY_ARCHWAY_KEYS,
  STARFALL_VOLLEY_KEYS,
  VOLLEY_FILTER_KEYS,
  type BeaconSpreadView,
  beaconFocusId,
  beaconPages,
  beaconRightFocusId,
} from './beacon';
import {
  COVENANT_OBELISK_KEYS,
  NOVA_PILLAR_KEYS,
  OBELISK_FILTER_KEYS,
  PILLAR_FILTER_KEYS,
  type EclipseSpreadView,
  eclipseFocusId,
  eclipsePages,
  eclipseRightFocusId,
} from './eclipse';
import {
  CELESTIAL_VORTEX_KEYS,
  LANTERN_TREE_KEYS,
  TREE_FILTER_KEYS,
  VORTEX_FILTER_KEYS,
  type HalcyonSpreadView,
  halcyonFocusId,
  halcyonPages,
  halcyonRightFocusId,
} from './halcyon';
import {
  CAIRN_FILTER_KEYS,
  COMET_FALL_KEYS,
  COMET_FILTER_KEYS,
  REALM_CAIRN_KEYS,
  type SolariumSpreadView,
  solariumFocusId,
  solariumPages,
  solariumRightFocusId,
} from './solarium';
import {
  CELESTIAL_SUNDIAL_KEYS,
  RADIANT_SEAL_KEYS,
  SEAL_FILTER_KEYS,
  SUNDIAL_FILTER_KEYS,
  type MeridianSpreadView,
  meridianFocusId,
  meridianPages,
  meridianRightFocusId,
} from './meridian';
import {
  HALO_FILTER_KEYS,
  ORRERY_FILTER_KEYS,
  SANCTUARY_ORRERY_KEYS,
  SOVEREIGN_HALO_KEYS,
  type AstrolabeSpreadView,
  astrolabeFocusId,
  astrolabePages,
  astrolabeRightFocusId,
} from './astrolabe';
import {
  BEACON_FILTER_KEYS,
  BEAM_FILTER_KEYS,
  PRISMATIC_BEAM_KEYS,
  SANCTUARY_BEACON_KEYS,
  type PrismariumSpreadView,
  prismariumFocusId,
  prismariumPages,
  prismariumRightFocusId,
  prismariumSpread,
} from './prismarium';
import {
  GLYPH_CASCADE_KEYS,
  GLYPH_FILTER_KEYS,
  RELIQUARY_FILTER_KEYS,
  SANCTUARY_RELIQUARY_KEYS,
  type ReliquariumSpreadView,
  reliquariumFocusId,
  reliquariumPages,
  reliquariumRightFocusId,
  reliquariumSpread,
} from './reliquarium';

export type { AtlasSpreadView } from './atlas';
export type { AwakeningCompendiumView } from './awakening';
export type { BestiaryView } from './bestiary';
export { BRIEFING_EVENT_KEYS, CRUCIBLE_MOD_KEYS, CRUCIBLE_TIER_KEYS, crucibleBriefingPages } from './crucible';
export type { CrucibleBriefingSpreadView } from './crucible';
export type { EncounterGuideView } from './encounters';
export { JUKEBOX_LIST_VISIBLE, JUKEBOX_REALM_KEYS, jukeboxPhotoPages } from './jukebox';
export type { JukeboxPhotoView } from './jukebox';
export { REALM_PORTAL_KEYS, WAYSHRINE_KEYS, shrinesPortalsPages } from './shrines';
export type { ShrinesPortalsSpreadView } from './shrines';
export {
  MARKET_STALL_KEYS,
  RELIQUARY_CATEGORY_KEYS,
  RELIQUARY_LIST_VISIBLE,
  marketReliquaryPages,
} from './reliquary';
export type { MarketReliquarySpreadView } from './reliquary';
export { ECHO_SUMMON_KEYS, INFUSION_KEYS, infusionGrimoirePages } from './grimoire';
export type { InfusionGrimoireSpreadView } from './grimoire';
export { BIOME_RUIN_KEYS, DUNGEON_TRAP_KEYS, expeditionsPages } from './expeditions';
export type { ExpeditionsSpreadView } from './expeditions';
export { TREASURE_CACHE_KEYS, WARD_BARRIER_KEYS, vaultsWardsPages } from './vaults';
export type { VaultsWardsSpreadView } from './vaults';
export {
  CAMP_FILTER_KEYS,
  CAMP_SHRINE_KEYS,
  ORBITAL_ART_KEYS,
  ORBITAL_FILTER_KEYS,
  sanctumPages,
} from './sanctum';
export type { SanctumSpreadView } from './sanctum';
export {
  ARC_TETHER_KEYS,
  TETHER_FILTER_KEYS,
  WORKSHOP_FILTER_KEYS,
  WORKSHOP_KEYS,
  atelierFocusId,
  atelierPages,
  atelierRightFocusId,
} from './atelier';
export type { AtelierSpreadView } from './atelier';
export {
  ARSENAL_FILTER_KEYS,
  ARSENAL_FORM_KEYS,
  BOSS_TROPHY_KEYS,
  TROPHY_FILTER_KEYS,
  armoryFocusId,
  armoryPages,
  armoryRightFocusId,
} from './armory';
export type { ArmorySpreadView } from './armory';
export {
  DOMAIN_NOVA_KEYS,
  NOVA_FILTER_KEYS,
  WAYBEACON_FILTER_KEYS,
  WAYBEACON_KEYS,
  horizonFocusId,
  horizonPages,
  horizonRightFocusId,
} from './horizon';
export type { HorizonSpreadView } from './horizon';
export {
  BLADE_WAVE_KEYS,
  SKY_DOCK_FILTER_KEYS,
  SKY_DOCK_KEYS,
  WAVE_FILTER_KEYS,
  vanguardFocusId,
  vanguardPages,
  vanguardRightFocusId,
} from './vanguard';
export type { VanguardSpreadView } from './vanguard';
export {
  CELESTIAL_SUMMON_KEYS,
  CITADEL_FILTER_KEYS,
  CITADEL_RELIC_KEYS,
  SUMMON_FILTER_KEYS,
  zenithFocusId,
  zenithPages,
  zenithRightFocusId,
} from './zenith';
export type { ZenithSpreadView } from './zenith';
export {
  BRIDGE_FILTER_KEYS,
  SANCTUARY_BRIDGE_KEYS,
  SIGIL_FIELD_KEYS,
  SIGIL_FILTER_KEYS,
  dominionFocusId,
  dominionPages,
  dominionRightFocusId,
} from './dominion';
export type { DominionSpreadView } from './dominion';
export {
  ASTRAL_OBSERVATORY_KEYS,
  METEOR_BARRAGE_KEYS,
  METEOR_FILTER_KEYS,
  OBSERVATORY_FILTER_KEYS,
  firmamentFocusId,
  firmamentPages,
  firmamentRightFocusId,
} from './firmament';
export type { FirmamentSpreadView } from './firmament';
export {
  CITADEL_GATE_KEYS,
  GATE_FILTER_KEYS,
  RIFT_FILTER_KEYS,
  RIFT_TEAR_KEYS,
  bastionFocusId,
  bastionPages,
  bastionRightFocusId,
} from './bastion';
export type { BastionSpreadView } from './bastion';
export {
  BURST_FILTER_KEYS,
  FOUNTAIN_FILTER_KEYS,
  PARRY_BURST_KEYS,
  SANCTUARY_FOUNTAIN_KEYS,
  wellspringFocusId,
  wellspringPages,
  wellspringRightFocusId,
} from './wellspring';
export type { WellspringSpreadView } from './wellspring';
export {
  ASTRAL_CHAIN_KEYS,
  CHAIN_FILTER_KEYS,
  CLOCK_TOWER_KEYS,
  TOWER_FILTER_KEYS,
  chronicleFocusId,
  chroniclePages,
  chronicleRightFocusId,
} from './chronicle';
export type { ChronicleSpreadView } from './chronicle';
export {
  EXECUTION_BURST_KEYS,
  EXECUTION_FILTER_KEYS,
  MONUMENT_FILTER_KEYS,
  WAR_MONUMENT_KEYS,
  requiemFocusId,
  requiemPages,
  requiemRightFocusId,
} from './requiem';
export type { RequiemSpreadView } from './requiem';
export {
  PAVILION_FILTER_KEYS,
  PULSE_FILTER_KEYS,
  RESONANCE_PULSE_KEYS,
  SANCTUARY_PAVILION_KEYS,
  solsticeFocusId,
  solsticePages,
  solsticeRightFocusId,
} from './solstice';
export type { SolsticeSpreadView } from './solstice';
export {
  CELESTIAL_SPIRE_KEYS,
  PHANTOM_SLASH_KEYS,
  SLASH_FILTER_KEYS,
  SPIRE_FILTER_KEYS,
  vesperFocusId,
  vesperPages,
  vesperRightFocusId,
} from './vesper';
export type { VesperSpreadView } from './vesper';
export {
  AEGIS_DOME_KEYS,
  BRAZIER_FILTER_KEYS,
  DOME_FILTER_KEYS,
  SANCTUARY_BRAZIER_KEYS,
  aegisFocusId,
  aegisPages,
  aegisRightFocusId,
} from './aegis';
export type { AegisSpreadView } from './aegis';
export {
  ARCHWAY_FILTER_KEYS,
  SANCTUARY_ARCHWAY_KEYS,
  STARFALL_VOLLEY_KEYS,
  VOLLEY_FILTER_KEYS,
  beaconFocusId,
  beaconPages,
  beaconRightFocusId,
} from './beacon';
export type { BeaconSpreadView } from './beacon';
export {
  COVENANT_OBELISK_KEYS,
  NOVA_PILLAR_KEYS,
  OBELISK_FILTER_KEYS,
  PILLAR_FILTER_KEYS,
  eclipseFocusId,
  eclipsePages,
  eclipseRightFocusId,
} from './eclipse';
export type { EclipseSpreadView } from './eclipse';
export {
  CELESTIAL_VORTEX_KEYS,
  LANTERN_TREE_KEYS,
  TREE_FILTER_KEYS,
  VORTEX_FILTER_KEYS,
  halcyonFocusId,
  halcyonPages,
  halcyonRightFocusId,
} from './halcyon';
export type { HalcyonSpreadView } from './halcyon';
export {
  CAIRN_FILTER_KEYS,
  COMET_FALL_KEYS,
  COMET_FILTER_KEYS,
  REALM_CAIRN_KEYS,
  solariumFocusId,
  solariumPages,
  solariumRightFocusId,
} from './solarium';
export type { SolariumSpreadView } from './solarium';
export {
  CELESTIAL_SUNDIAL_KEYS,
  RADIANT_SEAL_KEYS,
  SEAL_FILTER_KEYS,
  SUNDIAL_FILTER_KEYS,
  meridianFocusId,
  meridianPages,
  meridianRightFocusId,
} from './meridian';
export type { MeridianSpreadView } from './meridian';
export {
  HALO_FILTER_KEYS,
  ORRERY_FILTER_KEYS,
  SANCTUARY_ORRERY_KEYS,
  SOVEREIGN_HALO_KEYS,
  astrolabeFocusId,
  astrolabePages,
  astrolabeRightFocusId,
} from './astrolabe';
export type { AstrolabeSpreadView } from './astrolabe';
export {
  BEACON_FILTER_KEYS,
  BEAM_FILTER_KEYS,
  PRISMATIC_BEAM_KEYS,
  SANCTUARY_BEACON_KEYS,
  prismariumFocusId,
  prismariumPages,
  prismariumRightFocusId,
  prismariumSpread,
} from './prismarium';
export type { PrismariumSpreadView } from './prismarium';
export {
  GLYPH_CASCADE_KEYS,
  GLYPH_FILTER_KEYS,
  RELIQUARY_FILTER_KEYS,
  SANCTUARY_RELIQUARY_KEYS,
  reliquariumFocusId,
  reliquariumPages,
  reliquariumRightFocusId,
  reliquariumSpread,
} from './reliquarium';
export type { ReliquariumSpreadView } from './reliquarium';
export { BUILD_ARCHETYPE_KEYS, buildPresetsPages } from './builds';
export type { BuildPresetsSpreadView } from './builds';
export { FORGE_RANK_KEYS, FORGE_SLOT_KEYS, forgePlannerPages } from './forgePlanner';
export type { ForgePlannerSpreadView } from './forgePlanner';
export type { LoadoutSpreadView } from './loadout';
export { LORE_CATEGORY_KEYS, LORE_LIST_VISIBLE, loreCodexPages } from './lore';
export type { LoreCodexView } from './lore';
export type { MilestonesSpreadView } from './milestones';
export type { RecipeCodexView } from './recipes';
export type { TownRosterSpreadView } from './town';
export type GuideMode = 'tasks' | 'recipes' | 'bestiary' | 'encounters' | 'crucible';
export type StandingMode = 'standing' | 'town' | 'atlas' | 'studio' | 'shrines' | 'reliquary' | 'grimoire' | 'expeditions' | 'vaults' | 'sanctum' | 'atelier' | 'armory' | 'horizon' | 'vanguard' | 'zenith' | 'dominion' | 'firmament' | 'bastion' | 'wellspring' | 'chronicle' | 'requiem' | 'solstice' | 'vesper' | 'aegis' | 'beacon' | 'eclipse' | 'halcyon' | 'solarium' | 'meridian' | 'astrolabe' | 'prismarium' | 'reliquarium';
export type CrewMode = 'crew' | 'build' | 'presets' | 'forge' | 'milestones' | 'lore';

export type JournalSection = 'guide' | 'awakening' | 'asked' | 'standing' | 'crew';
export const SECTIONS: JournalSection[] = ['guide', 'awakening', 'asked', 'standing', 'crew'];

/** A step of the Guide: `now` is the present one, `next` the one after it, `later` the rest not done. */
export interface GuideStepView {
  title: string; state: 'done' | 'now' | 'next' | 'later';
  /** The telling, and under it the householders' words when they are housed. */
  hint: string; said: string | null;
  /** "3 of 5" and the channel, for the present step that counts. */
  count: { have: number; need: number; text: string } | null;
  /** Where to, for the present step: "Vanahar Altar: 212 m east". */
  where: string | null;
  /** What it gives, at the page's foot. */
  gives: string | null;
}
export interface GuideChapterView { title: string; steps: GuideStepView[] }

export interface BountyRowView {
  id: string;
  title: string;
  region: string;
  tier: number;
  tierLine: string;
  state: 'offered' | 'active' | 'ready' | 'claimed';
  stateText: string;
  prog: number;
  need: number;
  progressText: string;
  rewardText: string;
  objectiveText: string;
}

export interface TownBoardView {
  rank: number;
  rankName: string;
  rankLine: string;
  countsLine: string;
  auraLine: string;
  bounties: BountyRowView[];
  emptyText: string;
  acceptLabel: string;
  claimLabel: string;
  refreshLabel: string;
  rewardLabel: string;
}

export interface AskedRowView {
  title: string;
  /** How it stands, in words: "5 of 12", "212 m east", or the state's word; growth.dk once all is carried. */
  state: { text: string; c: Colour };
  icon: string | null;
  /** Met: the row's thing is drawn in greys under a check. */
  met?: boolean;
  asker: string;
  said: string;
  where: string | null;
  carry: { text: string; have: number; need: number }[];
  pay: string;
  next: string | null;
}
export interface PeopleSpreadView {
  name: string; holds: string;
  notchText: string; notches: number; notch: number; toward: number;
  /** What raises and what lowers the crew's standing with them, a deed to each. */
  rises: string[]; falls: string[];
  opens: { text: string; state: 'open' | 'next' | 'later' }[];
}
export interface CrewPageView {
  seat: number; name: string; self: boolean; online: boolean;
  /** Fallen and not yet risen: the skull in their head's frame, as on the HUD's crew and the map. */
  fallen?: boolean;
  /** The level column: their level, or "away". */
  right: string;
  /** Beside the head on their page: level and job, where they are, how far. */
  lines: { text: string; c: Colour }[];
  where: string | null;
  /** Head, body, legs and, for oneself, the two trinkets; null where nothing is worn. */
  worn: (string | null)[];
  /** What is worn, by name, in the order of `worn`, written under the slots: "Iron Helm, Iron Chest". */
  wornNames: string;
  /** A slot to each tree: its item icon, how many ranks are taken in it, the ranks of each of its nodes, and the
   *  slot's tooltip. */
  trees: { icon: string; ranks: number; nodes: number[]; tip: string }[];
  /** The body as worn, for the figure under the list: each part's tones. */
  body: Record<BodyPart, Tones>;
}
export interface JournalWords {
  tabs: readonly [string, string, string, string, string];
  asked: string; open: string | null; none: string; tonight: string;
  standing: string; raised: string; lowered: string; opens: string;
  crew: string; level: string; away: string; worn: string; said: string; skills: string;
}

export interface JournalView {
  section: JournalSection;
  words: JournalWords;
  chapters: GuideChapterView[];
  /** The Guide's page open and the step chosen on it. */
  chapter: number; step: number;
  /** Guide sub-mode: quest tasks, interactive recipe codex, boss & elder bestiary, world encounters guide, or crucible briefing. */
  guideMode?: GuideMode;
  onGuideMode?(mode: GuideMode): void;
  recipes?: RecipeCodexView;
  bestiary?: BestiaryView;
  encounters?: EncounterGuideView;
  crucible?: CrucibleBriefingSpreadView;
  /** Awakening Compendium 7-spread data & selection state. */
  awakening?: AwakeningCompendiumView;
  awakeningSpread?: number;
  awakeningRow?: number;
  awakeningScroll?: number;
  onAwakeningRow?(i: number): void;
  onAwakeningScroll?(d: number): void;
  /** Living Town Rank, Aura & Repeatable Bounty Board data & handlers. */
  town?: TownBoardView;
  bountyIdx?: number;
  onBountyChoose?(i: number): void;
  onBountyAction?(act: 'accept' | 'claim' | 'refresh', id?: string): void;
  tonight: string[];
  asked: AskedRowView[]; ask: number;
  peoples: PeopleSpreadView[]; people: number;
  /** Standing sub-mode: peoples standing, Living Town Roster, Realm Atlas, Soundtrack Jukebox & Photo Studio, Elemental Wayshrines & Realm Gateways, Market Stalls & Artifact Reliquary, or Elemental Infusions & Echo Grimoire spread. */
  standingMode?: StandingMode;
  onStandingMode?(mode: StandingMode): void;
  townRoster?: TownRosterSpreadView;
  atlas?: AtlasSpreadView;
  jukebox?: JukeboxPhotoView;
  shrines?: ShrinesPortalsSpreadView;
  reliquary?: MarketReliquarySpreadView;
  grimoire?: InfusionGrimoireSpreadView;
  expeditions?: ExpeditionsSpreadView;
  vaults?: VaultsWardsSpreadView;
  sanctum?: SanctumSpreadView;
  readonly atelier?: AtelierSpreadView;
  readonly armory?: ArmorySpreadView;
  readonly horizon?: HorizonSpreadView;
  readonly vanguard?: VanguardSpreadView;
  readonly zenith?: ZenithSpreadView;
  readonly dominion?: DominionSpreadView;
  readonly firmament?: FirmamentSpreadView;
  readonly bastion?: BastionSpreadView;
  readonly wellspring?: WellspringSpreadView;
  readonly chronicle?: ChronicleSpreadView;
  readonly requiem?: RequiemSpreadView;
  readonly solstice?: SolsticeSpreadView;
  readonly vesper?: VesperSpreadView;
  readonly aegis?: AegisSpreadView;
  readonly beacon?: BeaconSpreadView;
  readonly eclipse?: EclipseSpreadView;
  readonly halcyon?: HalcyonSpreadView;
  readonly solarium?: SolariumSpreadView;
  readonly meridian?: MeridianSpreadView;
  readonly astrolabe?: AstrolabeSpreadView;
  readonly prismarium?: PrismariumSpreadView;
  readonly reliquarium?: ReliquariumSpreadView;
  crew: CrewPageView[]; member: number;
  /** Crew sub-mode: crew roster, Hero Build, Build Presets & Combat Telemetry, Forge Planner, Progression Milestones, or Lore Codex spread. */
  crewMode?: CrewMode;
  onCrewMode?(mode: CrewMode): void;
  loadout?: LoadoutSpreadView;
  buildPresets?: BuildPresetsSpreadView;
  forgePlanner?: ForgePlannerSpreadView;
  milestones?: MilestonesSpreadView;
  lore?: LoreCodexView;
  onSection(s: JournalSection): void;
  /** The Guide's chapter, the Awakening spread, or the people of the Standing spread. */
  onPage(i: number): void;
  onChoose(i: number): void;
  /** The kit page's own close; the game leaves it out and G or Esc closes the window by the host. */
  onClose?(): void;
}

const ICONS = ['mark:guide', 'mark:old', 'mark:bounty', 'mark:standing', 'mark:crew'];
const PW = 126;
/** The cell of the last line of what a step gives, on the right page: 12 above the page number's cell at the book's 163. */
const GIVES_LAST = 163 - 12 - PAGE_TEXT.top;
const MARK_W = 8;
const STEP_X = MARK_W + 2;
/** A step still to come once the one before it is done: a hollow box, 5 by 5, standing on the baseline. */
const OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];
/** A step that cannot be begun yet: a lock, 5 by 5, a shackle over a body with its keyhole. */
const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];
/** The foot of a page's text, from its top: the arrows and the page numbers stand under it. */
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
/** Height of the compact Town Rank & Aura banner at the top of the Asked left page. */
const TOWN_BANNER_BOTTOM = 38;
const BOUNTY_ROW_H = 20;

function paintMark(g: Surface, rows: string[], x: number, c: Colour, y = 3): void {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c); });
}

/**
 * An ask with no thing to show: a note 12 by 12 on the slot's floor, its top right corner folded down, three lines of
 * writing, lit along its top and left. The map's ask mark drawn flat in one brown was a plain square in the slot.
 */
const NOTE = pixmap({ rows: [
  'KKKKKKKKK...',
  'KhhhhhhhKK..',
  'KhllllllKfK.',
  'KhllllllKffK',
  'KhllllllKKKK',
  'KhsssssssslK',
  'KhlllllllllK',
  'KhsssssssllK',
  'KhlllllllllK',
  'KhsssssllllK',
  'KllllllllllK',
  'KKKKKKKKKKKK',
], key: { K: 'clay.pit', h: 'salt', l: 'clay.lt', f: 'clay.face', s: 'clay.sh' } }, 'journal.note');
function noteMark(g: Surface): void { g.map(NOTE, 3, 3); }

/**
 * As much of a telling as fits in `lines`, by whole sentences from its start: a sentence cut short ended the telling on
 * half a thought. Only a first sentence too long alone is cut.
 */
function wholeSentences(text: string, w: number, lines: number): string {
  const parts = text.split(/(?<=[.!?])\s+/);
  for (let n = parts.length; n > 1; n--) {
    const t = parts.slice(0, n).join(' ');
    if (box(t, w).lines.length <= lines) return t;
  }
  return parts[0];
}

function guidePages(v: JournalView): { left: Node[]; right: Node[] } {
  if (v.guideMode === 'recipes' && v.recipes) return recipeCodexPages(v.recipes);
  if (v.guideMode === 'bestiary' && v.bestiary) return bestiaryPages(v.bestiary);
  if (v.guideMode === 'encounters' && v.encounters) return encounterGuidePages(v.encounters);
  if (v.guideMode === 'crucible' && v.crucible) return crucibleBriefingPages(v.crucible);
  const ch = v.chapters[v.chapter];
  const hasRecipes = Boolean(v.recipes && v.onGuideMode);
  const hasBestiary = Boolean(v.bestiary && v.onGuideMode);
  const left: Node[] = hasRecipes && hasBestiary
    ? [
      pageHeading({ x: 0, y: 0, w: 54, text: cut(ch.title, 54) }),
      smallPill('jr.guide.recipes', 56, 0, 34, v.recipes!.words.recipesTab, false, () => v.onGuideMode?.('recipes')),
      smallPill('jr.guide.bestiary', 92, 0, 34, v.bestiary!.words.bestiaryTab, false, () => v.onGuideMode?.('bestiary')),
    ]
    : hasRecipes
      ? [
        pageHeading({ x: 0, y: 0, w: PW - 38, text: cut(ch.title, PW - 38) }),
        smallPill('jr.guide.recipes', 90, 0, 36, v.recipes!.words.recipesTab, false, () => v.onGuideMode?.('recipes')),
      ]
      : hasBestiary
        ? [
          pageHeading({ x: 0, y: 0, w: PW - 38, text: cut(ch.title, PW - 38) }),
          smallPill('jr.guide.bestiary', 90, 0, 36, v.bestiary!.words.bestiaryTab, false, () => v.onGuideMode?.('bestiary')),
        ]
        : [pageHeading({ x: 0, y: 0, w: PW, text: cut(ch.title, PW) })];
  let rowY = 14;
  ch.steps.forEach((st, i) => {
    const lines = wrap(st.title, PW - STEP_X - 1).slice(0, 2).map((l) => l.text);
    const h = lines.length * 10;
    left.push(pageRow({
      id: `jr.step.${i}`, x: 0, y: rowY, w: PW, h, chosen: i === v.step, onChoose: () => v.onChoose(i),
      paint: (g) => {
        // Done, now, next and later differ by a mark and a tone together, never by the tone alone (G4).
        if (st.state === 'done') g.text('{check}', 0, 0, 'growth.dk');
        else if (st.state === 'now') g.text('{step}', 2, 0, 'ink');
        else if (st.state === 'next') paintMark(g, OPEN_MARK, 1, 'ink');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded');
        const c = st.state === 'now' || st.state === 'next' ? 'ink' : 'ink.faded';
        lines.forEach((t, k) => g.text(t, STEP_X, k * 10, c));
      },
    }));
    rowY += h;
  });
  const st = ch.steps[v.step];
  // A step's name wraps to a second row rather than be cut, and the telling goes down; above a count, whose place is
  // fixed, it gives up a line for it.
  const head = pageHeading({ x: 0, y: 0, w: PW, text: st.title, rows: 2 }), dy = head.h - 12;
  const right: Node[] = [head];
  // The telling (G8), six lines at most, fewer above a count; the householders' words after it while there is room.
  const most = st.count ? 5 - dy / 10 : 6;
  const tell = box(st.hint, PW, most);
  right.push(para(0, 14 + dy, PW, st.hint, 'ink', most));
  let y = 14 + dy + tell.h + 4;
  const saidRoom = Math.floor(((st.count ? 63 : 77) - y - 10) / 10);
  if (st.said && saidRoom >= 1) {
    right.push(inkLine(0, y, PW, v.words.said, 'ink.faded'));
    right.push(para(0, y + 10, PW, wholeSentences(st.said, PW, saidRoom), 'ink.faded', saidRoom));
  }
  if (st.count) {
    right.push(inkLine(0, 67, PW, st.count.text, 'ink', true));
    right.push(channel({ x: 0, y: 78, len: PW, f: st.count.have / st.count.need, ramp: 'clay', segments: st.count.need <= 12 ? st.count.need : undefined }));
  }
  let below = 94;
  if (st.where) {
    const where = whereLine(0, 94, PW, st.where);
    right.push(where);
    below = 94 + where.h + 4;
  }
  if (st.gives) {
    const n = Math.min(3, box(st.gives, PW, 3).lines.length, Math.floor((GIVES_LAST + 10 - below - 4) / 10));
    if (n > 0) {
      const top = GIVES_LAST - (n - 1) * 10;
      right.push({ x: 0, y: top - 4, w: PW, h: 1, paint: (g) => g.fill(0, 0, PW, 1, 'clay.sh') });
      right.push(para(0, top, PW, st.gives, 'ink.faded', n));
    }
  }
  return { left, right };
}

/**
 * Tonight's held stones over the asks (A3), two at most: "Tonight" on a line of its own and each stone under it from
 * the margin, wrapped to two lines.
 */
function tonightLines(v: JournalView, startY = 14): { lines: { text: string; y: number }[]; top: number } {
  const lines: { text: string; y: number }[] = [];
  let y = startY + 10;
  for (const t of v.tonight.slice(0, 2)) {
    for (const l of box(t, PW, 2).lines) lines.push({ text: l.text, y: y + l.y });
    y = lines[lines.length - 1].y + 10;
  }
  return { lines, top: v.tonight.length ? y + 4 : startY };
}

/** The x of an ask's title, 2 right of its slot of 18, and the lines it takes: balanced when it needs three. */
const ASK_X = 20;
function askTitle(t: string): { text: string; y: number }[] {
  const b = box(t, PW - ASK_X, 3).lines;
  return b.length < 3 ? b : balanced(t, PW - ASK_X).slice(0, 3).map((l, i) => ({ text: l.text, y: i * 10 }));
}

/** An ask's row: its title on as many lines as it needs, three at most, and how it stands under it. */
function askRowH(a: AskedRowView): number { return askTitle(a.title).length * 10 + 10; }

/** Unified entry on the Asked tab: repeatable Town Bounties first, then Householder Asks. */
interface AskedEntry { kind: 'bounty' | 'ask'; idx: number; h: number }

function askedEntries(v: JournalView): AskedEntry[] {
  const out: AskedEntry[] = [];
  if (v.town) {
    v.town.bounties.forEach((_, i) => out.push({ kind: 'bounty', idx: i, h: BOUNTY_ROW_H }));
  }
  v.asked.forEach((a, i) => out.push({ kind: 'ask', idx: i, h: askRowH(a) }));
  return out;
}

/** Top y of rows on the Asked left page. */
function askedListTop(v: JournalView): number {
  const base = v.town ? TOWN_BANNER_BOTTOM : 14;
  const showTonight = v.tonight.length > 0 && (!v.town || v.town.bounties.length === 0);
  return showTonight ? tonightLines(v, base).top : base;
}

/** Where each page of the Asked unified list begins: as many whole rows as stand above PAGE_FOOT. */
function askedBreaks(v: JournalView): number[] {
  const entries = askedEntries(v);
  if (!entries.length) return [0];
  const top = askedListTop(v), out = [0];
  let y = top;
  let prevKind: 'bounty' | 'ask' | null = null;
  entries.forEach((e, i) => {
    const gap = prevKind === 'bounty' && e.kind === 'ask' && y > top ? 4 : 0;
    if (y + gap + e.h > PAGE_FOOT && y > top) {
      out.push(i);
      y = top;
      prevKind = null;
    } else {
      y += gap;
    }
    y += e.h;
    prevKind = e.kind;
  });
  return out;
}

/** Selected unified index on the Asked tab (-1 if empty). */
function askedSelectedUnified(v: JournalView): number {
  const bLen = v.town ? v.town.bounties.length : 0;
  if (bLen > 0 && v.bountyIdx !== undefined && v.bountyIdx >= 0 && v.bountyIdx < bLen) return v.bountyIdx;
  if (v.asked.length > 0) return bLen + Math.max(0, Math.min(v.asked.length - 1, v.ask));
  if (bLen > 0) return 0;
  return -1;
}

/** The page of the Asked tab that holds unified index `u`. */
function askedPageFor(v: JournalView, u: number): number {
  const br = askedBreaks(v);
  let p = 0;
  while (p + 1 < br.length && br[p + 1] <= u) p++;
  return p;
}

function bountyDetailRight(town: TownBoardView, b: BountyRowView, v: JournalView): Node[] {
  const head = pageHeading({ x: 0, y: 0, w: PW, text: b.title, rows: 2 });
  const stateC: Colour = b.state === 'ready' || b.state === 'claimed' ? 'growth.dk' : b.state === 'active' ? 'arm.dk' : 'ink.faded';
  const y0 = head.h + 2;
  const stW = measure(b.stateText);
  const obj = para(0, y0 + 13, PW, b.objectiveText, 'ink', 3);
  const stripY = y0 + 13 + obj.h + 4;
  const rwY = Math.min(104, stripY + 25);
  const right: Node[] = [
    head,
    inkLine(0, y0, PW - stW - 4, b.tierLine, 'ink.faded'),
    inkLine(PW - stW - 2, y0, stW + 2, b.stateText, stateC, true),
    obj,
    ...carryStrip(0, stripY, PW, b.progressText, b.prog, b.need),
  ];
  if (rwY + 20 <= 128) {
    right.push(inkLine(0, rwY, PW, town.rewardLabel, 'ink.faded'));
    const maxLines = Math.max(1, Math.min(3, Math.floor((PAGE_FOOT - 20 - (rwY + 10)) / 10)));
    right.push(para(0, rwY + 10, PW, b.rewardText, 'ink', maxLines));
  }
  const btnY = PAGE_FOOT - 16;
  if (b.state === 'offered') {
    right.push(button({
      id: 'btn:bounty-accept', x: 0, y: btnY, w: 60, h: 16, ramp: 'clay', label: town.acceptLabel,
      onPress: () => v.onBountyAction?.('accept', b.id),
    }));
  } else if (b.state === 'ready') {
    right.push(button({
      id: 'btn:bounty-claim', x: 0, y: btnY, w: 60, h: 16, ramp: 'clay', label: town.claimLabel,
      onPress: () => v.onBountyAction?.('claim', b.id),
    }));
  }
  right.push(button({
    id: 'btn:bounty-refresh', x: 64, y: btnY, w: 62, h: 16, ramp: 'clay', label: town.refreshLabel,
    onPress: () => v.onBountyAction?.('refresh'),
  }));
  return right;
}

function askDetailRight(a: AskedRowView): Node[] {
  const title = box(a.title, PW, 3);
  const right: Node[] = [para(0, 0, PW, a.title, 'ink', 3), inkLine(0, title.h + 1, PW, a.asker, 'ink.faded')];
  let ry = title.h + 14;
  const said = para(0, ry, PW, wholeSentences(a.said, PW, 4), 'ink', 4);
  right.push(said);
  ry += said.h + 4;
  if (a.where) { const n = whereLine(0, ry, PW, a.where); right.push(n); ry += n.h + 4; }
  for (const c of a.carry.slice(0, 2)) {
    right.push(...carryStrip(0, ry, PW, c.text, c.have, c.need));
    ry += 23;
  }
  right.push(inkLine(0, 128, PW, a.pay, 'ink'));
  if (a.next) right.push(para(0, 138, PW, a.next, 'ink.faded', 1));
  return right;
}

/** The asks & repeatable Town Bounty Board pages. */
function askedPages(v: JournalView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const left: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: w.asked })];
  if (w.open) left.push(inkLine(PW - 50, 0, 50, w.open, 'ink.faded', true));

  const town = v.town;
  if (town) {
    left.push(inkLine(0, 14, PW, town.rankLine, 'ink'));
    left.push(inkLine(0, 24, PW, town.auraLine, town.rank > 1 ? 'growth.dk' : 'ink.faded'));
    left.push({ x: 0, y: 35, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') });
  }

  const base = town ? TOWN_BANNER_BOTTOM : 14;
  const showTonight = v.tonight.length > 0 && (!town || town.bounties.length === 0);
  const tl = tonightLines(v, base);
  let y = showTonight ? tl.top : base;
  if (showTonight) {
    const ruleY = tl.top - 3;
    left.push({
      x: 0, y: 0, w: PW, h: tl.top,
      paint: (s) => {
        s.text(w.tonight, 0, base, 'ink.faded');
        for (const l of tl.lines) s.text(l.text, 0, l.y, 'ink');
        s.fill(0, ruleY, PW, 1, 'clay.sh');
      },
    });
  }

  const entries = askedEntries(v);
  if (!entries.length) {
    left.push(para(0, y, PW, town ? town.emptyText : w.none, 'ink.faded', 2));
    if (town) {
      const right: Node[] = [
        pageHeading({ x: 0, y: 0, w: PW, text: cut(town.rankLine, PW) }),
        inkLine(0, 16, PW, town.countsLine, 'ink'),
        inkLine(0, 28, PW, town.auraLine, town.rank > 1 ? 'growth.dk' : 'ink.faded'),
        button({
          id: 'btn:bounty-refresh', x: 0, y: PAGE_FOOT - 16, w: 62, h: 16, ramp: 'clay', label: town.refreshLabel,
          onPress: () => v.onBountyAction?.('refresh'),
        }),
      ];
      return { left, right };
    }
    return { left, right: [] };
  }

  const selU = askedSelectedUnified(v);
  const br = askedBreaks(v), page = askedPageFor(v, Math.max(0, selU));
  const end = br[page + 1] ?? entries.length;
  let prevKind: 'bounty' | 'ask' | null = null;

  for (let u = br[page]; u < end; u++) {
    const e = entries[u];
    if (prevKind === 'bounty' && e.kind === 'ask' && y > base) {
      left.push({ x: 0, y: y + 1, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') });
      y += 4;
    }
    if (e.kind === 'bounty' && town) {
      const b = town.bounties[e.idx];
      const stW = measure(b.stateText);
      const stateC: Colour = b.state === 'ready' || b.state === 'claimed' ? 'growth.dk' : b.state === 'active' ? 'arm.dk' : 'ink.faded';
      left.push(pageRow({
        id: `jr.bounty.${e.idx}`, x: 0, y, w: PW, h: BOUNTY_ROW_H, chosen: u === selU,
        onChoose: () => v.onBountyChoose?.(e.idx),
        paint: (g) => {
          if (b.state === 'claimed' || b.state === 'ready') g.text('{check}', 0, 1, 'growth.dk');
          else if (b.state === 'active') g.text('{step}', 2, 1, 'arm.dk');
          else paintMark(g, OPEN_MARK, 1, 'ink', 3);
          g.text(cut(b.title, PW - STEP_X - 1), STEP_X, 1, b.state === 'claimed' ? 'ink.faded' : 'ink');
          g.text(cut(b.region, PW - STEP_X - stW - 4), STEP_X, 10, 'ink.faded');
          g.text(b.stateText, PW - 1 - stW, 10, stateC);
        },
      }));
    } else {
      const a = v.asked[e.idx], h = e.h;
      const title = askTitle(a.title), state = cut(a.state.text, PW - ASK_X);
      left.push(pageRow({
        id: `jr.ask.${e.idx}`, x: 0, y, w: PW, h, chosen: u === selU,
        onChoose: () => { v.onBountyChoose?.(-1); v.onChoose(e.idx); },
        paint: (g, live) => {
          g.translate(0, 1);
          paintSlot(g, { ramp: 'clay', stack: null }, live);
          if (a.icon) g.icon(a.icon, 1, 1, a.met ? 'dull' : 'full');
          else noteMark(g);
          if (a.met) g.map(CHECK, 11, 0);
          g.translate(0, -1);
          for (const l of title) g.text(l.text, ASK_X, 1 + l.y, 'ink');
          g.text(state, ASK_X, h - 9, a.state.c);
        },
      }));
    }
    y += e.h;
    prevKind = e.kind;
  }

  const chosen = entries[Math.max(0, selU)];
  const right = chosen.kind === 'bounty' && town
    ? bountyDetailRight(town, town.bounties[chosen.idx], v)
    : askDetailRight(v.asked[chosen.idx]);
  return { left, right };
}

/**
 * "You carry 5 of 12" and its channel under it (A9b), the one strip of a carried count wherever an ask is read: ember
 * in a channel sunk in the clay, a cell to each where twelve or fewer are asked, the line in growth.dk once all is carried.
 */
export function carryStrip(x: number, y: number, w: number, text: string, have: number, need: number): Node[] {
  return [
    inkLine(x, y, w, text, have >= need ? 'growth.dk' : 'ink'),
    channel({ x, y: y + 12, len: 80, f: Math.min(1, have / Math.max(1, need)), ramp: 'clay', segments: need <= 12 && 78 >= need * 3 ? need : undefined }),
  ];
}

/** A block of a people's pages: its height, whether it must stand on the same page as the block after it, and its paint. */
interface Flowed { h: number; keep?: boolean; under?: string; node: (y: number) => Node }

/**
 * A people's pages (3.1), as many as its lines need, two to a spread: its name, what it holds to and where the crew
 * stands with it; what each notch opens; then what raises and what lowers it, a row to each deed.
 */
function standingFlow(v: JournalView, pi: number): Node[][] {
  const w = v.words, p = v.peoples[pi];
  const n = Math.max(1, p.notches);
  const blocks: Flowed[] = [];
  const text = (t: string, c: Colour, gap = 4, x = 0): Flowed => {
    const b = box(t, PW - x);
    return { h: b.h + gap, node: (y) => ({ x, y, w: PW - x, h: b.h, paint: (g) => { for (const l of b.lines) g.text(l.text, 0, l.y, c); } }) };
  };
  blocks.push(text(p.holds, 'ink.faded'));
  blocks.push({
    h: 28,
    node: (y) => ({
      x: 0, y, w: PW, h: 18,
      kids: [
        inkLine(0, 0, 60, w.standing), inkLine(PW - 60, 0, 60, p.notchText, 'ink.faded', true),
        channel({ x: 0, y: 11, len: PW, f: p.notch / n, ramp: 'clay', segments: n }),
        {
          x: 0, y: 11, w: PW, h: 7,
          paint: (g) => {
            if (p.notch >= n || p.toward <= 0) return;
            const e = segmentEdges(PW - 2, n);
            const a = e[p.notch], seg = e[p.notch + 1] - 1 - a;
            g.fill(1 + a, 1, Math.max(1, Math.floor(p.toward * seg)), 5, 'ember.dk');
          },
        },
      ],
    }),
  });
  if (pi === 0 && v.town) {
    const t = v.town;
    blocks.push({
      h: 24,
      node: (y) => ({
        x: 0, y, w: PW, h: 20,
        kids: [
          inkLine(0, 0, PW, t.rankLine, 'ink'),
          inkLine(0, 10, PW, t.auraLine, t.rank > 1 ? 'growth.dk' : 'ink.faded'),
        ],
      }),
    });
  }
  blocks.push({ h: 14, keep: true, node: (y) => pageHeading({ x: 0, y, w: PW, text: w.opens }) });
  p.opens.forEach((o) => {
    const lines = box(o.text, PW - STEP_X, 2).lines;
    const c: Colour = o.state === 'later' || o.state === 'open' ? 'ink.faded' : 'ink';
    blocks.push({
      h: lines.length * 10 + 3, under: w.opens,
      node: (y) => ({
        x: 0, y, w: PW, h: lines.length * 10,
        paint: (g) => {
          if (o.state === 'open') g.text('{check}', 0, 0, 'growth.dk');
          else if (o.state === 'next') paintMark(g, OPEN_MARK, 1, 'ink');
          else paintMark(g, LOCK_MARK, 1, 'ink.faded');
          for (const l of lines) g.text(l.text, STEP_X, l.y, c);
        },
      }),
    });
  });
  for (const [head, deeds] of [[w.raised, p.rises], [w.lowered, p.falls]] as const) {
    if (!deeds.length) continue;
    blocks[blocks.length - 1].h += 3;
    blocks.push({ h: 14, keep: true, node: (y) => pageHeading({ x: 0, y, w: PW, text: head }) });
    for (const d of deeds) {
      const t = text(d, 'ink', 2, STEP_X);
      blocks.push({ h: t.h, under: head, node: (y) => ({ x: 0, y, w: PW, h: t.h, kids: [{ x: 2, y: 4, w: 3, h: 2, paint: (g) => g.fill(0, 0, 2, 2, 'ink.faded') }, { ...t.node(0) }] }) });
    }
  }
  const pages: Node[][] = [[pageHeading({ x: 0, y: 0, w: PW, text: cut(p.name, PW) })]];
  let y = 14;
  blocks.forEach((b, i) => {
    const need = b.keep && blocks[i + 1] ? b.h + blocks[i + 1].h : b.h;
    if (y + need - 2 > PAGE_FOOT && y > 0) {
      const left = pages.length % 2 === 0;
      pages.push(left ? [pageHeading({ x: 0, y: 0, w: PW, text: cut(p.name, PW) })] : []);
      y = left ? 14 : 0;
      if (b.under && !b.keep && left) { pages[pages.length - 1].push(pageHeading({ x: 0, y, w: PW, text: b.under })); y += 14; }
    }
    pages[pages.length - 1].push(b.node(y));
    y += b.h;
  });
  return pages;
}

/** The spreads of each people in turn, as standingFlow lays them. */
function standingSpreads(v: JournalView): number[] { return v.peoples.map((_, i) => Math.ceil(standingFlow(v, i).length / 2)); }

/** Which spread of the open people is shown: the play keeps only the people, and the page within it is the book's. */
const standingAt = { people: -1, part: 0 };

function standingPages(v: JournalView): { left: Node[]; right: Node[] } {
  if (v.standingMode === 'town' && v.townRoster) return townRosterPages(v.townRoster);
  if (v.standingMode === 'atlas' && v.atlas) return atlasPages(v.atlas);
  if (v.standingMode === 'studio' && v.jukebox) return jukeboxPhotoPages(v.jukebox);
  if (v.standingMode === 'shrines' && v.shrines) return shrinesPortalsPages(v.shrines);
  if (v.standingMode === 'reliquary' && v.reliquary) return marketReliquaryPages(v.reliquary);
  if (v.standingMode === 'grimoire' && v.grimoire) return infusionGrimoirePages(v.grimoire);
  if (v.standingMode === 'expeditions' && v.expeditions) return expeditionsPages(v.expeditions);
  if (v.standingMode === 'vaults' && v.vaults) return vaultsWardsPages(v.vaults);
  if (v.standingMode === 'sanctum' && v.sanctum) return sanctumPages(v.sanctum);
  if (v.standingMode === 'atelier' && v.atelier) return atelierPages(v.atelier);
  if (v.standingMode === 'armory' && v.armory) return armoryPages(v.armory);
  if (v.standingMode === 'horizon' && v.horizon) return horizonPages(v.horizon);
  if (v.standingMode === 'vanguard' && v.vanguard) return vanguardPages(v.vanguard);
  if (v.standingMode === 'zenith' && v.zenith) return zenithPages(v.zenith);
  if (v.standingMode === 'dominion' && v.dominion) return dominionPages(v.dominion);
  if (v.standingMode === 'firmament' && v.firmament) return firmamentPages(v.firmament);
  if (v.standingMode === 'bastion' && v.bastion) return bastionPages(v.bastion);
  if (v.standingMode === 'wellspring' && v.wellspring) return wellspringPages(v.wellspring);
  if (v.standingMode === 'chronicle' && v.chronicle) return chroniclePages(v.chronicle);
  if (v.standingMode === 'requiem' && v.requiem) return requiemPages(v.requiem);
  if (v.standingMode === 'solstice' && v.solstice) return solsticePages(v.solstice);
  if (v.standingMode === 'vesper' && v.vesper) return vesperPages(v.vesper);
  if (v.standingMode === 'aegis' && v.aegis) return aegisPages(v.aegis);
  if (v.standingMode === 'beacon' && v.beacon) return beaconPages(v.beacon);
  if (v.standingMode === 'eclipse' && v.eclipse) return eclipsePages(v.eclipse);
  if (v.standingMode === 'halcyon' && v.halcyon) return halcyonPages(v.halcyon);
  if (v.standingMode === 'solarium' && v.solarium) return solariumPages(v.solarium);
  if (v.standingMode === 'meridian' && v.meridian) return meridianPages(v.meridian);
  if (v.standingMode === 'astrolabe' && v.astrolabe) return astrolabePages(v.astrolabe);
  if (v.standingMode === 'prismarium' && v.prismarium) return prismariumSpread(v.prismarium);
  if (v.standingMode === 'reliquarium' && v.reliquarium) return reliquariumSpread(v.reliquarium);
  if (standingAt.people !== v.people) standingAt.people = v.people, standingAt.part = 0;
  const pages = standingFlow(v, v.people);
  const part = Math.min(standingAt.part, Math.ceil(pages.length / 2) - 1);
  const left = [...(pages[part * 2] ?? [])];
  if (part === 0 && v.onStandingMode && left.length > 0 && v.peoples[v.people]) {
    if (v.townRoster && v.atlas) {
      left.splice(
        0,
        1,
        pageHeading({ x: 0, y: 0, w: 48, text: cut(v.peoples[v.people].name, 48) }),
        smallPill('jr.standing.town', 50, 0, 36, v.townRoster.words.townTab, false, () => v.onStandingMode?.('town')),
        smallPill('jr.standing.atlas', 88, 0, 38, v.atlas.words.atlasTab, false, () => v.onStandingMode?.('atlas')),
      );
    } else if (v.townRoster) {
      left.splice(
        0,
        1,
        pageHeading({ x: 0, y: 0, w: PW - 40, text: cut(v.peoples[v.people].name, PW - 40) }),
        smallPill('jr.standing.town', PW - 38, 0, 38, v.townRoster.words.townTab, false, () => v.onStandingMode?.('town')),
      );
    } else if (v.atlas) {
      left.splice(
        0,
        1,
        pageHeading({ x: 0, y: 0, w: PW - 40, text: cut(v.peoples[v.people].name, PW - 40) }),
        smallPill('jr.standing.atlas', PW - 38, 0, 38, v.atlas.words.atlasTab, false, () => v.onStandingMode?.('atlas')),
      );
    }
  }
  return { left, right: pages[part * 2 + 1] ?? [] };
}

/** The crew list's columns: the mark of one's own row at 1, the head at 6, the name 3 past the head. */
const CREW_HEAD_X = 6;
const CREW_NAME_X = CREW_HEAD_X + HEAD_SIZE + 3;
const WORN_SLOTS: SilhouetteName[] = ['head', 'body', 'legs', 'trinket', 'trinket'];

function crewPages(v: JournalView): { left: Node[]; right: Node[] } {
  if (v.crewMode === 'build' && v.loadout) return loadoutPages(v.loadout);
  if (v.crewMode === 'presets' && v.buildPresets) return buildPresetsPages(v.buildPresets);
  if (v.crewMode === 'forge' && v.forgePlanner) return forgePlannerPages(v.forgePlanner);
  if (v.crewMode === 'milestones' && v.milestones) return milestonesPages(v.milestones);
  if (v.crewMode === 'lore' && v.lore) return loreCodexPages(v.lore);
  const w = v.words;
  const col = Math.max(measure(w.level), measure(w.away));
  const hasBuild = Boolean(v.loadout && v.onCrewMode);
  const hasMilestones = Boolean(v.milestones && v.onCrewMode);
  const left: Node[] = hasBuild && hasMilestones
    ? [
      pageHeading({ x: 0, y: 0, w: 30, text: cut(w.crew, 30) }),
      smallPill('jr.crew.build', 32, 0, 31, v.loadout!.words.buildTab, false, () => v.onCrewMode?.('build')),
      smallPill('jr.crew.milestones', 65, 0, 31, v.milestones!.words.milestonesTab, false, () => v.onCrewMode?.('milestones')),
      inkLine(98, 0, 28, cut(w.level, 28), 'ink.faded', true),
    ]
    : hasBuild
      ? [
        pageHeading({ x: 0, y: 0, w: 38, text: cut(w.crew, 38) }),
        smallPill('jr.crew.build', 40, 0, 36, v.loadout!.words.buildTab, false, () => v.onCrewMode?.('build')),
        inkLine(78, 0, PW - 80, w.level, 'ink.faded', true),
      ]
      : hasMilestones
        ? [
          pageHeading({ x: 0, y: 0, w: 38, text: cut(w.crew, 38) }),
          smallPill('jr.crew.milestones', 40, 0, 36, v.milestones!.words.milestonesTab, false, () => v.onCrewMode?.('milestones')),
          inkLine(78, 0, PW - 80, w.level, 'ink.faded', true),
        ]
        : [pageHeading({ x: 0, y: 0, w: PW, text: w.crew }), inkLine(0, 0, PW - 2, w.level, 'ink.faded', true)];
  v.crew.forEach((m, i) => {
    const name = cut(m.name, PW - 2 - col - 6 - CREW_NAME_X);
    const head = (m.online ? HEADS : AWAY_HEADS)[(m.seat - 1) % 8];
    left.push(pageRow({
      id: `jr.member.${i}`, x: 0, y: 14 + i * 12, w: PW, h: 12, chosen: i === v.member, onChoose: () => v.onChoose(i),
      paint: (g) => {
        if (m.self) g.text('{step}', 1, 1, 'ink');
        if (m.fallen) paintHead(g, m.seat, CREW_HEAD_X, 1, true); else g.map(head, CREW_HEAD_X, 1);
        g.text(m.right, PW - 2 - measure(m.right), 1, m.online ? 'ink' : 'ink.faded');
        g.text(name, CREW_NAME_X, 1, m.online ? 'ink' : 'ink.faded');
      },
    }));
  });
  const m = v.crew[v.member];
  if (!m) return { left, right: [] };
  const listEnd = 14 + v.crew.length * 12, room = PAGE_BOTTOM - PAGE_TEXT.top - listEnd - 8;
  const big = room >= 86, sz = big ? 'large' : 'small', fig = FIGURE_SIZE[sz];
  const ww = fig.w + 24, wh = fig.h + 12;
  if (room >= wh + 2) {
    const fx = Math.floor((ww - 2 - fig.w) / 2), fy = wh - 2 - 8 - fig.h + 1;
    const fl = floor(0, wh - 2 - 8, ww - 2, 8, fx + Math.floor(fig.w / 2));
    const fg = figure(fx, fy, sz, m.body, m.seat);
    left.push(frameWell({
      x: Math.floor((PW - ww) / 2), y: listEnd + 8 + Math.floor((room - wh) / 2), w: ww, h: wh, host: 'clay', floor: 'clay.sh',
      kids: [{
        x: 0, y: 0, w: ww - 2, h: wh - 2,
        paint: (s, live) => {
          s.translate(fl.x, fl.y);
          fl.paint?.(s, live);
          s.translate(fg.x - fl.x, fg.y - fl.y);
          fg.paint?.(s, live);
          s.translate(-fg.x, -fg.y);
        },
      }],
    }));
  }
  const head = (m.online ? HEADS : AWAY_HEADS)[(m.seat - 1) % 8];
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(m.name, PW) }),
    { x: 0, y: 14, w: HEAD_SIZE, h: HEAD_SIZE, paint: (g) => { if (m.fallen) paintHead(g, m.seat, 0, 0, true); else g.map(head, 0, 0); } },
    ...m.lines.slice(0, 2).map((l, k) => inkLine(14, 14 + k * 10, PW - 14, l.text, l.c)),
  ];
  let y = 34;
  if (m.where) { right.push(whereLine(14, 34, PW - 14, m.where, 1)); y += 10; }
  y += 4;
  right.push(inkLine(0, y, PW, w.worn));
  m.worn.forEach((icon, k) => {
    right.push({ x: k * 18, y: y + 10, w: 18, h: 18, paint: (g, live) => paintSlot(g, { ramp: 'clay', stack: icon ? { icon, n: 1 } : null, silhouette: WORN_SLOTS[k] }, live) });
  });
  const names = para(0, y + 30, PW, m.wornNames, 'ink.faded', 2);
  right.push(names);
  const sy = y + 30 + Math.max(10, names.h) + 4;
  right.push(inkLine(0, sy, PW, w.skills));
  m.trees.forEach((t, k) => {
    right.push({
      x: k * 18, y: sy + 10, w: 18, h: 28, takes: true, tip: () => ({ lines: [{ text: t.tip, c: 'salt' }], delay: 0.2 }),
      paint: (g, live) => {
        paintSlot(g, t.ranks ? { ramp: 'clay', stack: { icon: t.icon, n: t.ranks } } : { ramp: 'clay', missing: t.icon }, live);
        if (t.ranks === 1) g.text('1', 12, 8, 'salt');
        const n = t.nodes.length, cols = Math.min(4, n), rows = Math.ceil(n / 4);
        if (!n) return;
        const sw = cols * 4 + 1, sx = Math.floor((18 - sw) / 2);
        g.fill(sx, 19, sw, rows * 4 + 1, 'root.0');
        t.nodes.forEach((r, i) => g.fill(sx + 1 + (i % 4) * 4, 20 + Math.floor(i / 4) * 4, 3, 3, r > 0 ? 'ember' : 'root.2'));
      },
    });
  });
  return { left, right };
}

/** The leaves of the book before each section, the Guide's chapters first: the pages run on as one book's do. */
function leaves(v: JournalView): number[] {
  const guideN = v.chapters.length;
  const awkN = v.awakening ? AWAKENING_SPREADS : 1;
  const askedN = askedBreaks(v).length;
  const peoplesN = Math.max(1, standingSpreads(v).reduce((a, b) => a + b, 0));
  return [0, guideN, guideN + awkN, guideN + awkN + askedN, guideN + awkN + askedN + peoplesN];
}

export const journalScreen: Screen<JournalView> = (v, ui) => {
  const si = SECTIONS.indexOf(v.section);
  const sec = v.section;
  firstFocus(ui, 'journal', null);

  const awkSpread = Math.max(0, Math.min(AWAKENING_SPREADS - 1, v.awakeningSpread ?? 0));
  const awkRow = v.awakeningRow ?? 0;
  const awkScroll = v.awakeningScroll ?? 0;

  const pages = sec === 'guide' ? guidePages(v)
    : sec === 'awakening' ? (v.awakening ? awakeningPages(v.awakening, awkSpread, awkRow, awkScroll, (i) => v.onAwakeningRow?.(i), (d) => v.onAwakeningScroll?.(d)) : { left: [], right: [] })
    : sec === 'asked' ? askedPages(v)
    : sec === 'standing' ? standingPages(v)
    : crewPages(v);

  const entries = sec === 'asked' ? askedEntries(v) : [];
  const selU = sec === 'asked' ? askedSelectedUnified(v) : 0;

  const inRecipes = sec === 'guide' && v.guideMode === 'recipes' && !!v.recipes;
  const inBestiary = sec === 'guide' && v.guideMode === 'bestiary' && !!v.bestiary;
  const inEncounters = sec === 'guide' && v.guideMode === 'encounters' && !!v.encounters;
  const inCrucible = sec === 'guide' && v.guideMode === 'crucible' && !!v.crucible;
  const inTown = sec === 'standing' && v.standingMode === 'town' && !!v.townRoster;
  const inAtlas = sec === 'standing' && v.standingMode === 'atlas' && !!v.atlas;
  const inStudio = sec === 'standing' && v.standingMode === 'studio' && !!v.jukebox;
  const inShrines = sec === 'standing' && v.standingMode === 'shrines' && !!v.shrines;
  const inReliquary = sec === 'standing' && v.standingMode === 'reliquary' && !!v.reliquary;
  const inGrimoire = sec === 'standing' && v.standingMode === 'grimoire' && !!v.grimoire;
  const inExpeditions = sec === 'standing' && v.standingMode === 'expeditions' && !!v.expeditions;
  const inVaults = sec === 'standing' && v.standingMode === 'vaults' && !!v.vaults;
  const inSanctum = sec === 'standing' && v.standingMode === 'sanctum' && !!v.sanctum;
  const inAtelier = sec === 'standing' && v.standingMode === 'atelier' && !!v.atelier;
  const inArmory = sec === 'standing' && v.standingMode === 'armory' && !!v.armory;
  const inHorizon = sec === 'standing' && v.standingMode === 'horizon' && !!v.horizon;
  const inVanguard = sec === 'standing' && v.standingMode === 'vanguard' && !!v.vanguard;
  const inZenith = sec === 'standing' && v.standingMode === 'zenith' && !!v.zenith;
  const inDominion = sec === 'standing' && v.standingMode === 'dominion' && !!v.dominion;
  const inFirmament = sec === 'standing' && v.standingMode === 'firmament' && !!v.firmament;
  const inBastion = sec === 'standing' && v.standingMode === 'bastion' && !!v.bastion;
  const inWellspring = sec === 'standing' && v.standingMode === 'wellspring' && !!v.wellspring;
  const inChronicle = sec === 'standing' && v.standingMode === 'chronicle' && !!v.chronicle;
  const inRequiem = sec === 'standing' && v.standingMode === 'requiem' && !!v.requiem;
  const inSolstice = sec === 'standing' && v.standingMode === 'solstice' && !!v.solstice;
  const inVesper = sec === 'standing' && v.standingMode === 'vesper' && !!v.vesper;
  const inAegis = sec === 'standing' && v.standingMode === 'aegis' && !!v.aegis;
  const inBeacon = sec === 'standing' && v.standingMode === 'beacon' && !!v.beacon;
  const inEclipse = sec === 'standing' && v.standingMode === 'eclipse' && !!v.eclipse;
  const inHalcyon = sec === 'standing' && v.standingMode === 'halcyon' && !!v.halcyon;
  const inSolarium = sec === 'standing' && v.standingMode === 'solarium' && !!v.solarium;
  const inMeridian = sec === 'standing' && v.standingMode === 'meridian' && !!v.meridian;
  const inAstrolabe = sec === 'standing' && v.standingMode === 'astrolabe' && !!v.astrolabe;
  const inPrismarium = sec === 'standing' && v.standingMode === 'prismarium' && !!v.prismarium;
  const inReliquarium = sec === 'standing' && v.standingMode === 'reliquarium' && !!v.reliquarium;
  const inLoadout = sec === 'crew' && v.crewMode === 'build' && !!v.loadout;
  const inPresets = sec === 'crew' && v.crewMode === 'presets' && !!v.buildPresets;
  const inForge = sec === 'crew' && v.crewMode === 'forge' && !!v.forgePlanner;
  const inMilestones = sec === 'crew' && v.crewMode === 'milestones' && !!v.milestones;
  const inLore = sec === 'crew' && v.crewMode === 'lore' && !!v.lore;

  const rows = inRecipes ? v.recipes!.items.length
    : inBestiary ? v.bestiary!.items.length
    : inEncounters ? v.encounters!.items.length
    : inCrucible ? v.crucible!.events.length
    : inTown ? v.townRoster!.rows.length
    : inAtlas ? v.atlas!.rows.length
    : inStudio ? v.jukebox!.rows.length
    : inShrines ? v.shrines!.portals.length
    : inReliquary ? v.reliquary!.rows.length
    : inGrimoire ? v.grimoire!.echoes.length
    : inExpeditions ? v.expeditions!.traps.length
    : inVaults ? v.vaults!.wards.length
    : inSanctum ? v.sanctum!.arts.length
    : inAtelier ? Math.max(v.atelier!.tethers.length, v.atelier!.workshops.length)
    : inArmory ? Math.max(v.armory!.forms.length, v.armory!.trophies.length)
    : inHorizon ? Math.max(v.horizon!.novas.length, v.horizon!.beacons.length)
    : inVanguard ? Math.max(v.vanguard!.waves.length, v.vanguard!.docks.length)
    : inZenith ? Math.max(v.zenith!.summons.length, v.zenith!.relics.length)
    : inDominion ? Math.max(v.dominion!.fields.length, v.dominion!.bridges.length)
    : inFirmament ? Math.max(v.firmament!.meteors.length, v.firmament!.observatories.length)
    : inBastion ? Math.max(v.bastion!.tears.length, v.bastion!.gates.length)
    : inWellspring ? Math.max(v.wellspring!.bursts.length, v.wellspring!.fountains.length)
    : inChronicle ? Math.max(v.chronicle!.chains.length, v.chronicle!.towers.length)
    : inRequiem ? Math.max(v.requiem!.executions.length, v.requiem!.monuments.length)
    : inSolstice ? Math.max(v.solstice!.pulses.length, v.solstice!.pavilions.length)
    : inVesper ? Math.max(v.vesper!.slashes.length, v.vesper!.spires.length)
    : inAegis ? Math.max(v.aegis!.domes.length, v.aegis!.braziers.length)
    : inBeacon ? Math.max(v.beacon!.volleys.length, v.beacon!.archways.length)
    : inEclipse ? Math.max(v.eclipse!.pillars.length, v.eclipse!.obelisks.length)
    : inHalcyon ? Math.max(v.halcyon!.vortexes.length, v.halcyon!.trees.length)
    : inSolarium ? Math.max(v.solarium!.comets.length, v.solarium!.cairns.length)
    : inMeridian ? Math.max(v.meridian!.seals.length, v.meridian!.sundials.length)
    : inAstrolabe ? Math.max(v.astrolabe!.halos.length, v.astrolabe!.orreries.length)
    : inPrismarium ? Math.max(v.prismarium!.beams.length, v.prismarium!.beacons.length)
    : inReliquarium ? Math.max(v.reliquarium!.glyphs.length, v.reliquarium!.reliquaries.length)
    : inLoadout ? v.loadout!.trials.rows.length
    : inPresets ? v.buildPresets!.slots.length
    : inForge ? v.forgePlanner!.slots.length
    : inMilestones ? v.milestones!.rows.length
    : inLore ? (v.lore!.activeCategory === 'ledger' ? 0 : v.lore!.entries.length)
    : sec === 'guide' ? v.chapters[v.chapter].steps.length
    : sec === 'awakening' ? (v.awakening ? awakeningRowCount(v.awakening, awkSpread) : 0)
    : sec === 'asked' ? entries.length
    : sec === 'crew' ? v.crew.length : 0;
  const chosen = inRecipes ? v.recipes!.row
    : inBestiary ? v.bestiary!.row
    : inEncounters ? v.encounters!.row
    : inCrucible ? v.crucible!.events.findIndex((ev) => ev.id === v.crucible!.trackedEventId)
    : inTown ? v.townRoster!.rowIdx
    : inAtlas ? v.atlas!.rowIdx
    : inStudio ? v.jukebox!.rowIdx
    : inShrines ? v.shrines!.portals.findIndex((p) => p.id === v.shrines!.focusedPortalId)
    : inReliquary ? v.reliquary!.rowIdx
    : inGrimoire ? Math.max(0, v.grimoire!.echoes.findIndex((ec) => ec.id === v.grimoire!.selectedEchoId))
    : inExpeditions ? (v.expeditions!.pinnedTrapId ? v.expeditions!.traps.findIndex((tr) => tr.id === v.expeditions!.pinnedTrapId) : -1)
    : inVaults ? (v.vaults!.pinnedWardId ? v.vaults!.wards.findIndex((wd) => wd.id === v.vaults!.pinnedWardId) : -1)
    : inSanctum ? (v.sanctum!.selectedArtId ? v.sanctum!.arts.findIndex((ar) => ar.id === v.sanctum!.selectedArtId) : -1)
    : inAtelier ? (v.atelier!.selectedTetherId ? v.atelier!.tethers.findIndex((th) => th.id === v.atelier!.selectedTetherId) : -1)
    : inArmory ? (v.armory!.pinnedFormId ? v.armory!.forms.findIndex((fm) => fm.id === v.armory!.pinnedFormId) : -1)
    : inHorizon ? (v.horizon!.selectedNovaId ? v.horizon!.novas.findIndex((nv) => nv.id === v.horizon!.selectedNovaId) : -1)
    : inVanguard ? (v.vanguard!.selectedWaveId ? v.vanguard!.waves.findIndex((wv) => wv.id === v.vanguard!.selectedWaveId) : -1)
    : inZenith ? (v.zenith!.selectedSummonId ? v.zenith!.summons.findIndex((sm) => sm.id === v.zenith!.selectedSummonId) : -1)
    : inDominion ? (v.dominion!.selectedFieldId ? v.dominion!.fields.findIndex((fl) => fl.id === v.dominion!.selectedFieldId) : -1)
    : inFirmament ? (v.firmament!.selectedMeteorId ? v.firmament!.meteors.findIndex((mt) => mt.id === v.firmament!.selectedMeteorId) : -1)
    : inBastion ? (v.bastion!.selectedTearId ? v.bastion!.tears.findIndex((rt) => rt.id === v.bastion!.selectedTearId) : -1)
    : inWellspring ? (v.wellspring!.selectedBurstId ? v.wellspring!.bursts.findIndex((pb) => pb.id === v.wellspring!.selectedBurstId) : -1)
    : inChronicle ? (v.chronicle!.selectedChainId ? v.chronicle!.chains.findIndex((cn) => cn.id === v.chronicle!.selectedChainId) : -1)
    : inRequiem ? (v.requiem!.selectedExecutionId ? v.requiem!.executions.findIndex((ex) => ex.id === v.requiem!.selectedExecutionId) : -1)
    : inSolstice ? (v.solstice!.selectedPulseId ? v.solstice!.pulses.findIndex((pw) => pw.id === v.solstice!.selectedPulseId) : -1)
    : inVesper ? (v.vesper!.selectedSlashId ? v.vesper!.slashes.findIndex((sl) => sl.id === v.vesper!.selectedSlashId) : -1)
    : inAegis ? (v.aegis!.selectedDomeId ? v.aegis!.domes.findIndex((dm) => dm.id === v.aegis!.selectedDomeId) : -1)
    : inBeacon ? (v.beacon!.selectedVolleyId ? v.beacon!.volleys.findIndex((vl) => vl.id === v.beacon!.selectedVolleyId) : -1)
    : inEclipse ? (v.eclipse!.selectedPillarId ? v.eclipse!.pillars.findIndex((np) => np.id === v.eclipse!.selectedPillarId) : -1)
    : inHalcyon ? (v.halcyon!.selectedVortexId ? v.halcyon!.vortexes.findIndex((vx) => vx.id === v.halcyon!.selectedVortexId) : -1)
    : inSolarium ? (v.solarium!.selectedCometId ? v.solarium!.comets.findIndex((cm) => cm.id === v.solarium!.selectedCometId) : -1)
    : inMeridian ? (v.meridian!.selectedSealId ? v.meridian!.seals.findIndex((sl) => sl.id === v.meridian!.selectedSealId) : -1)
    : inAstrolabe ? (v.astrolabe!.selectedHaloId ? v.astrolabe!.halos.findIndex((hl) => hl.id === v.astrolabe!.selectedHaloId) : -1)
    : inPrismarium ? (v.prismarium!.selectedBeamId ? v.prismarium!.beams.findIndex((bm) => bm.id === v.prismarium!.selectedBeamId) : -1)
    : inReliquarium ? (v.reliquarium!.selectedGlyphId ? v.reliquarium!.glyphs.findIndex((gl) => gl.id === v.reliquarium!.selectedGlyphId) : -1)
    : inLoadout ? v.loadout!.trials.selectedIdx
    : inPresets ? Math.max(0, v.buildPresets!.slots.findIndex((s) => s.id === v.buildPresets!.selectedSlotId))
    : inForge ? Math.max(0, v.forgePlanner!.slots.findIndex((s) => s.id === v.forgePlanner!.selectedSlot))
    : inMilestones ? v.milestones!.rowIdx
    : inLore ? v.lore!.rowIdx
    : sec === 'guide' ? v.step
    : sec === 'awakening' ? awkRow
    : sec === 'asked' ? Math.max(0, selU)
    : v.member;

  const selectAskedUnified = (u: number) => {
    const e = entries[u];
    if (!e) return;
    if (e.kind === 'bounty') {
      v.onBountyChoose?.(e.idx);
      ui.focusOn(`jr.bounty.${e.idx}`, true);
    } else {
      v.onBountyChoose?.(-1);
      v.onChoose(e.idx);
      ui.focusOn(`jr.ask.${e.idx}`, true);
    }
  };

  const spreads = inRecipes || inBestiary || inEncounters || inCrucible || inTown || inAtlas || inStudio || inShrines || inReliquary || inGrimoire || inExpeditions || inVaults || inSanctum || inAtelier || inArmory || inHorizon || inVanguard || inZenith || inDominion || inFirmament || inBastion || inWellspring || inChronicle || inRequiem || inSolstice || inVesper || inAegis || inBeacon || inEclipse || inHalcyon || inSolarium || inMeridian || inAstrolabe || inPrismarium || inReliquarium ? 1
    : sec === 'guide' ? v.chapters.length
    : sec === 'awakening' ? (v.awakening ? AWAKENING_SPREADS : 1)
    : sec === 'asked' ? askedBreaks(v).length
    : sec === 'standing' ? standingSpreads(v).reduce((a, b) => a + b, 0) : 1;
  const at = inRecipes || inBestiary || inEncounters || inCrucible || inTown || inAtlas || inStudio || inShrines || inReliquary || inGrimoire || inExpeditions || inVaults || inSanctum || inAtelier || inArmory || inHorizon || inVanguard || inZenith || inDominion || inFirmament || inBastion || inWellspring || inChronicle || inRequiem || inSolstice || inVesper || inAegis || inBeacon || inEclipse || inHalcyon || inSolarium || inMeridian || inAstrolabe || inPrismarium || inReliquarium ? 0
    : sec === 'guide' ? v.chapter
    : sec === 'awakening' ? awkSpread
    : sec === 'asked' ? askedPageFor(v, Math.max(0, selU))
    : sec === 'standing' ? standingSpreads(v).slice(0, v.people).reduce((a, b) => a + b, 0) + standingAt.part : 0;

  const turn = (i: number) => {
    ui.cue('page');
    if (sec === 'asked') {
      const br = askedBreaks(v);
      selectAskedUnified(Math.min(entries.length - 1, br[i] ?? 0));
    } else if (sec === 'standing') {
      const sp = standingSpreads(v);
      let k = 0;
      while (k < sp.length - 1 && i >= sp[k]) i -= sp[k++];
      if (k !== v.people) v.onPage(k);
      standingAt.people = k; standingAt.part = i;
      ui.invalidate();
    } else v.onPage(i);
  };

  const leaf = leaves(v)[si] + at;
  const pos = centred(ui.w, ui.h, BOOK_W, BOOK_H);
  const sections: Section[] = v.words.tabs.map((name, i) => ({ id: `jr.rb.${SECTIONS[i]}`, name, icon: ICONS[i] }));
  const bk = book({
    id: 'jr.book', x: pos.x, y: Math.max(pos.y, BOOK_TABS + 3), sections, chosen: si,
    onSection: (i) => { ui.cue('page'); v.onSection(SECTIONS[i]); },
    pages: [leaf * 2 + 1, leaf * 2 + 2],
    prev: at > 0 ? () => turn(at - 1) : undefined,
    next: at < spreads - 1 ? () => turn(at + 1) : undefined,
    left: pages.left, right: pages.right,
  });
  return {
    id: 'journal', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [bk],
    on: {
      key: (e: KeyEv) => {
        if (v.onClose && (e.key === 'Escape' || e.key === 'g' || e.key === 'G')) { v.onClose(); return true; }
        if (inCrucible && e.key >= '1' && e.key <= '5') {
          const tierId = CRUCIBLE_TIER_KEYS[Number(e.key) - 1];
          if (tierId) {
            ui.cue('page');
            v.crucible!.onSelectTier(tierId);
            ui.focusOn(`cr.tier.${tierId}`, true);
            return true;
          }
        }
        if (inPresets && e.key >= '1' && e.key <= '4') {
          const slotId = BUILD_ARCHETYPE_KEYS[Number(e.key) - 1];
          if (slotId) {
            ui.cue('page');
            v.buildPresets!.onSelectSlot(slotId);
            ui.focusOn(`bp.slot.${slotId}`, true);
            return true;
          }
        }
        if (inForge && e.key >= '0' && e.key <= '5') {
          const rk = FORGE_RANK_KEYS[Number(e.key)];
          if (rk !== undefined) {
            ui.cue('page');
            v.forgePlanner!.onSelectRank(rk);
            ui.focusOn(`fp.rank.${rk}`, true);
            return true;
          }
        }
        if (inLore && e.key >= '1' && e.key <= '4') {
          const cat = LORE_CATEGORY_KEYS[Number(e.key) - 1];
          if (cat) {
            ui.cue('page');
            v.lore!.onCategory(cat);
            return true;
          }
        }
        if (inStudio && e.key >= '1' && e.key <= '4') {
          const realm = JUKEBOX_REALM_KEYS[Number(e.key) - 1];
          if (realm) {
            ui.cue('page');
            v.jukebox!.onRealm(realm);
            return true;
          }
        }
        if (inShrines && e.key >= '1' && e.key <= '4') {
          const shrineId = WAYSHRINE_KEYS[Number(e.key) - 1];
          if (shrineId) {
            ui.cue('page');
            v.shrines!.onTrackShrine(shrineId);
            ui.focusOn(`sh.card.${shrineId}`, true);
            return true;
          }
        }
        if (inReliquary && e.key >= '1' && e.key <= '4') {
          const stallId = MARKET_STALL_KEYS[Number(e.key) - 1];
          if (stallId) {
            ui.cue('page');
            v.reliquary!.onSelectStall(stallId);
            v.reliquary!.onTrackStall(stallId);
            ui.focusOn(`mr.stall.${stallId}`, true);
            return true;
          }
        }
        if (inReliquary && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus && curFocus.startsWith('mr.stall.')) {
            const stallId = curFocus.slice('mr.stall.'.length) as (typeof MARKET_STALL_KEYS)[number];
            if (MARKET_STALL_KEYS.includes(stallId)) {
              ui.cue('page');
              v.reliquary!.onSelectStall(stallId);
              v.reliquary!.onTrackStall(stallId);
              return true;
            }
          }
          const rowsList = v.reliquary!.rows;
          const selRow = rowsList.length
            ? rowsList[Math.max(0, Math.min(rowsList.length - 1, v.reliquary!.rowIdx))]
            : null;
          if (selRow) {
            ui.cue('page');
            v.reliquary!.onPinPedestal(selRow.id);
            return true;
          }
          if (v.reliquary!.selectedStallId) {
            ui.cue('page');
            v.reliquary!.onTrackStall(v.reliquary!.selectedStallId);
            return true;
          }
        }
        if (inGrimoire && e.key >= '1' && e.key <= '4') {
          const infId = INFUSION_KEYS[Number(e.key) - 1];
          if (infId) {
            ui.cue('page');
            v.grimoire!.onBindInfusion(infId);
            ui.focusOn(`gr.inf.${infId}`, true);
            return true;
          }
        }
        if (inGrimoire && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus && curFocus.startsWith('gr.inf.')) {
            const infId = curFocus.slice('gr.inf.'.length) as (typeof INFUSION_KEYS)[number];
            if (INFUSION_KEYS.includes(infId)) {
              ui.cue('page');
              v.grimoire!.onBindInfusion(infId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('gr.echo.')) {
            const echoId = curFocus.slice('gr.echo.'.length) as (typeof ECHO_SUMMON_KEYS)[number];
            if (ECHO_SUMMON_KEYS.includes(echoId)) {
              ui.cue('page');
              v.grimoire!.onAttuneEcho(echoId);
              return true;
            }
          }
          if (v.grimoire!.selectedEchoId) {
            ui.cue('page');
            v.grimoire!.onAttuneEcho(v.grimoire!.selectedEchoId);
            return true;
          }
          if (v.grimoire!.activeInfusionId) {
            ui.cue('page');
            v.grimoire!.onBindInfusion(v.grimoire!.activeInfusionId);
            return true;
          }
        }
        if (inExpeditions && e.key >= '1' && e.key <= '4') {
          const ruinId = BIOME_RUIN_KEYS[Number(e.key) - 1];
          if (ruinId) {
            ui.cue('page');
            v.expeditions!.onTrackRuin(ruinId);
            ui.focusOn(`ex.ruin.${ruinId}`, true);
            return true;
          }
        }
        if (inExpeditions && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus && curFocus.startsWith('ex.ruin.')) {
            const ruinId = curFocus.slice('ex.ruin.'.length) as (typeof BIOME_RUIN_KEYS)[number];
            if (BIOME_RUIN_KEYS.includes(ruinId)) {
              ui.cue('page');
              v.expeditions!.onTrackRuin(ruinId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ex.trap.')) {
            const trapId = curFocus.slice('ex.trap.'.length) as (typeof DUNGEON_TRAP_KEYS)[number];
            if (DUNGEON_TRAP_KEYS.includes(trapId)) {
              ui.cue('page');
              v.expeditions!.onPinCounter(trapId);
              return true;
            }
          }
          if (v.expeditions!.pinnedTrapId) {
            ui.cue('page');
            v.expeditions!.onPinCounter(v.expeditions!.pinnedTrapId);
            return true;
          }
          if (v.expeditions!.trackedRuinId) {
            ui.cue('page');
            v.expeditions!.onTrackRuin(v.expeditions!.trackedRuinId);
            return true;
          }
        }
        if (inVaults && e.key >= '1' && e.key <= '4') {
          const cacheId = TREASURE_CACHE_KEYS[Number(e.key) - 1];
          if (cacheId) {
            ui.cue('page');
            v.vaults!.onTrackCache(cacheId);
            ui.focusOn(`vt.cache.${cacheId}`, true);
            return true;
          }
        }
        if (inVaults && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus && curFocus.startsWith('vt.cache.')) {
            const cacheId = curFocus.slice('vt.cache.'.length) as (typeof TREASURE_CACHE_KEYS)[number];
            if (TREASURE_CACHE_KEYS.includes(cacheId)) {
              ui.cue('page');
              v.vaults!.onTrackCache(cacheId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vt.ward.')) {
            const wardId = curFocus.slice('vt.ward.'.length) as (typeof WARD_BARRIER_KEYS)[number];
            if (WARD_BARRIER_KEYS.includes(wardId)) {
              ui.cue('page');
              v.vaults!.onPinWard(wardId);
              return true;
            }
          }
          if (v.vaults!.pinnedWardId) {
            ui.cue('page');
            v.vaults!.onPinWard(v.vaults!.pinnedWardId);
            return true;
          }
          if (v.vaults!.trackedCacheId) {
            ui.cue('page');
            v.vaults!.onTrackCache(v.vaults!.trackedCacheId);
            return true;
          }
        }
        if (inSanctum && e.key >= '1' && e.key <= '4') {
          const camp = v.sanctum!.camps[Number(e.key) - 1];
          if (camp) {
            ui.cue('page');
            v.sanctum!.onTrackCamp(camp.id);
            ui.focusOn(`sn.camp.${camp.id}`, true);
          }
          return true;
        }
        if (inSanctum && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus && curFocus.startsWith('sn.camp.')) {
            const campId = curFocus.slice('sn.camp.'.length) as (typeof CAMP_SHRINE_KEYS)[number];
            if (CAMP_SHRINE_KEYS.includes(campId)) {
              ui.cue('page');
              v.sanctum!.onTrackCamp(campId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sn.art.')) {
            const artId = curFocus.slice('sn.art.'.length) as (typeof ORBITAL_ART_KEYS)[number];
            if (ORBITAL_ART_KEYS.includes(artId)) {
              ui.cue('page');
              v.sanctum!.onSelectArt(artId);
              return true;
            }
          }
          if (v.sanctum!.selectedArtId) {
            ui.cue('page');
            v.sanctum!.onSelectArt(v.sanctum!.selectedArtId);
            return true;
          }
          if (v.sanctum!.trackedCampId) {
            ui.cue('page');
            v.sanctum!.onTrackCamp(v.sanctum!.trackedCampId);
            return true;
          }
        }
        if (inAtelier && e.key >= '1' && e.key <= '4') {
          const ws = v.atelier!.workshops[Number(e.key) - 1];
          if (ws) {
            ui.cue('page');
            v.atelier!.onSelectWorkshop(ws.id);
            ui.focusOn(`at.ws.${ws.id}`, true);
          }
          return true;
        }
        if (inAtelier && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'at.tab.atlas') {
            ui.cue('page');
            v.atelier!.onAtlasMode();
            return true;
          }
          if (curFocus === 'at.tab.vaults') {
            ui.cue('page');
            v.atelier!.onVaultsMode();
            return true;
          }
          if (curFocus === 'at.tab.sanctum') {
            ui.cue('page');
            v.atelier!.onSanctumMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('at.wf.')) {
            const wf = curFocus.slice('at.wf.'.length) as (typeof WORKSHOP_FILTER_KEYS)[number];
            if (WORKSHOP_FILTER_KEYS.includes(wf)) {
              ui.cue('page');
              v.atelier!.onWorkshopFilter(wf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('at.tf.')) {
            const tf = curFocus.slice('at.tf.'.length) as (typeof TETHER_FILTER_KEYS)[number];
            if (TETHER_FILTER_KEYS.includes(tf)) {
              ui.cue('page');
              v.atelier!.onTetherFilter(tf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('at.ws.')) {
            const wsId = curFocus.slice('at.ws.'.length) as (typeof WORKSHOP_KEYS)[number];
            if (WORKSHOP_KEYS.includes(wsId)) {
              ui.cue('page');
              v.atelier!.onSelectWorkshop(wsId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('at.th.')) {
            const thId = curFocus.slice('at.th.'.length) as (typeof ARC_TETHER_KEYS)[number];
            if (ARC_TETHER_KEYS.includes(thId)) {
              ui.cue('page');
              v.atelier!.onSelectTether(thId);
              return true;
            }
          }
          if (v.atelier!.selectedTetherId) {
            ui.cue('page');
            v.atelier!.onSelectTether(v.atelier!.selectedTetherId);
            return true;
          }
          if (v.atelier!.selectedWorkshopId) {
            ui.cue('page');
            v.atelier!.onSelectWorkshop(v.atelier!.selectedWorkshopId);
            return true;
          }
        }
        if (inArmory && e.key >= '1' && e.key <= '4') {
          const tr = v.armory!.trophies[Number(e.key) - 1];
          if (tr) {
            ui.cue('page');
            v.armory!.onSelectTrophy(tr.id);
            ui.focusOn(`ar.tr.${tr.id}`, true);
          }
          return true;
        }
        if (inArmory && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'ar.tab.atlas') {
            ui.cue('page');
            v.armory!.onAtlasMode();
            return true;
          }
          if (curFocus === 'ar.tab.sanctum') {
            ui.cue('page');
            v.armory!.onSanctumMode();
            return true;
          }
          if (curFocus === 'ar.tab.atelier') {
            ui.cue('page');
            v.armory!.onAtelierMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('ar.tf.')) {
            const tf = curFocus.slice('ar.tf.'.length) as (typeof TROPHY_FILTER_KEYS)[number];
            if (TROPHY_FILTER_KEYS.includes(tf)) {
              ui.cue('page');
              v.armory!.onTrophyFilter(tf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ar.ef.')) {
            const ef = curFocus.slice('ar.ef.'.length) as (typeof ARSENAL_FILTER_KEYS)[number];
            if (ARSENAL_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.armory!.onArsenalFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ar.tr.')) {
            const trId = curFocus.slice('ar.tr.'.length) as (typeof BOSS_TROPHY_KEYS)[number];
            if (BOSS_TROPHY_KEYS.includes(trId)) {
              ui.cue('page');
              v.armory!.onSelectTrophy(trId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ar.fm.')) {
            const fmId = curFocus.slice('ar.fm.'.length) as (typeof ARSENAL_FORM_KEYS)[number];
            if (ARSENAL_FORM_KEYS.includes(fmId)) {
              ui.cue('page');
              v.armory!.onPinForm(fmId);
              return true;
            }
          }
          if (v.armory!.pinnedFormId) {
            ui.cue('page');
            v.armory!.onPinForm(v.armory!.pinnedFormId);
            return true;
          }
          if (v.armory!.selectedTrophyId) {
            ui.cue('page');
            v.armory!.onSelectTrophy(v.armory!.selectedTrophyId);
            return true;
          }
        }
        if (inHorizon && e.key >= '1' && e.key <= '4') {
          const bc = v.horizon!.beacons[Number(e.key) - 1];
          if (bc) {
            ui.cue('page');
            v.horizon!.onSelectBeacon(bc.id);
            ui.focusOn(`hz.bc.${bc.id}`, true);
          }
          return true;
        }
        if (inHorizon && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'hz.tab.atlas') {
            ui.cue('page');
            v.horizon!.onAtlasMode();
            return true;
          }
          if (curFocus === 'hz.tab.atelier') {
            ui.cue('page');
            v.horizon!.onAtelierMode();
            return true;
          }
          if (curFocus === 'hz.tab.armory') {
            ui.cue('page');
            v.horizon!.onArmoryMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('hz.bf.')) {
            const bf = curFocus.slice('hz.bf.'.length) as (typeof WAYBEACON_FILTER_KEYS)[number];
            if (WAYBEACON_FILTER_KEYS.includes(bf)) {
              ui.cue('page');
              v.horizon!.onBeaconFilter(bf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('hz.nf.')) {
            const nf = curFocus.slice('hz.nf.'.length) as (typeof NOVA_FILTER_KEYS)[number];
            if (NOVA_FILTER_KEYS.includes(nf)) {
              ui.cue('page');
              v.horizon!.onNovaFilter(nf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('hz.bc.')) {
            const bcId = curFocus.slice('hz.bc.'.length) as (typeof WAYBEACON_KEYS)[number];
            if (WAYBEACON_KEYS.includes(bcId)) {
              ui.cue('page');
              v.horizon!.onSelectBeacon(bcId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('hz.nv.')) {
            const nvId = curFocus.slice('hz.nv.'.length) as (typeof DOMAIN_NOVA_KEYS)[number];
            if (DOMAIN_NOVA_KEYS.includes(nvId)) {
              ui.cue('page');
              v.horizon!.onSelectNova(nvId);
              return true;
            }
          }
          if (v.horizon!.selectedNovaId) {
            ui.cue('page');
            v.horizon!.onSelectNova(v.horizon!.selectedNovaId);
            return true;
          }
          if (v.horizon!.selectedBeaconId) {
            ui.cue('page');
            v.horizon!.onSelectBeacon(v.horizon!.selectedBeaconId);
            return true;
          }
        }
        if (inVanguard && e.key >= '1' && e.key <= '4') {
          const dk = v.vanguard!.docks[Number(e.key) - 1];
          if (dk) {
            ui.cue('page');
            v.vanguard!.onSelectDock(dk.id);
            ui.focusOn(`vg.dk.${dk.id}`, true);
          }
          return true;
        }
        if (inVanguard && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'vg.tab.atlas') {
            ui.cue('page');
            v.vanguard!.onAtlasMode();
            return true;
          }
          if (curFocus === 'vg.tab.armory') {
            ui.cue('page');
            v.vanguard!.onArmoryMode();
            return true;
          }
          if (curFocus === 'vg.tab.horizon') {
            ui.cue('page');
            v.vanguard!.onHorizonMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('vg.df.')) {
            const df = curFocus.slice('vg.df.'.length) as (typeof SKY_DOCK_FILTER_KEYS)[number];
            if (SKY_DOCK_FILTER_KEYS.includes(df)) {
              ui.cue('page');
              v.vanguard!.onDockFilter(df);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vg.wf.')) {
            const wf = curFocus.slice('vg.wf.'.length) as (typeof WAVE_FILTER_KEYS)[number];
            if (WAVE_FILTER_KEYS.includes(wf)) {
              ui.cue('page');
              v.vanguard!.onWaveFilter(wf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vg.dk.')) {
            const dkId = curFocus.slice('vg.dk.'.length) as (typeof SKY_DOCK_KEYS)[number];
            if (SKY_DOCK_KEYS.includes(dkId)) {
              ui.cue('page');
              v.vanguard!.onSelectDock(dkId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vg.wv.')) {
            const wvId = curFocus.slice('vg.wv.'.length) as (typeof BLADE_WAVE_KEYS)[number];
            if (BLADE_WAVE_KEYS.includes(wvId)) {
              ui.cue('page');
              v.vanguard!.onSelectWave(wvId);
              return true;
            }
          }
          if (v.vanguard!.selectedWaveId) {
            ui.cue('page');
            v.vanguard!.onSelectWave(v.vanguard!.selectedWaveId);
            return true;
          }
          if (v.vanguard!.selectedDockId) {
            ui.cue('page');
            v.vanguard!.onSelectDock(v.vanguard!.selectedDockId);
            return true;
          }
        }
        if (inZenith && e.key >= '1' && e.key <= '4') {
          const rl = v.zenith!.relics[Number(e.key) - 1];
          if (rl) {
            ui.cue('page');
            v.zenith!.onSelectRelic(rl.id);
            ui.focusOn(`zn.rl.${rl.id}`, true);
          }
          return true;
        }
        if (inZenith && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'zn.tab.atlas') {
            ui.cue('page');
            v.zenith!.onAtlasMode();
            return true;
          }
          if (curFocus === 'zn.tab.horizon') {
            ui.cue('page');
            v.zenith!.onHorizonMode();
            return true;
          }
          if (curFocus === 'zn.tab.vanguard') {
            ui.cue('page');
            v.zenith!.onVanguardMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('zn.rf.')) {
            const rf = curFocus.slice('zn.rf.'.length) as (typeof CITADEL_FILTER_KEYS)[number];
            if (CITADEL_FILTER_KEYS.includes(rf)) {
              ui.cue('page');
              v.zenith!.onRelicFilter(rf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('zn.sf.')) {
            const sf = curFocus.slice('zn.sf.'.length) as (typeof SUMMON_FILTER_KEYS)[number];
            if (SUMMON_FILTER_KEYS.includes(sf)) {
              ui.cue('page');
              v.zenith!.onSummonFilter(sf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('zn.rl.')) {
            const rlId = curFocus.slice('zn.rl.'.length) as (typeof CITADEL_RELIC_KEYS)[number];
            if (CITADEL_RELIC_KEYS.includes(rlId)) {
              ui.cue('page');
              v.zenith!.onSelectRelic(rlId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('zn.sm.')) {
            const smId = curFocus.slice('zn.sm.'.length) as (typeof CELESTIAL_SUMMON_KEYS)[number];
            if (CELESTIAL_SUMMON_KEYS.includes(smId)) {
              ui.cue('page');
              v.zenith!.onSelectSummon(smId);
              return true;
            }
          }
          if (v.zenith!.selectedSummonId) {
            ui.cue('page');
            v.zenith!.onSelectSummon(v.zenith!.selectedSummonId);
            return true;
          }
          if (v.zenith!.selectedRelicId) {
            ui.cue('page');
            v.zenith!.onSelectRelic(v.zenith!.selectedRelicId);
            return true;
          }
        }
        if (inDominion && e.key >= '1' && e.key <= '4') {
          const br = v.dominion!.bridges[Number(e.key) - 1];
          if (br) {
            ui.cue('page');
            v.dominion!.onSelectBridge(br.id);
            ui.focusOn(`dm.br.${br.id}`, true);
          }
          return true;
        }
        if (inDominion && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'dm.tab.atlas') {
            ui.cue('page');
            v.dominion!.onAtlasMode();
            return true;
          }
          if (curFocus === 'dm.tab.vanguard') {
            ui.cue('page');
            v.dominion!.onVanguardMode();
            return true;
          }
          if (curFocus === 'dm.tab.zenith') {
            ui.cue('page');
            v.dominion!.onZenithMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('dm.bf.')) {
            const bf = curFocus.slice('dm.bf.'.length) as (typeof BRIDGE_FILTER_KEYS)[number];
            if (BRIDGE_FILTER_KEYS.includes(bf)) {
              ui.cue('page');
              v.dominion!.onBridgeFilter(bf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('dm.sf.')) {
            const sf = curFocus.slice('dm.sf.'.length) as (typeof SIGIL_FILTER_KEYS)[number];
            if (SIGIL_FILTER_KEYS.includes(sf)) {
              ui.cue('page');
              v.dominion!.onFieldFilter(sf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('dm.br.')) {
            const brId = curFocus.slice('dm.br.'.length) as (typeof SANCTUARY_BRIDGE_KEYS)[number];
            if (SANCTUARY_BRIDGE_KEYS.includes(brId)) {
              ui.cue('page');
              v.dominion!.onSelectBridge(brId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('dm.fl.')) {
            const flId = curFocus.slice('dm.fl.'.length) as (typeof SIGIL_FIELD_KEYS)[number];
            if (SIGIL_FIELD_KEYS.includes(flId)) {
              ui.cue('page');
              v.dominion!.onSelectField(flId);
              return true;
            }
          }
          if (v.dominion!.selectedFieldId) {
            ui.cue('page');
            v.dominion!.onSelectField(v.dominion!.selectedFieldId);
            return true;
          }
          if (v.dominion!.selectedBridgeId) {
            ui.cue('page');
            v.dominion!.onSelectBridge(v.dominion!.selectedBridgeId);
            return true;
          }
        }
        if (inFirmament && e.key >= '1' && e.key <= '4') {
          const ob = v.firmament!.observatories[Number(e.key) - 1];
          if (ob) {
            ui.cue('page');
            v.firmament!.onSelectObservatory(ob.id);
            ui.focusOn(`fm.ob.${ob.id}`, true);
          }
          return true;
        }
        if (inFirmament && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'fm.tab.atlas') {
            ui.cue('page');
            v.firmament!.onAtlasMode();
            return true;
          }
          if (curFocus === 'fm.tab.zenith') {
            ui.cue('page');
            v.firmament!.onZenithMode();
            return true;
          }
          if (curFocus === 'fm.tab.dominion') {
            ui.cue('page');
            v.firmament!.onDominionMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('fm.of.')) {
            const of = curFocus.slice('fm.of.'.length) as (typeof OBSERVATORY_FILTER_KEYS)[number];
            if (OBSERVATORY_FILTER_KEYS.includes(of)) {
              ui.cue('page');
              v.firmament!.onObservatoryFilter(of);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('fm.mf.')) {
            const mf = curFocus.slice('fm.mf.'.length) as (typeof METEOR_FILTER_KEYS)[number];
            if (METEOR_FILTER_KEYS.includes(mf)) {
              ui.cue('page');
              v.firmament!.onMeteorFilter(mf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('fm.ob.')) {
            const obId = curFocus.slice('fm.ob.'.length) as (typeof ASTRAL_OBSERVATORY_KEYS)[number];
            if (ASTRAL_OBSERVATORY_KEYS.includes(obId)) {
              ui.cue('page');
              v.firmament!.onSelectObservatory(obId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('fm.mt.')) {
            const mtId = curFocus.slice('fm.mt.'.length) as (typeof METEOR_BARRAGE_KEYS)[number];
            if (METEOR_BARRAGE_KEYS.includes(mtId)) {
              ui.cue('page');
              v.firmament!.onSelectMeteor(mtId);
              return true;
            }
          }
          if (v.firmament!.selectedMeteorId) {
            ui.cue('page');
            v.firmament!.onSelectMeteor(v.firmament!.selectedMeteorId);
            return true;
          }
          if (v.firmament!.selectedObservatoryId) {
            ui.cue('page');
            v.firmament!.onSelectObservatory(v.firmament!.selectedObservatoryId);
            return true;
          }
        }
        if (inBastion && e.key >= '1' && e.key <= '4') {
          const gt = v.bastion!.gates[Number(e.key) - 1];
          if (gt) {
            ui.cue('page');
            v.bastion!.onSelectGate(gt.id);
            ui.focusOn(`bs.gt.${gt.id}`, true);
          }
          return true;
        }
        if (inBastion && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'bs.tab.atlas') {
            ui.cue('page');
            v.bastion!.onAtlasMode();
            return true;
          }
          if (curFocus === 'bs.tab.dominion') {
            ui.cue('page');
            v.bastion!.onDominionMode();
            return true;
          }
          if (curFocus === 'bs.tab.firmament') {
            ui.cue('page');
            v.bastion!.onFirmamentMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('bs.gf.')) {
            const gf = curFocus.slice('bs.gf.'.length) as (typeof GATE_FILTER_KEYS)[number];
            if (GATE_FILTER_KEYS.includes(gf)) {
              ui.cue('page');
              v.bastion!.onGateFilter(gf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('bs.rf.')) {
            const rf = curFocus.slice('bs.rf.'.length) as (typeof RIFT_FILTER_KEYS)[number];
            if (RIFT_FILTER_KEYS.includes(rf)) {
              ui.cue('page');
              v.bastion!.onTearFilter(rf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('bs.gt.')) {
            const gtId = curFocus.slice('bs.gt.'.length) as (typeof CITADEL_GATE_KEYS)[number];
            if (CITADEL_GATE_KEYS.includes(gtId)) {
              ui.cue('page');
              v.bastion!.onSelectGate(gtId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('bs.rt.')) {
            const rtId = curFocus.slice('bs.rt.'.length) as (typeof RIFT_TEAR_KEYS)[number];
            if (RIFT_TEAR_KEYS.includes(rtId)) {
              ui.cue('page');
              v.bastion!.onSelectTear(rtId);
              return true;
            }
          }
          if (v.bastion!.selectedTearId) {
            ui.cue('page');
            v.bastion!.onSelectTear(v.bastion!.selectedTearId);
            return true;
          }
          if (v.bastion!.selectedGateId) {
            ui.cue('page');
            v.bastion!.onSelectGate(v.bastion!.selectedGateId);
            return true;
          }
        }
        if (inWellspring && e.key >= '1' && e.key <= '4') {
          const fn = v.wellspring!.fountains[Number(e.key) - 1];
          if (fn) {
            ui.cue('page');
            v.wellspring!.onSelectFountain(fn.id);
            ui.focusOn(`ws.fn.${fn.id}`, true);
          }
          return true;
        }
        if (inWellspring && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'ws.tab.atlas') {
            ui.cue('page');
            v.wellspring!.onAtlasMode();
            return true;
          }
          if (curFocus === 'ws.tab.firmament') {
            ui.cue('page');
            v.wellspring!.onFirmamentMode();
            return true;
          }
          if (curFocus === 'ws.tab.bastion') {
            ui.cue('page');
            v.wellspring!.onBastionMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('ws.ff.')) {
            const ff = curFocus.slice('ws.ff.'.length) as (typeof FOUNTAIN_FILTER_KEYS)[number];
            if (FOUNTAIN_FILTER_KEYS.includes(ff)) {
              ui.cue('page');
              v.wellspring!.onFountainFilter(ff);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ws.bf.')) {
            const bf = curFocus.slice('ws.bf.'.length) as (typeof BURST_FILTER_KEYS)[number];
            if (BURST_FILTER_KEYS.includes(bf)) {
              ui.cue('page');
              v.wellspring!.onBurstFilter(bf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ws.fn.')) {
            const fnId = curFocus.slice('ws.fn.'.length) as (typeof SANCTUARY_FOUNTAIN_KEYS)[number];
            if (SANCTUARY_FOUNTAIN_KEYS.includes(fnId)) {
              ui.cue('page');
              v.wellspring!.onSelectFountain(fnId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ws.pb.')) {
            const pbId = curFocus.slice('ws.pb.'.length) as (typeof PARRY_BURST_KEYS)[number];
            if (PARRY_BURST_KEYS.includes(pbId)) {
              ui.cue('page');
              v.wellspring!.onSelectBurst(pbId);
              return true;
            }
          }
          if (v.wellspring!.selectedBurstId) {
            ui.cue('page');
            v.wellspring!.onSelectBurst(v.wellspring!.selectedBurstId);
            return true;
          }
          if (v.wellspring!.selectedFountainId) {
            ui.cue('page');
            v.wellspring!.onSelectFountain(v.wellspring!.selectedFountainId);
            return true;
          }
        }
        if (inChronicle && e.key >= '1' && e.key <= '4') {
          const tw = v.chronicle!.towers[Number(e.key) - 1];
          if (tw) {
            ui.cue('page');
            v.chronicle!.onSelectTower(tw.id);
            ui.focusOn(`ch.tw.${tw.id}`, true);
          }
          return true;
        }
        if (inChronicle && e.key === 'Enter') {
          const curFocus = ui.focused();
          if (curFocus === 'ch.tab.atlas') {
            ui.cue('page');
            v.chronicle!.onAtlasMode();
            return true;
          }
          if (curFocus === 'ch.tab.bastion') {
            ui.cue('page');
            v.chronicle!.onBastionMode();
            return true;
          }
          if (curFocus === 'ch.tab.wellspring') {
            ui.cue('page');
            v.chronicle!.onWellspringMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('ch.tf.')) {
            const tf = curFocus.slice('ch.tf.'.length) as (typeof TOWER_FILTER_KEYS)[number];
            if (TOWER_FILTER_KEYS.includes(tf)) {
              ui.cue('page');
              v.chronicle!.onTowerFilter(tf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ch.cf.')) {
            const cf = curFocus.slice('ch.cf.'.length) as (typeof CHAIN_FILTER_KEYS)[number];
            if (CHAIN_FILTER_KEYS.includes(cf)) {
              ui.cue('page');
              v.chronicle!.onChainFilter(cf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ch.tw.')) {
            const twId = curFocus.slice('ch.tw.'.length) as (typeof CLOCK_TOWER_KEYS)[number];
            if (CLOCK_TOWER_KEYS.includes(twId)) {
              ui.cue('page');
              v.chronicle!.onSelectTower(twId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ch.cn.')) {
            const cnId = curFocus.slice('ch.cn.'.length) as (typeof ASTRAL_CHAIN_KEYS)[number];
            if (ASTRAL_CHAIN_KEYS.includes(cnId)) {
              ui.cue('page');
              v.chronicle!.onSelectChain(cnId);
              return true;
            }
          }
          if (v.chronicle!.selectedChainId) {
            ui.cue('page');
            v.chronicle!.onSelectChain(v.chronicle!.selectedChainId);
            return true;
          }
          if (v.chronicle!.selectedTowerId) {
            ui.cue('page');
            v.chronicle!.onSelectTower(v.chronicle!.selectedTowerId);
            return true;
          }
        }
        if (inRequiem && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('rq.tab.') || curFocus.startsWith('rq.mf.') || curFocus.startsWith('rq.mn.');
          ui.cue('page');
          ui.focusOn(onLeft ? requiemRightFocusId(v.requiem!) : requiemFocusId(v.requiem!), true);
          return true;
        }
        if (inRequiem && e.key >= '1' && e.key <= '4') {
          const mn = v.requiem!.monuments[Number(e.key) - 1];
          if (mn) {
            ui.cue('page');
            v.requiem!.onSelectMonument(mn.id);
            ui.focusOn(`rq.mn.${mn.id}`, true);
          }
          return true;
        }
        if (inRequiem && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'rq.tab.atlas') {
            ui.cue('page');
            v.requiem!.onAtlasMode();
            return true;
          }
          if (curFocus === 'rq.tab.wellspring') {
            ui.cue('page');
            v.requiem!.onWellspringMode();
            return true;
          }
          if (curFocus === 'rq.tab.chronicle') {
            ui.cue('page');
            v.requiem!.onChronicleMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('rq.mf.')) {
            const mf = curFocus.slice('rq.mf.'.length) as (typeof MONUMENT_FILTER_KEYS)[number];
            if (MONUMENT_FILTER_KEYS.includes(mf)) {
              ui.cue('page');
              v.requiem!.onMonumentFilter(mf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('rq.ef.')) {
            const ef = curFocus.slice('rq.ef.'.length) as (typeof EXECUTION_FILTER_KEYS)[number];
            if (EXECUTION_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.requiem!.onExecutionFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('rq.mn.')) {
            const mnId = curFocus.slice('rq.mn.'.length) as (typeof WAR_MONUMENT_KEYS)[number];
            if (WAR_MONUMENT_KEYS.includes(mnId)) {
              ui.cue('page');
              v.requiem!.onSelectMonument(mnId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('rq.ex.')) {
            const exId = curFocus.slice('rq.ex.'.length) as (typeof EXECUTION_BURST_KEYS)[number];
            if (EXECUTION_BURST_KEYS.includes(exId)) {
              ui.cue('page');
              v.requiem!.onSelectExecution(exId);
              return true;
            }
          }
          if (v.requiem!.selectedExecutionId) {
            ui.cue('page');
            v.requiem!.onSelectExecution(v.requiem!.selectedExecutionId);
            return true;
          }
          if (v.requiem!.selectedMonumentId) {
            ui.cue('page');
            v.requiem!.onSelectMonument(v.requiem!.selectedMonumentId);
            return true;
          }
        }
        if (inSolstice && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('sl.tab.') || curFocus.startsWith('sl.pf.') || curFocus.startsWith('sl.pv.');
          ui.cue('page');
          ui.focusOn(onLeft ? solsticeRightFocusId(v.solstice!) : solsticeFocusId(v.solstice!), true);
          return true;
        }
        if (inSolstice && e.key >= '1' && e.key <= '4') {
          const pv = v.solstice!.pavilions[Number(e.key) - 1];
          if (pv) {
            ui.cue('page');
            v.solstice!.onSelectPavilion(pv.id);
            ui.focusOn(`sl.pv.${pv.id}`, true);
          }
          return true;
        }
        if (inSolstice && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'sl.tab.atlas') {
            ui.cue('page');
            v.solstice!.onAtlasMode();
            return true;
          }
          if (curFocus === 'sl.tab.chronicle') {
            ui.cue('page');
            v.solstice!.onChronicleMode();
            return true;
          }
          if (curFocus === 'sl.tab.requiem') {
            ui.cue('page');
            v.solstice!.onRequiemMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('sl.pf.')) {
            const pf = curFocus.slice('sl.pf.'.length) as (typeof PAVILION_FILTER_KEYS)[number];
            if (PAVILION_FILTER_KEYS.includes(pf)) {
              ui.cue('page');
              v.solstice!.onPavilionFilter(pf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sl.ef.')) {
            const ef = curFocus.slice('sl.ef.'.length) as (typeof PULSE_FILTER_KEYS)[number];
            if (PULSE_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.solstice!.onPulseFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sl.pv.')) {
            const pvId = curFocus.slice('sl.pv.'.length) as (typeof SANCTUARY_PAVILION_KEYS)[number];
            if (SANCTUARY_PAVILION_KEYS.includes(pvId)) {
              ui.cue('page');
              v.solstice!.onSelectPavilion(pvId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sl.pw.')) {
            const pwId = curFocus.slice('sl.pw.'.length) as (typeof RESONANCE_PULSE_KEYS)[number];
            if (RESONANCE_PULSE_KEYS.includes(pwId)) {
              ui.cue('page');
              v.solstice!.onSelectPulse(pwId);
              return true;
            }
          }
          if (v.solstice!.selectedPulseId) {
            ui.cue('page');
            v.solstice!.onSelectPulse(v.solstice!.selectedPulseId);
            return true;
          }
          if (v.solstice!.selectedPavilionId) {
            ui.cue('page');
            v.solstice!.onSelectPavilion(v.solstice!.selectedPavilionId);
            return true;
          }
        }
        if (inVesper && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('vs.tab.') || curFocus.startsWith('vs.sf.') || curFocus.startsWith('vs.sp.');
          ui.cue('page');
          ui.focusOn(onLeft ? vesperRightFocusId(v.vesper!) : vesperFocusId(v.vesper!), true);
          return true;
        }
        if (inVesper && e.key >= '1' && e.key <= '4') {
          const sp = v.vesper!.spires[Number(e.key) - 1];
          if (sp) {
            ui.cue('page');
            v.vesper!.onSelectSpire(sp.id);
            ui.focusOn(`vs.sp.${sp.id}`, true);
          }
          return true;
        }
        if (inVesper && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'vs.tab.atlas') {
            ui.cue('page');
            v.vesper!.onAtlasMode();
            return true;
          }
          if (curFocus === 'vs.tab.requiem') {
            ui.cue('page');
            v.vesper!.onRequiemMode();
            return true;
          }
          if (curFocus === 'vs.tab.solstice') {
            ui.cue('page');
            v.vesper!.onSolsticeMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('vs.sf.')) {
            const sf = curFocus.slice('vs.sf.'.length) as (typeof SPIRE_FILTER_KEYS)[number];
            if (SPIRE_FILTER_KEYS.includes(sf)) {
              ui.cue('page');
              v.vesper!.onSpireFilter(sf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vs.ef.')) {
            const ef = curFocus.slice('vs.ef.'.length) as (typeof SLASH_FILTER_KEYS)[number];
            if (SLASH_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.vesper!.onSlashFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vs.sp.')) {
            const spId = curFocus.slice('vs.sp.'.length) as (typeof CELESTIAL_SPIRE_KEYS)[number];
            if (CELESTIAL_SPIRE_KEYS.includes(spId)) {
              ui.cue('page');
              v.vesper!.onSelectSpire(spId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('vs.sl.')) {
            const slId = curFocus.slice('vs.sl.'.length) as (typeof PHANTOM_SLASH_KEYS)[number];
            if (PHANTOM_SLASH_KEYS.includes(slId)) {
              ui.cue('page');
              v.vesper!.onSelectSlash(slId);
              return true;
            }
          }
          if (v.vesper!.selectedSlashId) {
            ui.cue('page');
            v.vesper!.onSelectSlash(v.vesper!.selectedSlashId);
            return true;
          }
          if (v.vesper!.selectedSpireId) {
            ui.cue('page');
            v.vesper!.onSelectSpire(v.vesper!.selectedSpireId);
            return true;
          }
        }
        if (inAegis && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('ag.tab.') || curFocus.startsWith('ag.bf.') || curFocus.startsWith('ag.br.');
          ui.cue('page');
          ui.focusOn(onLeft ? aegisRightFocusId(v.aegis!) : aegisFocusId(v.aegis!), true);
          return true;
        }
        if (inAegis && e.key >= '1' && e.key <= '4') {
          const br = v.aegis!.braziers[Number(e.key) - 1];
          if (br) {
            ui.cue('page');
            v.aegis!.onSelectBrazier(br.id);
            ui.focusOn(`ag.br.${br.id}`, true);
          }
          return true;
        }
        if (inAegis && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'ag.tab.atlas') {
            ui.cue('page');
            v.aegis!.onAtlasMode();
            return true;
          }
          if (curFocus === 'ag.tab.solstice') {
            ui.cue('page');
            v.aegis!.onSolsticeMode();
            return true;
          }
          if (curFocus === 'ag.tab.vesper') {
            ui.cue('page');
            v.aegis!.onVesperMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('ag.bf.')) {
            const bf = curFocus.slice('ag.bf.'.length) as (typeof BRAZIER_FILTER_KEYS)[number];
            if (BRAZIER_FILTER_KEYS.includes(bf)) {
              ui.cue('page');
              v.aegis!.onBrazierFilter(bf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ag.ef.')) {
            const ef = curFocus.slice('ag.ef.'.length) as (typeof DOME_FILTER_KEYS)[number];
            if (DOME_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.aegis!.onDomeFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ag.br.')) {
            const brId = curFocus.slice('ag.br.'.length) as (typeof SANCTUARY_BRAZIER_KEYS)[number];
            if (SANCTUARY_BRAZIER_KEYS.includes(brId)) {
              ui.cue('page');
              v.aegis!.onSelectBrazier(brId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ag.dm.')) {
            const dmId = curFocus.slice('ag.dm.'.length) as (typeof AEGIS_DOME_KEYS)[number];
            if (AEGIS_DOME_KEYS.includes(dmId)) {
              ui.cue('page');
              v.aegis!.onSelectDome(dmId);
              return true;
            }
          }
          if (v.aegis!.selectedDomeId) {
            ui.cue('page');
            v.aegis!.onSelectDome(v.aegis!.selectedDomeId);
            return true;
          }
          if (v.aegis!.selectedBrazierId) {
            ui.cue('page');
            v.aegis!.onSelectBrazier(v.aegis!.selectedBrazierId);
            return true;
          }
        }
        if (inBeacon && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('bc.tab.') || curFocus.startsWith('bc.af.') || curFocus.startsWith('bc.ar.');
          ui.cue('page');
          ui.focusOn(onLeft ? beaconRightFocusId(v.beacon!) : beaconFocusId(v.beacon!), true);
          return true;
        }
        if (inBeacon && e.key >= '1' && e.key <= '4') {
          const ar = v.beacon!.archways[Number(e.key) - 1];
          if (ar) {
            ui.cue('page');
            v.beacon!.onSelectArchway(ar.id);
            ui.focusOn(`bc.ar.${ar.id}`, true);
          }
          return true;
        }
        if (inBeacon && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'bc.tab.atlas') {
            ui.cue('page');
            v.beacon!.onAtlasMode();
            return true;
          }
          if (curFocus === 'bc.tab.vesper') {
            ui.cue('page');
            v.beacon!.onVesperMode();
            return true;
          }
          if (curFocus === 'bc.tab.aegis') {
            ui.cue('page');
            v.beacon!.onAegisMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('bc.af.')) {
            const af = curFocus.slice('bc.af.'.length) as (typeof ARCHWAY_FILTER_KEYS)[number];
            if (ARCHWAY_FILTER_KEYS.includes(af)) {
              ui.cue('page');
              v.beacon!.onArchwayFilter(af);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('bc.ef.')) {
            const ef = curFocus.slice('bc.ef.'.length) as (typeof VOLLEY_FILTER_KEYS)[number];
            if (VOLLEY_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.beacon!.onVolleyFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('bc.ar.')) {
            const arId = curFocus.slice('bc.ar.'.length) as (typeof SANCTUARY_ARCHWAY_KEYS)[number];
            if (SANCTUARY_ARCHWAY_KEYS.includes(arId)) {
              ui.cue('page');
              v.beacon!.onSelectArchway(arId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('bc.vl.')) {
            const vlId = curFocus.slice('bc.vl.'.length) as (typeof STARFALL_VOLLEY_KEYS)[number];
            if (STARFALL_VOLLEY_KEYS.includes(vlId)) {
              ui.cue('page');
              v.beacon!.onSelectVolley(vlId);
              return true;
            }
          }
          if (v.beacon!.selectedVolleyId) {
            ui.cue('page');
            v.beacon!.onSelectVolley(v.beacon!.selectedVolleyId);
            return true;
          }
          if (v.beacon!.selectedArchwayId) {
            ui.cue('page');
            v.beacon!.onSelectArchway(v.beacon!.selectedArchwayId);
            return true;
          }
        }
        if (inEclipse && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('ec.tab.') || curFocus.startsWith('ec.of.') || curFocus.startsWith('ec.ob.');
          ui.cue('page');
          ui.focusOn(onLeft ? eclipseRightFocusId(v.eclipse!) : eclipseFocusId(v.eclipse!), true);
          return true;
        }
        if (inEclipse && e.key >= '1' && e.key <= '4') {
          const ob = v.eclipse!.obelisks[Number(e.key) - 1];
          if (ob) {
            ui.cue('page');
            v.eclipse!.onSelectObelisk(ob.id);
            ui.focusOn(`ec.ob.${ob.id}`, true);
          }
          return true;
        }
        if (inEclipse && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'ec.tab.atlas') {
            ui.cue('page');
            v.eclipse!.onAtlasMode();
            return true;
          }
          if (curFocus === 'ec.tab.aegis') {
            ui.cue('page');
            v.eclipse!.onAegisMode();
            return true;
          }
          if (curFocus === 'ec.tab.beacon') {
            ui.cue('page');
            v.eclipse!.onBeaconMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('ec.of.')) {
            const of = curFocus.slice('ec.of.'.length) as (typeof OBELISK_FILTER_KEYS)[number];
            if (OBELISK_FILTER_KEYS.includes(of)) {
              ui.cue('page');
              v.eclipse!.onObeliskFilter(of);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ec.ef.')) {
            const ef = curFocus.slice('ec.ef.'.length) as (typeof PILLAR_FILTER_KEYS)[number];
            if (PILLAR_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.eclipse!.onPillarFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ec.ob.')) {
            const obId = curFocus.slice('ec.ob.'.length) as (typeof COVENANT_OBELISK_KEYS)[number];
            if (COVENANT_OBELISK_KEYS.includes(obId)) {
              ui.cue('page');
              v.eclipse!.onSelectObelisk(obId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('ec.np.')) {
            const npId = curFocus.slice('ec.np.'.length) as (typeof NOVA_PILLAR_KEYS)[number];
            if (NOVA_PILLAR_KEYS.includes(npId)) {
              ui.cue('page');
              v.eclipse!.onSelectPillar(npId);
              return true;
            }
          }
          if (v.eclipse!.selectedPillarId) {
            ui.cue('page');
            v.eclipse!.onSelectPillar(v.eclipse!.selectedPillarId);
            return true;
          }
          if (v.eclipse!.selectedObeliskId) {
            ui.cue('page');
            v.eclipse!.onSelectObelisk(v.eclipse!.selectedObeliskId);
            return true;
          }
        }
        if (inHalcyon && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('hl.tab.') || curFocus.startsWith('hl.tf.') || curFocus.startsWith('hl.tr.');
          ui.cue('page');
          ui.focusOn(onLeft ? halcyonRightFocusId(v.halcyon!) : halcyonFocusId(v.halcyon!), true);
          return true;
        }
        if (inHalcyon && e.key >= '1' && e.key <= '4') {
          const tr = v.halcyon!.trees[Number(e.key) - 1];
          if (tr) {
            ui.cue('page');
            v.halcyon!.onSelectTree(tr.id);
            ui.focusOn(`hl.tr.${tr.id}`, true);
          }
          return true;
        }
        if (inHalcyon && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'hl.tab.atlas') {
            ui.cue('page');
            v.halcyon!.onAtlasMode();
            return true;
          }
          if (curFocus === 'hl.tab.beacon') {
            ui.cue('page');
            v.halcyon!.onBeaconMode();
            return true;
          }
          if (curFocus === 'hl.tab.eclipse') {
            ui.cue('page');
            v.halcyon!.onEclipseMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('hl.tf.')) {
            const tf = curFocus.slice('hl.tf.'.length) as (typeof TREE_FILTER_KEYS)[number];
            if (TREE_FILTER_KEYS.includes(tf)) {
              ui.cue('page');
              v.halcyon!.onTreeFilter(tf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('hl.ef.')) {
            const ef = curFocus.slice('hl.ef.'.length) as (typeof VORTEX_FILTER_KEYS)[number];
            if (VORTEX_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.halcyon!.onVortexFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('hl.tr.')) {
            const trId = curFocus.slice('hl.tr.'.length) as (typeof LANTERN_TREE_KEYS)[number];
            if (LANTERN_TREE_KEYS.includes(trId)) {
              ui.cue('page');
              v.halcyon!.onSelectTree(trId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('hl.vx.')) {
            const vxId = curFocus.slice('hl.vx.'.length) as (typeof CELESTIAL_VORTEX_KEYS)[number];
            if (CELESTIAL_VORTEX_KEYS.includes(vxId)) {
              ui.cue('page');
              v.halcyon!.onSelectVortex(vxId);
              return true;
            }
          }
          if (v.halcyon!.selectedVortexId) {
            ui.cue('page');
            v.halcyon!.onSelectVortex(v.halcyon!.selectedVortexId);
            return true;
          }
          if (v.halcyon!.selectedTreeId) {
            ui.cue('page');
            v.halcyon!.onSelectTree(v.halcyon!.selectedTreeId);
            return true;
          }
        }
        if (inSolarium && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('sr.tab.') || curFocus.startsWith('sr.cf.') || curFocus.startsWith('sr.cr.');
          ui.cue('page');
          ui.focusOn(onLeft ? solariumRightFocusId(v.solarium!) : solariumFocusId(v.solarium!), true);
          return true;
        }
        if (inSolarium && e.key >= '1' && e.key <= '4') {
          const cr = v.solarium!.cairns[Number(e.key) - 1];
          if (cr) {
            ui.cue('page');
            v.solarium!.onSelectCairn(cr.id);
            ui.focusOn(`sr.cr.${cr.id}`, true);
          }
          return true;
        }
        if (inSolarium && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'sr.tab.atlas') {
            ui.cue('page');
            v.solarium!.onAtlasMode();
            return true;
          }
          if (curFocus === 'sr.tab.eclipse') {
            ui.cue('page');
            v.solarium!.onEclipseMode();
            return true;
          }
          if (curFocus === 'sr.tab.halcyon') {
            ui.cue('page');
            v.solarium!.onHalcyonMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('sr.cf.')) {
            const cf = curFocus.slice('sr.cf.'.length) as (typeof CAIRN_FILTER_KEYS)[number];
            if (CAIRN_FILTER_KEYS.includes(cf)) {
              ui.cue('page');
              v.solarium!.onCairnFilter(cf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sr.ef.')) {
            const ef = curFocus.slice('sr.ef.'.length) as (typeof COMET_FILTER_KEYS)[number];
            if (COMET_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.solarium!.onCometFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sr.cr.')) {
            const crId = curFocus.slice('sr.cr.'.length) as (typeof REALM_CAIRN_KEYS)[number];
            if (REALM_CAIRN_KEYS.includes(crId)) {
              ui.cue('page');
              v.solarium!.onSelectCairn(crId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('sr.cm.')) {
            const cmId = curFocus.slice('sr.cm.'.length) as (typeof COMET_FALL_KEYS)[number];
            if (COMET_FALL_KEYS.includes(cmId)) {
              ui.cue('page');
              v.solarium!.onSelectComet(cmId);
              return true;
            }
          }
          if (v.solarium!.selectedCometId) {
            ui.cue('page');
            v.solarium!.onSelectComet(v.solarium!.selectedCometId);
            return true;
          }
          if (v.solarium!.selectedCairnId) {
            ui.cue('page');
            v.solarium!.onSelectCairn(v.solarium!.selectedCairnId);
            return true;
          }
        }
        if (inMeridian && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('md.tab.') || curFocus.startsWith('md.df.') || curFocus.startsWith('md.dl.');
          ui.cue('page');
          ui.focusOn(onLeft ? meridianRightFocusId(v.meridian!) : meridianFocusId(v.meridian!), true);
          return true;
        }
        if (inMeridian && e.key >= '1' && e.key <= '4') {
          const dl = v.meridian!.sundials[Number(e.key) - 1];
          if (dl) {
            ui.cue('page');
            v.meridian!.onSelectSundial(dl.id);
            ui.focusOn(`md.dl.${dl.id}`, true);
          }
          return true;
        }
        if (inMeridian && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'md.tab.atlas') {
            ui.cue('page');
            v.meridian!.onAtlasMode();
            return true;
          }
          if (curFocus === 'md.tab.halcyon') {
            ui.cue('page');
            v.meridian!.onHalcyonMode();
            return true;
          }
          if (curFocus === 'md.tab.solarium') {
            ui.cue('page');
            v.meridian!.onSolariumMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('md.df.')) {
            const df = curFocus.slice('md.df.'.length) as (typeof SUNDIAL_FILTER_KEYS)[number];
            if (SUNDIAL_FILTER_KEYS.includes(df)) {
              ui.cue('page');
              v.meridian!.onSundialFilter(df);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('md.ef.')) {
            const ef = curFocus.slice('md.ef.'.length) as (typeof SEAL_FILTER_KEYS)[number];
            if (SEAL_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.meridian!.onSealFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('md.dl.')) {
            const dlId = curFocus.slice('md.dl.'.length) as (typeof CELESTIAL_SUNDIAL_KEYS)[number];
            if (CELESTIAL_SUNDIAL_KEYS.includes(dlId)) {
              ui.cue('page');
              v.meridian!.onSelectSundial(dlId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('md.sl.')) {
            const slId = curFocus.slice('md.sl.'.length) as (typeof RADIANT_SEAL_KEYS)[number];
            if (RADIANT_SEAL_KEYS.includes(slId)) {
              ui.cue('page');
              v.meridian!.onSelectSeal(slId);
              return true;
            }
          }
          if (v.meridian!.selectedSealId) {
            ui.cue('page');
            v.meridian!.onSelectSeal(v.meridian!.selectedSealId);
            return true;
          }
          if (v.meridian!.selectedSundialId) {
            ui.cue('page');
            v.meridian!.onSelectSundial(v.meridian!.selectedSundialId);
            return true;
          }
        }
        if (inAstrolabe && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft = !curFocus || curFocus.startsWith('as.tab.') || curFocus.startsWith('as.of.') || curFocus.startsWith('as.or.');
          ui.cue('page');
          ui.focusOn(onLeft ? astrolabeRightFocusId(v.astrolabe!) : astrolabeFocusId(v.astrolabe!), true);
          return true;
        }
        if (inAstrolabe && e.key >= '1' && e.key <= '4') {
          const or = v.astrolabe!.orreries[Number(e.key) - 1];
          if (or) {
            ui.cue('page');
            v.astrolabe!.onSelectOrrery(or.id);
            ui.focusOn(`as.or.${or.id}`, true);
          }
          return true;
        }
        if (inAstrolabe && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'as.tab.atlas') {
            ui.cue('page');
            v.astrolabe!.onAtlasMode();
            return true;
          }
          if (curFocus === 'as.tab.solarium') {
            ui.cue('page');
            v.astrolabe!.onSolariumMode();
            return true;
          }
          if (curFocus === 'as.tab.meridian') {
            ui.cue('page');
            v.astrolabe!.onMeridianMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('as.of.')) {
            const of = curFocus.slice('as.of.'.length) as (typeof ORRERY_FILTER_KEYS)[number];
            if (ORRERY_FILTER_KEYS.includes(of)) {
              ui.cue('page');
              v.astrolabe!.onOrreryFilter(of);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('as.ef.')) {
            const ef = curFocus.slice('as.ef.'.length) as (typeof HALO_FILTER_KEYS)[number];
            if (HALO_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.astrolabe!.onHaloFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('as.or.')) {
            const orId = curFocus.slice('as.or.'.length) as (typeof SANCTUARY_ORRERY_KEYS)[number];
            if (SANCTUARY_ORRERY_KEYS.includes(orId)) {
              ui.cue('page');
              v.astrolabe!.onSelectOrrery(orId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('as.hl.')) {
            const hlId = curFocus.slice('as.hl.'.length) as (typeof SOVEREIGN_HALO_KEYS)[number];
            if (SOVEREIGN_HALO_KEYS.includes(hlId)) {
              ui.cue('page');
              v.astrolabe!.onSelectHalo(hlId);
              return true;
            }
          }
          if (v.astrolabe!.selectedHaloId) {
            ui.cue('page');
            v.astrolabe!.onSelectHalo(v.astrolabe!.selectedHaloId);
            return true;
          }
          if (v.astrolabe!.selectedOrreryId) {
            ui.cue('page');
            v.astrolabe!.onSelectOrrery(v.astrolabe!.selectedOrreryId);
            return true;
          }
        }
        if (inPrismarium && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft =
            !curFocus ||
            curFocus === 'jr.prismarium.atlas' ||
            curFocus === 'jr.prismarium.meridian' ||
            curFocus === 'jr.prismarium.astrolabe' ||
            curFocus === 'jr.prismarium.prismarium' ||
            curFocus.startsWith('jr.prismarium.bf.') ||
            curFocus.startsWith('jr.prismarium.bc.');
          ui.cue('page');
          ui.focusOn(onLeft ? prismariumRightFocusId(v.prismarium!) : prismariumFocusId(v.prismarium!), true);
          return true;
        }
        if (inPrismarium && e.key >= '1' && e.key <= '4') {
          const bc = v.prismarium!.beacons[Number(e.key) - 1];
          if (bc) {
            ui.cue('page');
            v.prismarium!.onSelectBeacon(bc.id);
            ui.focusOn(`jr.prismarium.bc.${bc.id}`, true);
          }
          return true;
        }
        if (inPrismarium && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'jr.prismarium.atlas') {
            ui.cue('page');
            v.prismarium!.onAtlasMode();
            return true;
          }
          if (curFocus === 'jr.prismarium.meridian') {
            ui.cue('page');
            v.prismarium!.onMeridianMode();
            return true;
          }
          if (curFocus === 'jr.prismarium.astrolabe') {
            ui.cue('page');
            v.prismarium!.onAstrolabeMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('jr.prismarium.bf.')) {
            const bf = curFocus.slice('jr.prismarium.bf.'.length) as (typeof BEACON_FILTER_KEYS)[number];
            if (BEACON_FILTER_KEYS.includes(bf)) {
              ui.cue('page');
              v.prismarium!.onBeaconFilter(bf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('jr.prismarium.ef.')) {
            const ef = curFocus.slice('jr.prismarium.ef.'.length) as (typeof BEAM_FILTER_KEYS)[number];
            if (BEAM_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.prismarium!.onBeamFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('jr.prismarium.bc.')) {
            const bcId = curFocus.slice('jr.prismarium.bc.'.length) as (typeof SANCTUARY_BEACON_KEYS)[number];
            if (SANCTUARY_BEACON_KEYS.includes(bcId)) {
              ui.cue('page');
              v.prismarium!.onSelectBeacon(bcId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('jr.prismarium.bm.')) {
            const bmId = curFocus.slice('jr.prismarium.bm.'.length) as (typeof PRISMATIC_BEAM_KEYS)[number];
            if (PRISMATIC_BEAM_KEYS.includes(bmId)) {
              ui.cue('page');
              v.prismarium!.onSelectBeam(bmId);
              return true;
            }
          }
          if (v.prismarium!.selectedBeamId) {
            ui.cue('page');
            v.prismarium!.onSelectBeam(v.prismarium!.selectedBeamId);
            return true;
          }
          if (v.prismarium!.selectedBeaconId) {
            ui.cue('page');
            v.prismarium!.onSelectBeacon(v.prismarium!.selectedBeaconId);
            return true;
          }
        }
        if (inReliquarium && e.key === 'Tab') {
          const curFocus = ui.focused();
          const onLeft =
            !curFocus ||
            curFocus === 'jr.reliquarium.atlas' ||
            curFocus === 'jr.reliquarium.astrolabe' ||
            curFocus === 'jr.reliquarium.prismarium' ||
            curFocus === 'jr.reliquarium.reliquarium' ||
            curFocus.startsWith('jr.reliquarium.rf.') ||
            curFocus.startsWith('jr.reliquarium.rq.');
          ui.cue('page');
          ui.focusOn(onLeft ? reliquariumRightFocusId(v.reliquarium!) : reliquariumFocusId(v.reliquarium!), true);
          return true;
        }
        if (inReliquarium && e.key >= '1' && e.key <= '4') {
          const rq = v.reliquarium!.reliquaries[Number(e.key) - 1];
          if (rq) {
            ui.cue('page');
            v.reliquarium!.onSelectReliquary(rq.id);
            ui.focusOn(`jr.reliquarium.rq.${rq.id}`, true);
          }
          return true;
        }
        if (inReliquarium && (e.key === 'Enter' || e.key === ' ')) {
          const curFocus = ui.focused();
          if (curFocus === 'jr.reliquarium.atlas') {
            ui.cue('page');
            v.reliquarium!.onAtlasMode();
            return true;
          }
          if (curFocus === 'jr.reliquarium.astrolabe') {
            ui.cue('page');
            v.reliquarium!.onAstrolabeMode();
            return true;
          }
          if (curFocus === 'jr.reliquarium.prismarium') {
            ui.cue('page');
            v.reliquarium!.onPrismariumMode();
            return true;
          }
          if (curFocus && curFocus.startsWith('jr.reliquarium.rf.')) {
            const rf = curFocus.slice('jr.reliquarium.rf.'.length) as (typeof RELIQUARY_FILTER_KEYS)[number];
            if (RELIQUARY_FILTER_KEYS.includes(rf)) {
              ui.cue('page');
              v.reliquarium!.onReliquaryFilter(rf);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('jr.reliquarium.ef.')) {
            const ef = curFocus.slice('jr.reliquarium.ef.'.length) as (typeof GLYPH_FILTER_KEYS)[number];
            if (GLYPH_FILTER_KEYS.includes(ef)) {
              ui.cue('page');
              v.reliquarium!.onGlyphFilter(ef);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('jr.reliquarium.rq.')) {
            const rqId = curFocus.slice('jr.reliquarium.rq.'.length) as (typeof SANCTUARY_RELIQUARY_KEYS)[number];
            if (SANCTUARY_RELIQUARY_KEYS.includes(rqId)) {
              ui.cue('page');
              v.reliquarium!.onSelectReliquary(rqId);
              return true;
            }
          }
          if (curFocus && curFocus.startsWith('jr.reliquarium.gl.')) {
            const glId = curFocus.slice('jr.reliquarium.gl.'.length) as (typeof GLYPH_CASCADE_KEYS)[number];
            if (GLYPH_CASCADE_KEYS.includes(glId)) {
              ui.cue('page');
              v.reliquarium!.onSelectGlyph(glId);
              return true;
            }
          }
          if (v.reliquarium!.selectedGlyphId) {
            ui.cue('page');
            v.reliquarium!.onSelectGlyph(v.reliquarium!.selectedGlyphId);
            return true;
          }
          if (v.reliquarium!.selectedReliquaryId) {
            ui.cue('page');
            v.reliquarium!.onSelectReliquary(v.reliquarium!.selectedReliquaryId);
            return true;
          }
        }
        if (e.key >= '1' && e.key <= String(SECTIONS.length)) { v.onSection(SECTIONS[Number(e.key) - 1]); return true; }
        if (inRecipes && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, RECIPE_GUIDE_CATEGORIES.indexOf(v.recipes!.category));
          const next = RECIPE_GUIDE_CATEGORIES[(idx + dir + RECIPE_GUIDE_CATEGORIES.length) % RECIPE_GUIDE_CATEGORIES.length];
          ui.cue('page');
          v.recipes!.onCategory(next);
          return true;
        }
        if (inBestiary && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, BESTIARY_FILTER_KEYS.indexOf(v.bestiary!.filter));
          const next = BESTIARY_FILTER_KEYS[(idx + dir + BESTIARY_FILTER_KEYS.length) % BESTIARY_FILTER_KEYS.length];
          ui.cue('page');
          v.bestiary!.onFilter(next);
          return true;
        }
        if (inEncounters && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, ENCOUNTER_FILTER_KEYS.indexOf(v.encounters!.filter));
          const next = ENCOUNTER_FILTER_KEYS[(idx + dir + ENCOUNTER_FILTER_KEYS.length) % ENCOUNTER_FILTER_KEYS.length];
          ui.cue('page');
          v.encounters!.onFilter(next);
          return true;
        }
        if (inCrucible && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, CRUCIBLE_TIER_KEYS.indexOf(v.crucible!.selectedTier));
          const next = CRUCIBLE_TIER_KEYS[(idx + dir + CRUCIBLE_TIER_KEYS.length) % CRUCIBLE_TIER_KEYS.length];
          ui.cue('page');
          v.crucible!.onSelectTier(next);
          ui.focusOn(`cr.tier.${next}`, true);
          return true;
        }
        if (inTown && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, TOWN_GROUP_KEYS.indexOf(v.townRoster!.activeGroup));
          const next = TOWN_GROUP_KEYS[(idx + dir + TOWN_GROUP_KEYS.length) % TOWN_GROUP_KEYS.length];
          ui.cue('page');
          v.townRoster!.onGroup(next);
          return true;
        }
        if (inAtlas && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, ATLAS_GROUP_KEYS.indexOf(v.atlas!.activeGroup));
          const next = ATLAS_GROUP_KEYS[(idx + dir + ATLAS_GROUP_KEYS.length) % ATLAS_GROUP_KEYS.length];
          ui.cue('page');
          v.atlas!.onGroup(next);
          return true;
        }
        if (inStudio && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, JUKEBOX_REALM_KEYS.indexOf(v.jukebox!.activeRealm));
          const next = JUKEBOX_REALM_KEYS[(idx + dir + JUKEBOX_REALM_KEYS.length) % JUKEBOX_REALM_KEYS.length];
          ui.cue('page');
          v.jukebox!.onRealm(next);
          return true;
        }
        if (inShrines && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curIdx = v.shrines!.trackedShrineId ? WAYSHRINE_KEYS.indexOf(v.shrines!.trackedShrineId) : -1;
          const nextIdx = curIdx < 0
            ? (dir > 0 ? 0 : WAYSHRINE_KEYS.length - 1)
            : (curIdx + dir + WAYSHRINE_KEYS.length) % WAYSHRINE_KEYS.length;
          const next = WAYSHRINE_KEYS[nextIdx];
          ui.cue('page');
          v.shrines!.onTrackShrine(next);
          ui.focusOn(`sh.card.${next}`, true);
          return true;
        }
        if (inReliquary && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, RELIQUARY_CATEGORY_KEYS.indexOf(v.reliquary!.activeCategory));
          const next = RELIQUARY_CATEGORY_KEYS[(idx + dir + RELIQUARY_CATEGORY_KEYS.length) % RELIQUARY_CATEGORY_KEYS.length];
          ui.cue('page');
          v.reliquary!.onCategory(next);
          return true;
        }
        if (inGrimoire && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curIdx = INFUSION_KEYS.indexOf(v.grimoire!.activeInfusionId);
          const nextIdx = curIdx < 0
            ? (dir > 0 ? 0 : INFUSION_KEYS.length - 1)
            : (curIdx + dir + INFUSION_KEYS.length) % INFUSION_KEYS.length;
          const next = INFUSION_KEYS[nextIdx];
          ui.cue('page');
          v.grimoire!.onBindInfusion(next);
          ui.focusOn(`gr.inf.${next}`, true);
          return true;
        }
        if (inExpeditions && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curIdx = v.expeditions!.trackedRuinId ? BIOME_RUIN_KEYS.indexOf(v.expeditions!.trackedRuinId) : -1;
          const nextIdx = curIdx < 0
            ? (dir > 0 ? 0 : BIOME_RUIN_KEYS.length - 1)
            : (curIdx + dir + BIOME_RUIN_KEYS.length) % BIOME_RUIN_KEYS.length;
          const next = BIOME_RUIN_KEYS[nextIdx];
          ui.cue('page');
          v.expeditions!.onTrackRuin(next);
          ui.focusOn(`ex.ruin.${next}`, true);
          return true;
        }
        if (inVaults && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curIdx = v.vaults!.trackedCacheId ? TREASURE_CACHE_KEYS.indexOf(v.vaults!.trackedCacheId) : -1;
          const nextIdx = curIdx < 0
            ? (dir > 0 ? 0 : TREASURE_CACHE_KEYS.length - 1)
            : (curIdx + dir + TREASURE_CACHE_KEYS.length) % TREASURE_CACHE_KEYS.length;
          const next = TREASURE_CACHE_KEYS[nextIdx];
          ui.cue('page');
          v.vaults!.onTrackCache(next);
          ui.focusOn(`vt.cache.${next}`, true);
          return true;
        }
        if (inSanctum && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, ORBITAL_FILTER_KEYS.indexOf(v.sanctum!.artFilter));
          const next = ORBITAL_FILTER_KEYS[(idx + dir + ORBITAL_FILTER_KEYS.length) % ORBITAL_FILTER_KEYS.length];
          ui.cue('page');
          v.sanctum!.onArtFilter(next);
          ui.focusOn(`sn.af.${next}`, true);
          return true;
        }
        if (inAtelier && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('at.wf.') || curFocus.startsWith('at.ws.'))) {
            const idx = Math.max(0, WORKSHOP_FILTER_KEYS.indexOf(v.atelier!.workshopFilter));
            const next = WORKSHOP_FILTER_KEYS[(idx + dir + WORKSHOP_FILTER_KEYS.length) % WORKSHOP_FILTER_KEYS.length];
            ui.cue('page');
            v.atelier!.onWorkshopFilter(next);
            ui.focusOn(`at.wf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, TETHER_FILTER_KEYS.indexOf(v.atelier!.tetherFilter));
          const next = TETHER_FILTER_KEYS[(idx + dir + TETHER_FILTER_KEYS.length) % TETHER_FILTER_KEYS.length];
          ui.cue('page');
          v.atelier!.onTetherFilter(next);
          ui.focusOn(`at.tf.${next}`, true);
          return true;
        }
        if (inArmory && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('ar.tf.') || curFocus.startsWith('ar.tr.'))) {
            const idx = Math.max(0, TROPHY_FILTER_KEYS.indexOf(v.armory!.trophyFilter));
            const next = TROPHY_FILTER_KEYS[(idx + dir + TROPHY_FILTER_KEYS.length) % TROPHY_FILTER_KEYS.length];
            ui.cue('page');
            v.armory!.onTrophyFilter(next);
            ui.focusOn(`ar.tf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, ARSENAL_FILTER_KEYS.indexOf(v.armory!.arsenalFilter));
          const next = ARSENAL_FILTER_KEYS[(idx + dir + ARSENAL_FILTER_KEYS.length) % ARSENAL_FILTER_KEYS.length];
          ui.cue('page');
          v.armory!.onArsenalFilter(next);
          ui.focusOn(`ar.ef.${next}`, true);
          return true;
        }
        if (inHorizon && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('hz.bf.') || curFocus.startsWith('hz.bc.'))) {
            const idx = Math.max(0, WAYBEACON_FILTER_KEYS.indexOf(v.horizon!.beaconFilter));
            const next = WAYBEACON_FILTER_KEYS[(idx + dir + WAYBEACON_FILTER_KEYS.length) % WAYBEACON_FILTER_KEYS.length];
            ui.cue('page');
            v.horizon!.onBeaconFilter(next);
            ui.focusOn(`hz.bf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, NOVA_FILTER_KEYS.indexOf(v.horizon!.novaFilter));
          const next = NOVA_FILTER_KEYS[(idx + dir + NOVA_FILTER_KEYS.length) % NOVA_FILTER_KEYS.length];
          ui.cue('page');
          v.horizon!.onNovaFilter(next);
          ui.focusOn(`hz.nf.${next}`, true);
          return true;
        }
        if (inVanguard && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('vg.df.') || curFocus.startsWith('vg.dk.'))) {
            const idx = Math.max(0, SKY_DOCK_FILTER_KEYS.indexOf(v.vanguard!.dockFilter));
            const next = SKY_DOCK_FILTER_KEYS[(idx + dir + SKY_DOCK_FILTER_KEYS.length) % SKY_DOCK_FILTER_KEYS.length];
            ui.cue('page');
            v.vanguard!.onDockFilter(next);
            ui.focusOn(`vg.df.${next}`, true);
            return true;
          }
          const idx = Math.max(0, WAVE_FILTER_KEYS.indexOf(v.vanguard!.waveFilter));
          const next = WAVE_FILTER_KEYS[(idx + dir + WAVE_FILTER_KEYS.length) % WAVE_FILTER_KEYS.length];
          ui.cue('page');
          v.vanguard!.onWaveFilter(next);
          ui.focusOn(`vg.wf.${next}`, true);
          return true;
        }
        if (inZenith && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('zn.rf.') || curFocus.startsWith('zn.rl.'))) {
            const idx = Math.max(0, CITADEL_FILTER_KEYS.indexOf(v.zenith!.relicFilter));
            const next = CITADEL_FILTER_KEYS[(idx + dir + CITADEL_FILTER_KEYS.length) % CITADEL_FILTER_KEYS.length];
            ui.cue('page');
            v.zenith!.onRelicFilter(next);
            ui.focusOn(`zn.rf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, SUMMON_FILTER_KEYS.indexOf(v.zenith!.summonFilter));
          const next = SUMMON_FILTER_KEYS[(idx + dir + SUMMON_FILTER_KEYS.length) % SUMMON_FILTER_KEYS.length];
          ui.cue('page');
          v.zenith!.onSummonFilter(next);
          ui.focusOn(`zn.sf.${next}`, true);
          return true;
        }
        if (inDominion && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('dm.bf.') || curFocus.startsWith('dm.br.'))) {
            const idx = Math.max(0, BRIDGE_FILTER_KEYS.indexOf(v.dominion!.bridgeFilter));
            const next = BRIDGE_FILTER_KEYS[(idx + dir + BRIDGE_FILTER_KEYS.length) % BRIDGE_FILTER_KEYS.length];
            ui.cue('page');
            v.dominion!.onBridgeFilter(next);
            ui.focusOn(`dm.bf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, SIGIL_FILTER_KEYS.indexOf(v.dominion!.fieldFilter));
          const next = SIGIL_FILTER_KEYS[(idx + dir + SIGIL_FILTER_KEYS.length) % SIGIL_FILTER_KEYS.length];
          ui.cue('page');
          v.dominion!.onFieldFilter(next);
          ui.focusOn(`dm.sf.${next}`, true);
          return true;
        }
        if (inFirmament && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('fm.of.') || curFocus.startsWith('fm.ob.'))) {
            const idx = Math.max(0, OBSERVATORY_FILTER_KEYS.indexOf(v.firmament!.observatoryFilter));
            const next = OBSERVATORY_FILTER_KEYS[(idx + dir + OBSERVATORY_FILTER_KEYS.length) % OBSERVATORY_FILTER_KEYS.length];
            ui.cue('page');
            v.firmament!.onObservatoryFilter(next);
            ui.focusOn(`fm.of.${next}`, true);
            return true;
          }
          const idx = Math.max(0, METEOR_FILTER_KEYS.indexOf(v.firmament!.meteorFilter));
          const next = METEOR_FILTER_KEYS[(idx + dir + METEOR_FILTER_KEYS.length) % METEOR_FILTER_KEYS.length];
          ui.cue('page');
          v.firmament!.onMeteorFilter(next);
          ui.focusOn(`fm.mf.${next}`, true);
          return true;
        }
        if (inBastion && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('bs.gf.') || curFocus.startsWith('bs.gt.'))) {
            const idx = Math.max(0, GATE_FILTER_KEYS.indexOf(v.bastion!.gateFilter));
            const next = GATE_FILTER_KEYS[(idx + dir + GATE_FILTER_KEYS.length) % GATE_FILTER_KEYS.length];
            ui.cue('page');
            v.bastion!.onGateFilter(next);
            ui.focusOn(`bs.gf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, RIFT_FILTER_KEYS.indexOf(v.bastion!.tearFilter));
          const next = RIFT_FILTER_KEYS[(idx + dir + RIFT_FILTER_KEYS.length) % RIFT_FILTER_KEYS.length];
          ui.cue('page');
          v.bastion!.onTearFilter(next);
          ui.focusOn(`bs.rf.${next}`, true);
          return true;
        }
        if (inWellspring && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('ws.ff.') || curFocus.startsWith('ws.fn.'))) {
            const idx = Math.max(0, FOUNTAIN_FILTER_KEYS.indexOf(v.wellspring!.fountainFilter));
            const next = FOUNTAIN_FILTER_KEYS[(idx + dir + FOUNTAIN_FILTER_KEYS.length) % FOUNTAIN_FILTER_KEYS.length];
            ui.cue('page');
            v.wellspring!.onFountainFilter(next);
            ui.focusOn(`ws.ff.${next}`, true);
            return true;
          }
          const idx = Math.max(0, BURST_FILTER_KEYS.indexOf(v.wellspring!.burstFilter));
          const next = BURST_FILTER_KEYS[(idx + dir + BURST_FILTER_KEYS.length) % BURST_FILTER_KEYS.length];
          ui.cue('page');
          v.wellspring!.onBurstFilter(next);
          ui.focusOn(`ws.bf.${next}`, true);
          return true;
        }
        if (inChronicle && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('ch.tf.') || curFocus.startsWith('ch.tw.'))) {
            const idx = Math.max(0, TOWER_FILTER_KEYS.indexOf(v.chronicle!.towerFilter));
            const next = TOWER_FILTER_KEYS[(idx + dir + TOWER_FILTER_KEYS.length) % TOWER_FILTER_KEYS.length];
            ui.cue('page');
            v.chronicle!.onTowerFilter(next);
            ui.focusOn(`ch.tf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, CHAIN_FILTER_KEYS.indexOf(v.chronicle!.chainFilter));
          const next = CHAIN_FILTER_KEYS[(idx + dir + CHAIN_FILTER_KEYS.length) % CHAIN_FILTER_KEYS.length];
          ui.cue('page');
          v.chronicle!.onChainFilter(next);
          ui.focusOn(`ch.cf.${next}`, true);
          return true;
        }
        if (inRequiem && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('rq.mf.') || curFocus.startsWith('rq.mn.'))) {
            const idx = Math.max(0, MONUMENT_FILTER_KEYS.indexOf(v.requiem!.monumentFilter));
            const next = MONUMENT_FILTER_KEYS[(idx + dir + MONUMENT_FILTER_KEYS.length) % MONUMENT_FILTER_KEYS.length];
            ui.cue('page');
            v.requiem!.onMonumentFilter(next);
            ui.focusOn(`rq.mf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, EXECUTION_FILTER_KEYS.indexOf(v.requiem!.executionFilter));
          const next = EXECUTION_FILTER_KEYS[(idx + dir + EXECUTION_FILTER_KEYS.length) % EXECUTION_FILTER_KEYS.length];
          ui.cue('page');
          v.requiem!.onExecutionFilter(next);
          ui.focusOn(`rq.ef.${next}`, true);
          return true;
        }
        if (inSolstice && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('sl.pf.') || curFocus.startsWith('sl.pv.'))) {
            const idx = Math.max(0, PAVILION_FILTER_KEYS.indexOf(v.solstice!.pavilionFilter));
            const next = PAVILION_FILTER_KEYS[(idx + dir + PAVILION_FILTER_KEYS.length) % PAVILION_FILTER_KEYS.length];
            ui.cue('page');
            v.solstice!.onPavilionFilter(next);
            ui.focusOn(`sl.pf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, PULSE_FILTER_KEYS.indexOf(v.solstice!.pulseFilter));
          const next = PULSE_FILTER_KEYS[(idx + dir + PULSE_FILTER_KEYS.length) % PULSE_FILTER_KEYS.length];
          ui.cue('page');
          v.solstice!.onPulseFilter(next);
          ui.focusOn(`sl.ef.${next}`, true);
          return true;
        }
        if (inVesper && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('vs.sf.') || curFocus.startsWith('vs.sp.'))) {
            const idx = Math.max(0, SPIRE_FILTER_KEYS.indexOf(v.vesper!.spireFilter));
            const next = SPIRE_FILTER_KEYS[(idx + dir + SPIRE_FILTER_KEYS.length) % SPIRE_FILTER_KEYS.length];
            ui.cue('page');
            v.vesper!.onSpireFilter(next);
            ui.focusOn(`vs.sf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, SLASH_FILTER_KEYS.indexOf(v.vesper!.slashFilter));
          const next = SLASH_FILTER_KEYS[(idx + dir + SLASH_FILTER_KEYS.length) % SLASH_FILTER_KEYS.length];
          ui.cue('page');
          v.vesper!.onSlashFilter(next);
          ui.focusOn(`vs.ef.${next}`, true);
          return true;
        }
        if (inAegis && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('ag.bf.') || curFocus.startsWith('ag.br.'))) {
            const idx = Math.max(0, BRAZIER_FILTER_KEYS.indexOf(v.aegis!.brazierFilter));
            const next = BRAZIER_FILTER_KEYS[(idx + dir + BRAZIER_FILTER_KEYS.length) % BRAZIER_FILTER_KEYS.length];
            ui.cue('page');
            v.aegis!.onBrazierFilter(next);
            ui.focusOn(`ag.bf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, DOME_FILTER_KEYS.indexOf(v.aegis!.domeFilter));
          const next = DOME_FILTER_KEYS[(idx + dir + DOME_FILTER_KEYS.length) % DOME_FILTER_KEYS.length];
          ui.cue('page');
          v.aegis!.onDomeFilter(next);
          ui.focusOn(`ag.ef.${next}`, true);
          return true;
        }
        if (inBeacon && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('bc.af.') || curFocus.startsWith('bc.ar.'))) {
            const idx = Math.max(0, ARCHWAY_FILTER_KEYS.indexOf(v.beacon!.archwayFilter));
            const next = ARCHWAY_FILTER_KEYS[(idx + dir + ARCHWAY_FILTER_KEYS.length) % ARCHWAY_FILTER_KEYS.length];
            ui.cue('page');
            v.beacon!.onArchwayFilter(next);
            ui.focusOn(`bc.af.${next}`, true);
            return true;
          }
          const idx = Math.max(0, VOLLEY_FILTER_KEYS.indexOf(v.beacon!.volleyFilter));
          const next = VOLLEY_FILTER_KEYS[(idx + dir + VOLLEY_FILTER_KEYS.length) % VOLLEY_FILTER_KEYS.length];
          ui.cue('page');
          v.beacon!.onVolleyFilter(next);
          ui.focusOn(`bc.ef.${next}`, true);
          return true;
        }
        if (inEclipse && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('ec.of.') || curFocus.startsWith('ec.ob.'))) {
            const idx = Math.max(0, OBELISK_FILTER_KEYS.indexOf(v.eclipse!.obeliskFilter));
            const next = OBELISK_FILTER_KEYS[(idx + dir + OBELISK_FILTER_KEYS.length) % OBELISK_FILTER_KEYS.length];
            ui.cue('page');
            v.eclipse!.onObeliskFilter(next);
            ui.focusOn(`ec.of.${next}`, true);
            return true;
          }
          const idx = Math.max(0, PILLAR_FILTER_KEYS.indexOf(v.eclipse!.pillarFilter));
          const next = PILLAR_FILTER_KEYS[(idx + dir + PILLAR_FILTER_KEYS.length) % PILLAR_FILTER_KEYS.length];
          ui.cue('page');
          v.eclipse!.onPillarFilter(next);
          ui.focusOn(`ec.ef.${next}`, true);
          return true;
        }
        if (inHalcyon && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('hl.tf.') || curFocus.startsWith('hl.tr.'))) {
            const idx = Math.max(0, TREE_FILTER_KEYS.indexOf(v.halcyon!.treeFilter));
            const next = TREE_FILTER_KEYS[(idx + dir + TREE_FILTER_KEYS.length) % TREE_FILTER_KEYS.length];
            ui.cue('page');
            v.halcyon!.onTreeFilter(next);
            ui.focusOn(`hl.tf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, VORTEX_FILTER_KEYS.indexOf(v.halcyon!.vortexFilter));
          const next = VORTEX_FILTER_KEYS[(idx + dir + VORTEX_FILTER_KEYS.length) % VORTEX_FILTER_KEYS.length];
          ui.cue('page');
          v.halcyon!.onVortexFilter(next);
          ui.focusOn(`hl.ef.${next}`, true);
          return true;
        }
        if (inSolarium && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('sr.cf.') || curFocus.startsWith('sr.cr.'))) {
            const idx = Math.max(0, CAIRN_FILTER_KEYS.indexOf(v.solarium!.cairnFilter));
            const next = CAIRN_FILTER_KEYS[(idx + dir + CAIRN_FILTER_KEYS.length) % CAIRN_FILTER_KEYS.length];
            ui.cue('page');
            v.solarium!.onCairnFilter(next);
            ui.focusOn(`sr.cf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, COMET_FILTER_KEYS.indexOf(v.solarium!.cometFilter));
          const next = COMET_FILTER_KEYS[(idx + dir + COMET_FILTER_KEYS.length) % COMET_FILTER_KEYS.length];
          ui.cue('page');
          v.solarium!.onCometFilter(next);
          ui.focusOn(`sr.ef.${next}`, true);
          return true;
        }
        if (inMeridian && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('md.df.') || curFocus.startsWith('md.dl.'))) {
            const idx = Math.max(0, SUNDIAL_FILTER_KEYS.indexOf(v.meridian!.sundialFilter));
            const next = SUNDIAL_FILTER_KEYS[(idx + dir + SUNDIAL_FILTER_KEYS.length) % SUNDIAL_FILTER_KEYS.length];
            ui.cue('page');
            v.meridian!.onSundialFilter(next);
            ui.focusOn(`md.df.${next}`, true);
            return true;
          }
          const idx = Math.max(0, SEAL_FILTER_KEYS.indexOf(v.meridian!.sealFilter));
          const next = SEAL_FILTER_KEYS[(idx + dir + SEAL_FILTER_KEYS.length) % SEAL_FILTER_KEYS.length];
          ui.cue('page');
          v.meridian!.onSealFilter(next);
          ui.focusOn(`md.ef.${next}`, true);
          return true;
        }
        if (inAstrolabe && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('as.of.') || curFocus.startsWith('as.or.'))) {
            const idx = Math.max(0, ORRERY_FILTER_KEYS.indexOf(v.astrolabe!.orreryFilter));
            const next = ORRERY_FILTER_KEYS[(idx + dir + ORRERY_FILTER_KEYS.length) % ORRERY_FILTER_KEYS.length];
            ui.cue('page');
            v.astrolabe!.onOrreryFilter(next);
            ui.focusOn(`as.of.${next}`, true);
            return true;
          }
          const idx = Math.max(0, HALO_FILTER_KEYS.indexOf(v.astrolabe!.haloFilter));
          const next = HALO_FILTER_KEYS[(idx + dir + HALO_FILTER_KEYS.length) % HALO_FILTER_KEYS.length];
          ui.cue('page');
          v.astrolabe!.onHaloFilter(next);
          ui.focusOn(`as.ef.${next}`, true);
          return true;
        }
        if (inPrismarium && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('jr.prismarium.bf.') || curFocus.startsWith('jr.prismarium.bc.'))) {
            const idx = Math.max(0, BEACON_FILTER_KEYS.indexOf(v.prismarium!.beaconFilter));
            const next = BEACON_FILTER_KEYS[(idx + dir + BEACON_FILTER_KEYS.length) % BEACON_FILTER_KEYS.length];
            ui.cue('page');
            v.prismarium!.onBeaconFilter(next);
            ui.focusOn(`jr.prismarium.bf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, BEAM_FILTER_KEYS.indexOf(v.prismarium!.beamFilter));
          const next = BEAM_FILTER_KEYS[(idx + dir + BEAM_FILTER_KEYS.length) % BEAM_FILTER_KEYS.length];
          ui.cue('page');
          v.prismarium!.onBeamFilter(next);
          ui.focusOn(`jr.prismarium.ef.${next}`, true);
          return true;
        }
        if (inReliquarium && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const curFocus = ui.focused();
          if (curFocus && (curFocus.startsWith('jr.reliquarium.rf.') || curFocus.startsWith('jr.reliquarium.rq.'))) {
            const idx = Math.max(0, RELIQUARY_FILTER_KEYS.indexOf(v.reliquarium!.reliquaryFilter));
            const next = RELIQUARY_FILTER_KEYS[(idx + dir + RELIQUARY_FILTER_KEYS.length) % RELIQUARY_FILTER_KEYS.length];
            ui.cue('page');
            v.reliquarium!.onReliquaryFilter(next);
            ui.focusOn(`jr.reliquarium.rf.${next}`, true);
            return true;
          }
          const idx = Math.max(0, GLYPH_FILTER_KEYS.indexOf(v.reliquarium!.glyphFilter));
          const next = GLYPH_FILTER_KEYS[(idx + dir + GLYPH_FILTER_KEYS.length) % GLYPH_FILTER_KEYS.length];
          ui.cue('page');
          v.reliquarium!.onGlyphFilter(next);
          ui.focusOn(`jr.reliquarium.ef.${next}`, true);
          return true;
        }
        if (inForge && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, FORGE_RANK_KEYS.indexOf(v.forgePlanner!.targetRank));
          const next = FORGE_RANK_KEYS[(idx + dir + FORGE_RANK_KEYS.length) % FORGE_RANK_KEYS.length];
          ui.cue('page');
          v.forgePlanner!.onSelectRank(next);
          ui.focusOn(`fp.rank.${next}`, true);
          return true;
        }
        if (inMilestones && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, MILESTONE_GROUP_KEYS.indexOf(v.milestones!.activeGroup));
          const next = MILESTONE_GROUP_KEYS[(idx + dir + MILESTONE_GROUP_KEYS.length) % MILESTONE_GROUP_KEYS.length];
          ui.cue('page');
          v.milestones!.onGroup(next);
          return true;
        }
        if (inLore && (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowRight' || e.key === 'PageDown')) {
          const dir = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
          const idx = Math.max(0, LORE_CATEGORY_KEYS.indexOf(v.lore!.activeCategory));
          const next = LORE_CATEGORY_KEYS[(idx + dir + LORE_CATEGORY_KEYS.length) % LORE_CATEGORY_KEYS.length];
          ui.cue('page');
          v.lore!.onCategory(next);
          return true;
        }
        if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && at > 0) { turn(at - 1); return true; }
        if ((e.key === 'ArrowRight' || e.key === 'PageDown') && at < spreads - 1) { turn(at + 1); return true; }
        const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d && rows) {
          const j = Math.min(rows - 1, Math.max(0, chosen + d));
          if (inRecipes) {
            const curScroll = v.recipes!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + RECIPE_LIST_VISIBLE ? j - RECIPE_LIST_VISIBLE + 1 : curScroll;
            v.recipes!.onRow(j);
            const focusIdx = Math.max(0, Math.min(RECIPE_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`rcp.row.${focusIdx}`, true);
          } else if (inBestiary) {
            const curScroll = v.bestiary!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + BESTIARY_LIST_VISIBLE ? j - BESTIARY_LIST_VISIBLE + 1 : curScroll;
            v.bestiary!.onRow(j);
            const focusIdx = Math.max(0, Math.min(BESTIARY_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`bst.row.${focusIdx}`, true);
          } else if (inEncounters) {
            const curScroll = v.encounters!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + ENCOUNTER_LIST_VISIBLE ? j - ENCOUNTER_LIST_VISIBLE + 1 : curScroll;
            v.encounters!.onRow(j);
            const focusIdx = Math.max(0, Math.min(ENCOUNTER_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`enc.row.${focusIdx}`, true);
          } else if (inCrucible) {
            const ev = v.crucible!.events[j];
            if (ev) {
              v.crucible!.onFocusEvent(ev.id);
              ui.focusOn(`cr.ev.${ev.id}`, true);
            }
          } else if (inTown) {
            const curScroll = v.townRoster!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + TOWN_LIST_VISIBLE ? j - TOWN_LIST_VISIBLE + 1 : curScroll;
            v.townRoster!.onRow(j);
            const focusIdx = Math.max(0, Math.min(TOWN_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`jr.town.row.${focusIdx}`, true);
          } else if (inAtlas) {
            const curScroll = v.atlas!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + ATLAS_LIST_VISIBLE ? j - ATLAS_LIST_VISIBLE + 1 : curScroll;
            v.atlas!.onRow(j);
            const focusIdx = Math.max(0, Math.min(ATLAS_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`jr.atlas.row.${focusIdx}`, true);
          } else if (inStudio) {
            const curScroll = v.jukebox!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + JUKEBOX_LIST_VISIBLE ? j - JUKEBOX_LIST_VISIBLE + 1 : curScroll;
            v.jukebox!.onRow(j);
            const focusIdx = Math.max(0, Math.min(JUKEBOX_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`jk.row.${focusIdx}`, true);
          } else if (inShrines) {
            const portal = v.shrines!.portals[j];
            if (portal) {
              v.shrines!.onFocusPortal(portal.id);
              ui.focusOn(`sh.portal.${portal.id}`, true);
            }
          } else if (inReliquary) {
            const curScroll = v.reliquary!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + RELIQUARY_LIST_VISIBLE ? j - RELIQUARY_LIST_VISIBLE + 1 : curScroll;
            v.reliquary!.onRow(j);
            const focusIdx = Math.max(0, Math.min(RELIQUARY_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`mr.row.${focusIdx}`, true);
          } else if (inGrimoire) {
            const echo = v.grimoire!.echoes[j];
            if (echo) {
              v.grimoire!.onAttuneEcho(echo.id);
              ui.focusOn(`gr.echo.${echo.id}`, true);
            }
          } else if (inExpeditions) {
            const trap = v.expeditions!.traps[j];
            if (trap) {
              v.expeditions!.onPinCounter(trap.id);
              ui.focusOn(`ex.trap.${trap.id}`, true);
            }
          } else if (inVaults) {
            const ward = v.vaults!.wards[j];
            if (ward) {
              v.vaults!.onPinWard(ward.id);
              ui.focusOn(`vt.ward.${ward.id}`, true);
            }
          } else if (inSanctum) {
            const art = v.sanctum!.arts[j];
            if (art) {
              v.sanctum!.onSelectArt(art.id);
              ui.focusOn(`sn.art.${art.id}`, true);
            }
          } else if (inAtelier) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('at.ws.') || curFocus.startsWith('at.wf.'))) {
              const wsList = v.atelier!.workshops;
              if (wsList.length) {
                const curIdx = v.atelier!.selectedWorkshopId
                  ? wsList.findIndex((ws) => ws.id === v.atelier!.selectedWorkshopId)
                  : -1;
                const nextIdx = Math.min(wsList.length - 1, Math.max(0, curIdx + d));
                const ws = wsList[nextIdx];
                if (ws) {
                  v.atelier!.onSelectWorkshop(ws.id);
                  ui.focusOn(`at.ws.${ws.id}`, true);
                }
              } else {
                ui.focusOn(atelierFocusId(v.atelier!), true);
              }
            } else {
              const thList = v.atelier!.tethers;
              if (thList.length) {
                const curIdx = v.atelier!.selectedTetherId
                  ? thList.findIndex((th) => th.id === v.atelier!.selectedTetherId)
                  : -1;
                const nextIdx = Math.min(thList.length - 1, Math.max(0, curIdx + d));
                const th = thList[nextIdx];
                if (th) {
                  v.atelier!.onSelectTether(th.id);
                  ui.focusOn(`at.th.${th.id}`, true);
                }
              } else {
                ui.focusOn(atelierRightFocusId(v.atelier!), true);
              }
            }
          } else if (inArmory) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('ar.tr.') || curFocus.startsWith('ar.tf.'))) {
              const trList = v.armory!.trophies;
              if (trList.length) {
                const curIdx = v.armory!.selectedTrophyId
                  ? trList.findIndex((tr) => tr.id === v.armory!.selectedTrophyId)
                  : -1;
                const nextIdx = Math.min(trList.length - 1, Math.max(0, curIdx + d));
                const tr = trList[nextIdx];
                if (tr) {
                  v.armory!.onSelectTrophy(tr.id);
                  ui.focusOn(`ar.tr.${tr.id}`, true);
                }
              } else {
                ui.focusOn(armoryFocusId(v.armory!), true);
              }
            } else {
              const fmList = v.armory!.forms;
              if (fmList.length) {
                const curIdx = v.armory!.pinnedFormId
                  ? fmList.findIndex((fm) => fm.id === v.armory!.pinnedFormId)
                  : -1;
                const nextIdx = Math.min(fmList.length - 1, Math.max(0, curIdx + d));
                const fm = fmList[nextIdx];
                if (fm) {
                  v.armory!.onPinForm(fm.id);
                  ui.focusOn(`ar.fm.${fm.id}`, true);
                }
              } else {
                ui.focusOn(armoryRightFocusId(v.armory!), true);
              }
            }
          } else if (inHorizon) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('hz.bc.') || curFocus.startsWith('hz.bf.'))) {
              const bcList = v.horizon!.beacons;
              if (bcList.length) {
                const curIdx = v.horizon!.selectedBeaconId
                  ? bcList.findIndex((bc) => bc.id === v.horizon!.selectedBeaconId)
                  : -1;
                const nextIdx = Math.min(bcList.length - 1, Math.max(0, curIdx + d));
                const bc = bcList[nextIdx];
                if (bc) {
                  v.horizon!.onSelectBeacon(bc.id);
                  ui.focusOn(`hz.bc.${bc.id}`, true);
                }
              } else {
                ui.focusOn(horizonFocusId(v.horizon!), true);
              }
            } else {
              const nvList = v.horizon!.novas;
              if (nvList.length) {
                const curIdx = v.horizon!.selectedNovaId
                  ? nvList.findIndex((nv) => nv.id === v.horizon!.selectedNovaId)
                  : -1;
                const nextIdx = Math.min(nvList.length - 1, Math.max(0, curIdx + d));
                const nv = nvList[nextIdx];
                if (nv) {
                  v.horizon!.onSelectNova(nv.id);
                  ui.focusOn(`hz.nv.${nv.id}`, true);
                }
              } else {
                ui.focusOn(horizonRightFocusId(v.horizon!), true);
              }
            }
          } else if (inVanguard) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('vg.dk.') || curFocus.startsWith('vg.df.'))) {
              const dkList = v.vanguard!.docks;
              if (dkList.length) {
                const curIdx = v.vanguard!.selectedDockId
                  ? dkList.findIndex((dk) => dk.id === v.vanguard!.selectedDockId)
                  : -1;
                const nextIdx = Math.min(dkList.length - 1, Math.max(0, curIdx + d));
                const dk = dkList[nextIdx];
                if (dk) {
                  v.vanguard!.onSelectDock(dk.id);
                  ui.focusOn(`vg.dk.${dk.id}`, true);
                }
              } else {
                ui.focusOn(vanguardFocusId(v.vanguard!), true);
              }
            } else {
              const wvList = v.vanguard!.waves;
              if (wvList.length) {
                const curIdx = v.vanguard!.selectedWaveId
                  ? wvList.findIndex((wv) => wv.id === v.vanguard!.selectedWaveId)
                  : -1;
                const nextIdx = Math.min(wvList.length - 1, Math.max(0, curIdx + d));
                const wv = wvList[nextIdx];
                if (wv) {
                  v.vanguard!.onSelectWave(wv.id);
                  ui.focusOn(`vg.wv.${wv.id}`, true);
                }
              } else {
                ui.focusOn(vanguardRightFocusId(v.vanguard!), true);
              }
            }
          } else if (inZenith) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('zn.rl.') || curFocus.startsWith('zn.rf.'))) {
              const rlList = v.zenith!.relics;
              if (rlList.length) {
                const curIdx = v.zenith!.selectedRelicId
                  ? rlList.findIndex((rl) => rl.id === v.zenith!.selectedRelicId)
                  : -1;
                const nextIdx = Math.min(rlList.length - 1, Math.max(0, curIdx + d));
                const rl = rlList[nextIdx];
                if (rl) {
                  v.zenith!.onSelectRelic(rl.id);
                  ui.focusOn(`zn.rl.${rl.id}`, true);
                }
              } else {
                ui.focusOn(zenithFocusId(v.zenith!), true);
              }
            } else {
              const smList = v.zenith!.summons;
              if (smList.length) {
                const curIdx = v.zenith!.selectedSummonId
                  ? smList.findIndex((sm) => sm.id === v.zenith!.selectedSummonId)
                  : -1;
                const nextIdx = Math.min(smList.length - 1, Math.max(0, curIdx + d));
                const sm = smList[nextIdx];
                if (sm) {
                  v.zenith!.onSelectSummon(sm.id);
                  ui.focusOn(`zn.sm.${sm.id}`, true);
                }
              } else {
                ui.focusOn(zenithRightFocusId(v.zenith!), true);
              }
            }
          } else if (inDominion) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('dm.br.') || curFocus.startsWith('dm.bf.'))) {
              const brList = v.dominion!.bridges;
              if (brList.length) {
                const curIdx = v.dominion!.selectedBridgeId
                  ? brList.findIndex((br) => br.id === v.dominion!.selectedBridgeId)
                  : -1;
                const nextIdx = Math.min(brList.length - 1, Math.max(0, curIdx + d));
                const br = brList[nextIdx];
                if (br) {
                  v.dominion!.onSelectBridge(br.id);
                  ui.focusOn(`dm.br.${br.id}`, true);
                }
              } else {
                ui.focusOn(dominionFocusId(v.dominion!), true);
              }
            } else {
              const flList = v.dominion!.fields;
              if (flList.length) {
                const curIdx = v.dominion!.selectedFieldId
                  ? flList.findIndex((fl) => fl.id === v.dominion!.selectedFieldId)
                  : -1;
                const nextIdx = Math.min(flList.length - 1, Math.max(0, curIdx + d));
                const fl = flList[nextIdx];
                if (fl) {
                  v.dominion!.onSelectField(fl.id);
                  ui.focusOn(`dm.fl.${fl.id}`, true);
                }
              } else {
                ui.focusOn(dominionRightFocusId(v.dominion!), true);
              }
            }
          } else if (inFirmament) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('fm.ob.') || curFocus.startsWith('fm.of.'))) {
              const obList = v.firmament!.observatories;
              if (obList.length) {
                const curIdx = v.firmament!.selectedObservatoryId
                  ? obList.findIndex((ob) => ob.id === v.firmament!.selectedObservatoryId)
                  : -1;
                const nextIdx = Math.min(obList.length - 1, Math.max(0, curIdx + d));
                const ob = obList[nextIdx];
                if (ob) {
                  v.firmament!.onSelectObservatory(ob.id);
                  ui.focusOn(`fm.ob.${ob.id}`, true);
                }
              } else {
                ui.focusOn(firmamentFocusId(v.firmament!), true);
              }
            } else {
              const mtList = v.firmament!.meteors;
              if (mtList.length) {
                const curIdx = v.firmament!.selectedMeteorId
                  ? mtList.findIndex((mt) => mt.id === v.firmament!.selectedMeteorId)
                  : -1;
                const nextIdx = Math.min(mtList.length - 1, Math.max(0, curIdx + d));
                const mt = mtList[nextIdx];
                if (mt) {
                  v.firmament!.onSelectMeteor(mt.id);
                  ui.focusOn(`fm.mt.${mt.id}`, true);
                }
              } else {
                ui.focusOn(firmamentRightFocusId(v.firmament!), true);
              }
            }
          } else if (inBastion) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('bs.gt.') || curFocus.startsWith('bs.gf.'))) {
              const gtList = v.bastion!.gates;
              if (gtList.length) {
                const curIdx = v.bastion!.selectedGateId
                  ? gtList.findIndex((gt) => gt.id === v.bastion!.selectedGateId)
                  : -1;
                const nextIdx = Math.min(gtList.length - 1, Math.max(0, curIdx + d));
                const gt = gtList[nextIdx];
                if (gt) {
                  v.bastion!.onSelectGate(gt.id);
                  ui.focusOn(`bs.gt.${gt.id}`, true);
                }
              } else {
                ui.focusOn(bastionFocusId(v.bastion!), true);
              }
            } else {
              const rtList = v.bastion!.tears;
              if (rtList.length) {
                const curIdx = v.bastion!.selectedTearId
                  ? rtList.findIndex((rt) => rt.id === v.bastion!.selectedTearId)
                  : -1;
                const nextIdx = Math.min(rtList.length - 1, Math.max(0, curIdx + d));
                const rt = rtList[nextIdx];
                if (rt) {
                  v.bastion!.onSelectTear(rt.id);
                  ui.focusOn(`bs.rt.${rt.id}`, true);
                }
              } else {
                ui.focusOn(bastionRightFocusId(v.bastion!), true);
              }
            }
          } else if (inWellspring) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('ws.fn.') || curFocus.startsWith('ws.ff.'))) {
              const fnList = v.wellspring!.fountains;
              if (fnList.length) {
                const curIdx = v.wellspring!.selectedFountainId
                  ? fnList.findIndex((fn) => fn.id === v.wellspring!.selectedFountainId)
                  : -1;
                const nextIdx = Math.min(fnList.length - 1, Math.max(0, curIdx + d));
                const fn = fnList[nextIdx];
                if (fn) {
                  v.wellspring!.onSelectFountain(fn.id);
                  ui.focusOn(`ws.fn.${fn.id}`, true);
                }
              } else {
                ui.focusOn(wellspringFocusId(v.wellspring!), true);
              }
            } else {
              const pbList = v.wellspring!.bursts;
              if (pbList.length) {
                const curIdx = v.wellspring!.selectedBurstId
                  ? pbList.findIndex((pb) => pb.id === v.wellspring!.selectedBurstId)
                  : -1;
                const nextIdx = Math.min(pbList.length - 1, Math.max(0, curIdx + d));
                const pb = pbList[nextIdx];
                if (pb) {
                  v.wellspring!.onSelectBurst(pb.id);
                  ui.focusOn(`ws.pb.${pb.id}`, true);
                }
              } else {
                ui.focusOn(wellspringRightFocusId(v.wellspring!), true);
              }
            }
          } else if (inChronicle) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('ch.tw.') || curFocus.startsWith('ch.tf.'))) {
              const twList = v.chronicle!.towers;
              if (twList.length) {
                const curIdx = v.chronicle!.selectedTowerId
                  ? twList.findIndex((tw) => tw.id === v.chronicle!.selectedTowerId)
                  : -1;
                const nextIdx = Math.min(twList.length - 1, Math.max(0, curIdx + d));
                const tw = twList[nextIdx];
                if (tw) {
                  v.chronicle!.onSelectTower(tw.id);
                  ui.focusOn(`ch.tw.${tw.id}`, true);
                }
              } else {
                ui.focusOn(chronicleFocusId(v.chronicle!), true);
              }
            } else {
              const cnList = v.chronicle!.chains;
              if (cnList.length) {
                const curIdx = v.chronicle!.selectedChainId
                  ? cnList.findIndex((cn) => cn.id === v.chronicle!.selectedChainId)
                  : -1;
                const nextIdx = Math.min(cnList.length - 1, Math.max(0, curIdx + d));
                const cn = cnList[nextIdx];
                if (cn) {
                  v.chronicle!.onSelectChain(cn.id);
                  ui.focusOn(`ch.cn.${cn.id}`, true);
                }
              } else {
                ui.focusOn(chronicleRightFocusId(v.chronicle!), true);
              }
            }
          } else if (inRequiem) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('rq.mn.') || curFocus.startsWith('rq.mf.'))) {
              const mnList = v.requiem!.monuments;
              if (mnList.length) {
                const curIdx = v.requiem!.selectedMonumentId
                  ? mnList.findIndex((mn) => mn.id === v.requiem!.selectedMonumentId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : mnList.length - 1)
                    : (curIdx + d + mnList.length) % mnList.length;
                const mn = mnList[nextIdx];
                if (mn) {
                  v.requiem!.onSelectMonument(mn.id);
                  ui.focusOn(`rq.mn.${mn.id}`, true);
                }
              } else {
                ui.focusOn(requiemFocusId(v.requiem!), true);
              }
            } else {
              const exList = v.requiem!.executions;
              if (exList.length) {
                const curIdx = v.requiem!.selectedExecutionId
                  ? exList.findIndex((ex) => ex.id === v.requiem!.selectedExecutionId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : exList.length - 1)
                    : (curIdx + d + exList.length) % exList.length;
                const ex = exList[nextIdx];
                if (ex) {
                  v.requiem!.onSelectExecution(ex.id);
                  ui.focusOn(`rq.ex.${ex.id}`, true);
                }
              } else {
                ui.focusOn(requiemRightFocusId(v.requiem!), true);
              }
            }
          } else if (inSolstice) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('sl.pv.') || curFocus.startsWith('sl.pf.'))) {
              const pvList = v.solstice!.pavilions;
              if (pvList.length) {
                const curIdx = v.solstice!.selectedPavilionId
                  ? pvList.findIndex((pv) => pv.id === v.solstice!.selectedPavilionId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : pvList.length - 1)
                    : (curIdx + d + pvList.length) % pvList.length;
                const pv = pvList[nextIdx];
                if (pv) {
                  v.solstice!.onSelectPavilion(pv.id);
                  ui.focusOn(`sl.pv.${pv.id}`, true);
                }
              } else {
                ui.focusOn(solsticeFocusId(v.solstice!), true);
              }
            } else {
              const pwList = v.solstice!.pulses;
              if (pwList.length) {
                const curIdx = v.solstice!.selectedPulseId
                  ? pwList.findIndex((pw) => pw.id === v.solstice!.selectedPulseId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : pwList.length - 1)
                    : (curIdx + d + pwList.length) % pwList.length;
                const pw = pwList[nextIdx];
                if (pw) {
                  v.solstice!.onSelectPulse(pw.id);
                  ui.focusOn(`sl.pw.${pw.id}`, true);
                }
              } else {
                ui.focusOn(solsticeRightFocusId(v.solstice!), true);
              }
            }
          } else if (inVesper) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('vs.sp.') || curFocus.startsWith('vs.sf.'))) {
              const spList = v.vesper!.spires;
              if (spList.length) {
                const curIdx = v.vesper!.selectedSpireId
                  ? spList.findIndex((sp) => sp.id === v.vesper!.selectedSpireId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : spList.length - 1)
                    : (curIdx + d + spList.length) % spList.length;
                const sp = spList[nextIdx];
                if (sp) {
                  v.vesper!.onSelectSpire(sp.id);
                  ui.focusOn(`vs.sp.${sp.id}`, true);
                }
              } else {
                ui.focusOn(vesperFocusId(v.vesper!), true);
              }
            } else {
              const slList = v.vesper!.slashes;
              if (slList.length) {
                const curIdx = v.vesper!.selectedSlashId
                  ? slList.findIndex((sl) => sl.id === v.vesper!.selectedSlashId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : slList.length - 1)
                    : (curIdx + d + slList.length) % slList.length;
                const sl = slList[nextIdx];
                if (sl) {
                  v.vesper!.onSelectSlash(sl.id);
                  ui.focusOn(`vs.sl.${sl.id}`, true);
                }
              } else {
                ui.focusOn(vesperRightFocusId(v.vesper!), true);
              }
            }
          } else if (inAegis) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('ag.br.') || curFocus.startsWith('ag.bf.'))) {
              const brList = v.aegis!.braziers;
              if (brList.length) {
                const curIdx = v.aegis!.selectedBrazierId
                  ? brList.findIndex((br) => br.id === v.aegis!.selectedBrazierId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : brList.length - 1)
                    : (curIdx + d + brList.length) % brList.length;
                const br = brList[nextIdx];
                if (br) {
                  v.aegis!.onSelectBrazier(br.id);
                  ui.focusOn(`ag.br.${br.id}`, true);
                }
              } else {
                ui.focusOn(aegisFocusId(v.aegis!), true);
              }
            } else {
              const dmList = v.aegis!.domes;
              if (dmList.length) {
                const curIdx = v.aegis!.selectedDomeId
                  ? dmList.findIndex((dm) => dm.id === v.aegis!.selectedDomeId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : dmList.length - 1)
                    : (curIdx + d + dmList.length) % dmList.length;
                const dm = dmList[nextIdx];
                if (dm) {
                  v.aegis!.onSelectDome(dm.id);
                  ui.focusOn(`ag.dm.${dm.id}`, true);
                }
              } else {
                ui.focusOn(aegisRightFocusId(v.aegis!), true);
              }
            }
          } else if (inBeacon) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('bc.ar.') || curFocus.startsWith('bc.af.'))) {
              const arList = v.beacon!.archways;
              if (arList.length) {
                const curIdx = v.beacon!.selectedArchwayId
                  ? arList.findIndex((ar) => ar.id === v.beacon!.selectedArchwayId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : arList.length - 1)
                    : (curIdx + d + arList.length) % arList.length;
                const ar = arList[nextIdx];
                if (ar) {
                  v.beacon!.onSelectArchway(ar.id);
                  ui.focusOn(`bc.ar.${ar.id}`, true);
                }
              } else {
                ui.focusOn(beaconFocusId(v.beacon!), true);
              }
            } else {
              const vlList = v.beacon!.volleys;
              if (vlList.length) {
                const curIdx = v.beacon!.selectedVolleyId
                  ? vlList.findIndex((vl) => vl.id === v.beacon!.selectedVolleyId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : vlList.length - 1)
                    : (curIdx + d + vlList.length) % vlList.length;
                const vl = vlList[nextIdx];
                if (vl) {
                  v.beacon!.onSelectVolley(vl.id);
                  ui.focusOn(`bc.vl.${vl.id}`, true);
                }
              } else {
                ui.focusOn(beaconRightFocusId(v.beacon!), true);
              }
            }
          } else if (inEclipse) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('ec.ob.') || curFocus.startsWith('ec.of.'))) {
              const obList = v.eclipse!.obelisks;
              if (obList.length) {
                const curIdx = v.eclipse!.selectedObeliskId
                  ? obList.findIndex((ob) => ob.id === v.eclipse!.selectedObeliskId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : obList.length - 1)
                    : (curIdx + d + obList.length) % obList.length;
                const ob = obList[nextIdx];
                if (ob) {
                  v.eclipse!.onSelectObelisk(ob.id);
                  ui.focusOn(`ec.ob.${ob.id}`, true);
                }
              } else {
                ui.focusOn(eclipseFocusId(v.eclipse!), true);
              }
            } else {
              const npList = v.eclipse!.pillars;
              if (npList.length) {
                const curIdx = v.eclipse!.selectedPillarId
                  ? npList.findIndex((np) => np.id === v.eclipse!.selectedPillarId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : npList.length - 1)
                    : (curIdx + d + npList.length) % npList.length;
                const np = npList[nextIdx];
                if (np) {
                  v.eclipse!.onSelectPillar(np.id);
                  ui.focusOn(`ec.np.${np.id}`, true);
                }
              } else {
                ui.focusOn(eclipseRightFocusId(v.eclipse!), true);
              }
            }
          } else if (inHalcyon) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('hl.tr.') || curFocus.startsWith('hl.tf.'))) {
              const trList = v.halcyon!.trees;
              if (trList.length) {
                const curIdx = v.halcyon!.selectedTreeId
                  ? trList.findIndex((tr) => tr.id === v.halcyon!.selectedTreeId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : trList.length - 1)
                    : (curIdx + d + trList.length) % trList.length;
                const tr = trList[nextIdx];
                if (tr) {
                  v.halcyon!.onSelectTree(tr.id);
                  ui.focusOn(`hl.tr.${tr.id}`, true);
                }
              } else {
                ui.focusOn(halcyonFocusId(v.halcyon!), true);
              }
            } else {
              const vxList = v.halcyon!.vortexes;
              if (vxList.length) {
                const curIdx = v.halcyon!.selectedVortexId
                  ? vxList.findIndex((vx) => vx.id === v.halcyon!.selectedVortexId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : vxList.length - 1)
                    : (curIdx + d + vxList.length) % vxList.length;
                const vx = vxList[nextIdx];
                if (vx) {
                  v.halcyon!.onSelectVortex(vx.id);
                  ui.focusOn(`hl.vx.${vx.id}`, true);
                }
              } else {
                ui.focusOn(halcyonRightFocusId(v.halcyon!), true);
              }
            }
          } else if (inSolarium) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('sr.cr.') || curFocus.startsWith('sr.cf.'))) {
              const crList = v.solarium!.cairns;
              if (crList.length) {
                const curIdx = v.solarium!.selectedCairnId
                  ? crList.findIndex((cr) => cr.id === v.solarium!.selectedCairnId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : crList.length - 1)
                    : (curIdx + d + crList.length) % crList.length;
                const cr = crList[nextIdx];
                if (cr) {
                  v.solarium!.onSelectCairn(cr.id);
                  ui.focusOn(`sr.cr.${cr.id}`, true);
                }
              } else {
                ui.focusOn(solariumFocusId(v.solarium!), true);
              }
            } else {
              const cmList = v.solarium!.comets;
              if (cmList.length) {
                const curIdx = v.solarium!.selectedCometId
                  ? cmList.findIndex((cm) => cm.id === v.solarium!.selectedCometId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : cmList.length - 1)
                    : (curIdx + d + cmList.length) % cmList.length;
                const cm = cmList[nextIdx];
                if (cm) {
                  v.solarium!.onSelectComet(cm.id);
                  ui.focusOn(`sr.cm.${cm.id}`, true);
                }
              } else {
                ui.focusOn(solariumRightFocusId(v.solarium!), true);
              }
            }
          } else if (inMeridian) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('md.dl.') || curFocus.startsWith('md.df.'))) {
              const dlList = v.meridian!.sundials;
              if (dlList.length) {
                const curIdx = v.meridian!.selectedSundialId
                  ? dlList.findIndex((dl) => dl.id === v.meridian!.selectedSundialId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : dlList.length - 1)
                    : (curIdx + d + dlList.length) % dlList.length;
                const dl = dlList[nextIdx];
                if (dl) {
                  v.meridian!.onSelectSundial(dl.id);
                  ui.focusOn(`md.dl.${dl.id}`, true);
                }
              } else {
                ui.focusOn(meridianFocusId(v.meridian!), true);
              }
            } else {
              const slList = v.meridian!.seals;
              if (slList.length) {
                const curIdx = v.meridian!.selectedSealId
                  ? slList.findIndex((sl) => sl.id === v.meridian!.selectedSealId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : slList.length - 1)
                    : (curIdx + d + slList.length) % slList.length;
                const sl = slList[nextIdx];
                if (sl) {
                  v.meridian!.onSelectSeal(sl.id);
                  ui.focusOn(`md.sl.${sl.id}`, true);
                }
              } else {
                ui.focusOn(meridianRightFocusId(v.meridian!), true);
              }
            }
          } else if (inAstrolabe) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('as.or.') || curFocus.startsWith('as.of.'))) {
              const orList = v.astrolabe!.orreries;
              if (orList.length) {
                const curIdx = v.astrolabe!.selectedOrreryId
                  ? orList.findIndex((or) => or.id === v.astrolabe!.selectedOrreryId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : orList.length - 1)
                    : (curIdx + d + orList.length) % orList.length;
                const or = orList[nextIdx];
                if (or) {
                  v.astrolabe!.onSelectOrrery(or.id);
                  ui.focusOn(`as.or.${or.id}`, true);
                }
              } else {
                ui.focusOn(astrolabeFocusId(v.astrolabe!), true);
              }
            } else {
              const hlList = v.astrolabe!.halos;
              if (hlList.length) {
                const curIdx = v.astrolabe!.selectedHaloId
                  ? hlList.findIndex((hl) => hl.id === v.astrolabe!.selectedHaloId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : hlList.length - 1)
                    : (curIdx + d + hlList.length) % hlList.length;
                const hl = hlList[nextIdx];
                if (hl) {
                  v.astrolabe!.onSelectHalo(hl.id);
                  ui.focusOn(`as.hl.${hl.id}`, true);
                }
              } else {
                ui.focusOn(astrolabeRightFocusId(v.astrolabe!), true);
              }
            }
          } else if (inPrismarium) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('jr.prismarium.bc.') || curFocus.startsWith('jr.prismarium.bf.'))) {
              const bcList = v.prismarium!.beacons;
              if (bcList.length) {
                const curIdx = v.prismarium!.selectedBeaconId
                  ? bcList.findIndex((bc) => bc.id === v.prismarium!.selectedBeaconId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : bcList.length - 1)
                    : (curIdx + d + bcList.length) % bcList.length;
                const bc = bcList[nextIdx];
                if (bc) {
                  v.prismarium!.onSelectBeacon(bc.id);
                  ui.focusOn(`jr.prismarium.bc.${bc.id}`, true);
                }
              } else {
                ui.focusOn(prismariumFocusId(v.prismarium!), true);
              }
            } else {
              const bmList = v.prismarium!.beams;
              if (bmList.length) {
                const curIdx = v.prismarium!.selectedBeamId
                  ? bmList.findIndex((bm) => bm.id === v.prismarium!.selectedBeamId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : bmList.length - 1)
                    : (curIdx + d + bmList.length) % bmList.length;
                const bm = bmList[nextIdx];
                if (bm) {
                  v.prismarium!.onSelectBeam(bm.id);
                  ui.focusOn(`jr.prismarium.bm.${bm.id}`, true);
                }
              } else {
                ui.focusOn(prismariumRightFocusId(v.prismarium!), true);
              }
            }
          } else if (inReliquarium) {
            const curFocus = ui.focused();
            if (curFocus && (curFocus.startsWith('jr.reliquarium.rq.') || curFocus.startsWith('jr.reliquarium.rf.'))) {
              const rqList = v.reliquarium!.reliquaries;
              if (rqList.length) {
                const curIdx = v.reliquarium!.selectedReliquaryId
                  ? rqList.findIndex((rq) => rq.id === v.reliquarium!.selectedReliquaryId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : rqList.length - 1)
                    : (curIdx + d + rqList.length) % rqList.length;
                const rq = rqList[nextIdx];
                if (rq) {
                  v.reliquarium!.onSelectReliquary(rq.id);
                  ui.focusOn(`jr.reliquarium.rq.${rq.id}`, true);
                }
              } else {
                ui.focusOn(reliquariumFocusId(v.reliquarium!), true);
              }
            } else {
              const glList = v.reliquarium!.glyphs;
              if (glList.length) {
                const curIdx = v.reliquarium!.selectedGlyphId
                  ? glList.findIndex((gl) => gl.id === v.reliquarium!.selectedGlyphId)
                  : -1;
                const nextIdx =
                  curIdx < 0
                    ? (d > 0 ? 0 : glList.length - 1)
                    : (curIdx + d + glList.length) % glList.length;
                const gl = glList[nextIdx];
                if (gl) {
                  v.reliquarium!.onSelectGlyph(gl.id);
                  ui.focusOn(`jr.reliquarium.gl.${gl.id}`, true);
                }
              } else {
                ui.focusOn(reliquariumRightFocusId(v.reliquarium!), true);
              }
            }
          } else if (inLoadout) {
            v.loadout!.trials.onTrial(j);
            ui.focusOn(`bld.trial.${j}`, true);
          } else if (inPresets) {
            const slot = v.buildPresets!.slots[j];
            if (slot) {
              v.buildPresets!.onSelectSlot(slot.id);
              ui.focusOn(`bp.slot.${slot.id}`, true);
            }
          } else if (inForge) {
            const slot = v.forgePlanner!.slots[j];
            if (slot) {
              v.forgePlanner!.onSelectSlot(slot.id);
              ui.focusOn(`fp.slot.${slot.id}`, true);
            }
          } else if (inMilestones) {
            const curScroll = v.milestones!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + MILESTONE_LIST_VISIBLE ? j - MILESTONE_LIST_VISIBLE + 1 : curScroll;
            v.milestones!.onRow(j);
            const focusIdx = Math.max(0, Math.min(MILESTONE_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`ms.row.${focusIdx}`, true);
          } else if (inLore) {
            const curScroll = v.lore!.scroll;
            const nextScroll = j < curScroll ? j : j >= curScroll + LORE_LIST_VISIBLE ? j - LORE_LIST_VISIBLE + 1 : curScroll;
            v.lore!.onRow(j);
            const focusIdx = Math.max(0, Math.min(LORE_LIST_VISIBLE - 1, j - nextScroll));
            ui.focusOn(`lr.row.${focusIdx}`, true);
          } else if (sec === 'awakening') {
            v.onAwakeningRow?.(j);
            const focusIdx = awakeningIsScrolled(awkSpread) ? Math.max(0, Math.min(AWAKENING_LIST_VISIBLE - 1, j - awkScroll)) : j;
            ui.focusOn(`awk.row.${focusIdx}`, true);
          } else if (sec === 'asked') {
            selectAskedUnified(j);
          } else {
            v.onChoose(j);
            ui.focusOn(['jr', sec === 'guide' ? 'step' : 'member', j].join('.'), true);
          }
          return true;
        }
      },
      wheel: (ev) => {
        if (inLore && v.lore!.activeCategory !== 'ledger' && v.lore!.entries.length > LORE_LIST_VISIBLE) {
          v.lore!.onScroll(ev.notches > 0 ? 1 : -1);
          return true;
        }
        if (inStudio && v.jukebox!.rows.length > JUKEBOX_LIST_VISIBLE) {
          v.jukebox!.onScroll(ev.notches > 0 ? 1 : -1);
          return true;
        }
        if (inReliquary && v.reliquary!.rows.length > RELIQUARY_LIST_VISIBLE) {
          v.reliquary!.onScroll(ev.notches > 0 ? 1 : -1);
          return true;
        }
        return false;
      },
    },
  };
};
