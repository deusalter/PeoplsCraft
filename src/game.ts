// Game: the client. Owns the view, the input, the HUD and the audio, runs the local player's body, and
// talks to the simulation through its session and nothing else: what it shows of the world, the player
// and the creatures are mirrors that the host's messages fill.
import { tx } from './core/text';
import * as THREE from 'three';
import { GameAudio, type Mood } from './audio/audio';
import { DAY_LENGTH } from './core/constants';
import { clamp, hash01 } from './core/noise';
import { B, BLOCKS, BROKEN_FLAG, T_LAYER, T_LIQUID, T_OPAQUE, T_SOLID, T_SWAY } from './data/blocks';
import { BIOMES } from './data/biomes';
import { DIMS } from './data/dims';
import { type Item, type ItemDef, ITEMS, TIERS, article, item } from './data/items';
import { NPCS, type NpcDef } from './data/npcs';
import { MS_BURN, MS_DOWN, MS_GRIP, MS_LOOSE, MS_PIN, MS_TURNED } from './data/states';
import { BlockClient } from './client/blocks';
import { Combat } from './client/combat';
import { EntityStore } from './client/entities';
import { FxPlay, tintOf } from './client/fxplay';
import { InvClient, moonTint } from './client/invclient';
import { siteSight } from './client/sitetext';
import { type MoveState, type Session, moveFlags } from './client/session';
import { type EventWire, MOVE_EVERY, type S2COf } from './net/protocol';
import { Input } from './player/input';
import { Interact } from './player/interact';
import { Player, STRIDE } from './player/player';
import { GRIP_POINT, buildArm, buildGripArm, buildLeftArm, buildSculptedGauntletGeo, buildSculptedGauntletTrimGeo } from './player/viewmodel';
import { BoxBatch, Particles, makeItemMaterial } from './render/batches';
import { CutsceneDirector } from './render/cutscene';
import { Env, Gfx } from './render/gfx';
import { GrappleView } from './render/grappleView';
import { AfterimageView } from './render/afterimage';
import { BeaconView } from './render/beaconView';
import { HaloView } from './render/haloView';
import { NpcEmoteView } from './render/npcEmotes';
import { DeathFxView } from './render/deathFx';
import { DomainShift, type DomainAudio } from './render/domainShift';
import { MoonswordView } from './render/moonswordView';
import { TempestView } from './render/tempestView';
import { SolarView } from './render/solarView';
import { FrostView } from './render/frostView';
import { VoidView } from './render/voidView';
import { CombatJuice } from './render/combatJuice';
import { CombatVfxPool, type CombatHitStyle } from './render/combatVfx';
import { CastAuraView, type CastAuraElement } from './render/castAuraView';
import { AmbientFxView } from './render/ambientFx';
import { MountView } from './render/mountView';
import { EchoView } from './render/echoView';
import { ZiplineView } from './render/ziplineView';
import { ArtVfxView } from './render/artView';
import { BeamView } from './render/beamView';
import { TrialView } from './render/trialView';
import { EventSkyView } from './render/eventSkyView';
import { PortalView } from './render/portalView';
import { SkyShrineView } from './render/skyShrineView';
import { MonolithView } from './render/monolithView';
import { WeatherView, type WaystoneAnchor } from './render/weatherView';
import { gauntletColorsOf } from './render/armorModels';
import { StarfallView } from './render/starfallView';
import { UltView, type UltKind } from './render/ultView';
import { SlashArcs } from './render/slashArc';
import { PedestalView } from './render/pedestalView';
import { StationView } from './render/stationView';
import { AltarView } from './render/altarView';
import { LootBeamView } from './render/lootBeams';
import { ChestView } from './render/chestView';
import { FloraView } from './render/floraView';
import { LandmarkPropsView } from './render/landmarkPropsView';
import { LiquidVfxView } from './render/liquidVfxView';
import { OreVeinView } from './render/oreVeinView';
import { AmbientWorldView } from './render/ambientWorldView';
import { ArenaPropsView } from './render/arenaPropsView';
import { TownAccentsView } from './render/townAccentsView';
import { DungeonPropsView, isDungeonAnchorBlock, type DungeonPropWorldReader } from './render/dungeonPropsView';
import {
  WayfarerStructuresView,
  type WayfarerStructureEntry,
  type WayfarerStructureKind,
} from './render/wayfarerStructuresView';
import {
  PortalGatewaysView,
  type PortalGatewayEntry,
  type PortalGatewayKind,
} from './render/portalGatewaysView';
import {
  ShrineMonumentsView,
  type ShrineMonumentEntry,
  type ShrineMonumentKind,
} from './render/shrineMonumentsView';
import {
  RitualBannersView,
  type RitualBannerEntry,
  type RitualBannerKind,
} from './render/ritualBannersView';
import {
  GuardianStatuesView,
  type GuardianStatueEntry,
  type GuardianStatueKind,
} from './render/guardianStatuesView';
import {
  AwakeningOrbsView,
  type AwakeningOrbEntry,
  type AwakeningOrbKind,
} from './render/awakeningOrbsView';
import {
  TownMarketView,
  type TownMarketEntry,
  type TownMarketKind,
} from './render/townMarketView';
import {
  BiomeRuinsView,
  type BiomeRuinEntry,
  type BiomeRuinKind,
} from './render/biomeRuinsView';
import {
  DungeonTrapsView,
  type DungeonTrapEntry,
  type DungeonTrapKind,
} from './render/dungeonTrapsView';
import {
  TreasureChestsView,
  type TreasureChestEntry,
  type TreasureChestKind,
} from './render/treasureChestsView';
import {
  CampShrinesView,
  type CampShrineInstance,
  type CampShrineKind,
} from './render/campShrinesView';
import {
  GuildWorkshopsView,
  type GuildWorkshopInstance,
  type GuildWorkshopKind,
} from './render/guildWorkshopsView';
import {
  TrophyMonumentsView,
  type TrophyMonumentInstance,
  type TrophyMonumentKind,
} from './render/trophyMonumentsView';
import {
  WaybeaconsView,
  WAYBEACONS_PROXIMITY_RADIUS,
  type WaybeaconInstance,
  type WaybeaconKind,
} from './render/waybeaconsView';
import {
  SkyDocksView,
  SKY_DOCKS_PROXIMITY_RADIUS,
  type SkyDockKind,
  type SkyDockSlot,
} from './render/skyDocksView';
import {
  CitadelRelicsView,
  type CitadelRelicKind,
  type CitadelRelicSlot,
} from './render/citadelRelicsView';
import {
  SanctuaryBridgesView,
  SANCTUARY_BRIDGE_PROXIMITY_RADIUS,
  type SanctuaryBridgeKind,
  type SanctuaryBridgeSlot,
} from './render/sanctuaryBridgesView';
import {
  AstralObservatoriesView,
  ASTRAL_OBSERVATORY_PROXIMITY_RADIUS,
  type AstralObservatoryKind,
  type AstralObservatorySlot,
} from './render/astralObservatoriesView';
import {
  CitadelGatesView,
  CITADEL_GATE_PROXIMITY_RADIUS,
  type CitadelGateKind,
  type CitadelGateSlot,
} from './render/citadelGatesView';
import {
  SanctuaryFountainsView,
  SANCTUARY_FOUNTAIN_PROXIMITY_RADIUS,
  type SanctuaryFountainKind,
  type SanctuaryFountainSlot,
} from './render/sanctuaryFountainsView';
import {
  ClockTowersView,
  CLOCK_TOWER_PROXIMITY_RADIUS,
  type ClockTowerKind,
  type ClockTowerSlot,
} from './render/clockTowersView';
import {
  WarMonumentsView,
  WAR_MONUMENT_PROXIMITY_RADIUS,
  type WarMonumentKind,
  type WarMonumentSlot,
} from './render/warMonumentsView';
import {
  SanctuaryPavilionsView,
  SANCTUARY_PAVILION_PROXIMITY_RADIUS,
  type SanctuaryPavilionKind,
  type SanctuaryPavilionSlot,
} from './render/sanctuaryPavilionsView';
import { BossTrophyGallery, buildSanctuaryTrophyPlacements, collectOwnedTrophyIds } from './render/trophyView';
import { RELIQUARY_KEYS, ReliquaryGalleryView, type ReliquaryEntry, type ReliquaryKey } from './render/relicPedestalView';
import { TemperAuraView } from './render/temperAura';
import { OffhandView } from './render/offhandView';
import { CelestialView } from './render/celestialView';
import { BossHazardView, type HazardKind } from './render/bossHazardView';
import { BossAscensionVfxView } from './render/bossAscensionVfx';
import { CombatFinisherVfxView, type CombatFinisherKind } from './render/combatFinisherVfx';
import { MobilityVfxView, type MobilityVfxKind } from './render/mobilityVfxView';
import { SpellCircleVfxView, type SpellCircleKind } from './render/spellCircleVfx';
import { StatusAuraVfxView, type StatusAuraEntry, type StatusAuraKind } from './render/statusAuraVfx';
import {
  WeaponInfusionVfxView,
  type WeaponInfusionEntry,
  type WeaponInfusionKind,
} from './render/weaponInfusionVfx';
import {
  EchoResonanceVfxView,
  type EchoResonanceKind,
} from './render/echoResonanceVfx';
import {
  ImpactCraterVfxView,
  type ImpactCraterKind,
} from './render/impactCraterVfx';
import {
  GuardianShieldVfxView,
  type GuardianShieldEntry,
  type GuardianShieldKind,
} from './render/guardianShieldVfx';
import {
  OrbitalBeamVfxView,
  type OrbitalBeamKind,
} from './render/orbitalBeamVfx';
import {
  ArcTetherVfxView,
  type ArcTetherKind,
} from './render/arcTetherVfx';
import {
  SpiritArsenalVfxView,
  type SpiritArsenalKind,
} from './render/spiritArsenalVfx';
import {
  DomainNovaVfxView,
  type DomainNovaKind,
} from './render/domainNovaVfx';
import {
  BladeWaveVfxView,
  type BladeWaveKind,
} from './render/bladeWaveVfx';
import {
  CelestialSummonVfxView,
  type CelestialSummonKind,
} from './render/celestialSummonVfx';
import {
  SigilFieldVfxView,
  type SigilFieldKind,
} from './render/sigilFieldVfx';
import {
  MeteorBarrageVfxView,
  type MeteorBarrageKind,
} from './render/meteorBarrageVfx';
import {
  RiftTearVfxView,
  type RiftTearKind,
} from './render/riftTearVfx';
import {
  ParryBurstVfxView,
  type ParryBurstKind,
} from './render/parryBurstVfx';
import {
  AstralChainVfxView,
  type AstralChainKind,
} from './render/astralChainVfx';
import {
  ExecutionBurstVfxView,
  type ExecutionBurstKind,
} from './render/executionBurstVfx';
import {
  ResonancePulseVfxView,
  type ResonancePulseKind,
} from './render/resonancePulseVfx';
import {
  PhantomSlashVfxView,
  type PhantomSlashKind,
} from './render/phantomSlashVfx';
import { FirstPersonOffhandView, type FirstPersonOffhandState } from './render/firstPersonOffhand';
import { floorNear } from './sim/boss';
import { elementOfSkill, elementOfWeapon } from './data/synergy';
import { bestMountIn } from './data/mounts';
import { bestEchoIn } from './data/echoes';
import { type ZiplinePost, type ZiplineRide, stepZiplineRide, ziplineBroken, ziplinePlaced } from './sim/zipline';
import { UPDRAFT_COLOR } from './data/mobility';
import { HandAnimator } from './render/handAnim';
import { Icons } from './render/icons';
import { ItemModels } from './render/itemModel';
import type { MobView } from './render/mobView';
import { SlashView } from './render/slashView';
import { MOB_LIST } from './data/mobs';
import { resolveBossTrophy } from './data/trophies';
import { TRIAL_GRADE_COLORS, TRIAL_TIERS, type TrialGrade, computeTrialGrade, rollTrialRewards, trialModsFromMask } from './data/trials';
import { knockBody } from './sim/body';
import { STEP, isNight, moonPhase } from './sim/clock';
import { BURST } from './sim/fx';
import type { Inventory } from './sim/inventory';
import { rayHitMobs } from './sim/mobhit';
import { npcOf } from './sim/npcs';
import { SHOT } from './sim/rules';
import type { PlayerStats } from './sim/stats';
import { oldGait, oldPlanted } from './sim/old';
import { RpgMirror } from './client/rpg';
import {
  type DamageChannel,
  pushCombatTelemetry,
  resetCombatTelemetryState,
} from './ui/models/buildPresets';
import {
  type JukeboxTrackId,
  type PhotoModeState,
  type PhotoPresetId,
  getJukeboxState,
  getPhotoModeState,
  getStudioRev,
} from './ui/models/jukeboxPhoto';
import { type MapModel, mapModel } from './ui/models/map';
import { PlayHud } from './ui/play/hud';
import { QuestView } from './ui/questView';
import { makeHost, type PlayHost } from './ui/play/host';
import { installKeys } from './ui/play/keys';
import { type DebugOverlay, type GameMenu, type LoadingView, type Settings, createGameMenu, debugPlate, loadingMenu, noSaveText } from './ui/play/menus';
import { TONE } from './ui/play/tones';
import { iconSource } from './ui/play/icons';
import { installReadout } from './ui/play/readout';
import { PlayWindows } from './ui/play/registry';
import type { Social } from './client/social';
import { Climate } from './world/gen/climate';
import type { WorkerPool } from './world/pool';
import { standsAt } from './world/gen/structures';
import { World } from './world/world';

export interface GameConfig {
  session: Session;
  settings: Settings;
  /** The page's chunk workers. */
  pool: WorkerPool;
  /** One step of a host whose clock this client drives (a simulation in this page): null when it has stepped, else a
   *  promise that settles when it has. Absent when the host keeps its own time. */
  step?: () => Promise<void> | null;
  /** false when the browser blocks IndexedDB */
  canSave?: boolean;
  /** Why not, when it cannot: the code of the StorageError ('version': a newer build wrote the database). */
  noSave?: string;
  /** An automated run: no question before the tab closes. */
  quick?: boolean;
  /** Say `ready` only when the whole view is meshed, so a scripted run starts from the same loaded world every time. */
  det?: boolean;
}
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'];
/** How long after a script's last frame a hidden tab still counts as driven (it then stands still again). */
const DRIVEN_MS = 500;
// Interaction prompts, built once so the per-tick prompt check allocates nothing.
const IS_NPC = (m: MobView): boolean => m.def.ai === 'npc';
/** A fire's window (docs/rpg/DESIGN.md 6.10): the shop with no goods, under the fire's name (names.json `fire_ring`). */
const FIRE_SHOP: NpcDef = { key: 'fire', mob: 'ashen_raider', name: 'Sand-country Fire', need: {}, why: '', lines: [], goods: [] };
const SUMMON_USE: string[] = [], ALTAR_OFFER: string[] = [], ALTAR_NEED: string[] = [], TRADE_PROMPT = new Map<string, string>();
for (const it of ITEMS.values()) if (it.use?.startsWith('summon')) {
  const n = +it.use.slice(6);
  SUMMON_USE[n] = it.use; ALTAR_OFFER[n] = tx('prompt:offer', { item: it.name }); ALTAR_NEED[n] = tx('prompt:needs_bait', { a: article(it.name), item: it.name });
}
const DOMAIN_BOSS_BY_FLAG: Readonly<Record<string, string>> = {
  'domain:moonsword': 'b_eclipse',
  'domain:tempest': 'b_tempest',
  'domain:solar': 'b_ignis',
  'domain:frost': 'b_glacies',
  'domain:void': 'b_void',
};
const DOMAIN_FLAG_BY_BOSS: Readonly<Record<string, string>> = {
  b_eclipse: 'domain:moonsword',
  b_tempest: 'domain:tempest',
  b_ignis: 'domain:solar',
  b_glacies: 'domain:frost',
  b_void: 'domain:void',
};
const OFFHAND_RELIC_RE = /(ember|fire|cinder|solar|grimoire|tome|pyre|frost|ice|cryo|glacier|astrolabe|naga|sita|storm|tempest|lightning|thunder|conduit|vajra|spark|void|reliquary|lantern|kala|ward|obsidian|bastion|hollow|aether|buckler|lumenite|bulwark|aegis|kite|shield)/;
type MutableReliquaryEntry = { key: ReliquaryKey; x: number; y: number; z: number; yaw: number; scale: number };
const RELIQUARY_ARC_RADIUS = 8.5;
const RELIQUARY_DOMAIN_FLAGS: readonly (readonly [string, number])[] = [
  ['domain:moonsword', 0],
  ['domain:tempest', 1],
  ['domain:solar', 2],
  ['domain:frost', 3],
  ['domain:void', 4],
];
const RELIQUARY_TROPHY_BIT: Readonly<Record<string, number>> = {
  trophy_eclipse: 0,
  trophy_tempest: 1,
  trophy_ignis: 2,
  trophy_glacies: 3,
  trophy_void: 4,
};
const RELIQUARY_PARRY_ITEMS = new Set([
  'wardens_aegis', 'house_ward_charm', 'ward_aegis_blade', 'scroll_mirror_aegis', 'scroll_solar_aegis', 'sun_sigil',
]);
const RELIQUARY_SKY_ITEMS = new Set([
  'leaf_glider', 'dune_wings', 'sporeveil_wings', 'stormplume_wings', 'prismglass_wings', 'solar_cairn_wings',
  'harrier_pinion', 'solar_pinion', 'tempest_feather', 'seraph_vane', 'wind_band',
]);
const RELIQUARY_BLOOD_ITEMS = new Set([
  'blood_chalice', 'vampire_fang', 'berserk_heart', 'abyssal_heart', 'ash_pyre_charm',
]);
const RELIQUARY_ASTRAL_ITEMS = new Set([
  'rift_compass', 'star_shard', 'astral_hoverboard', 'prism_core', 'seam_heart',
  'sovereign_light', 'nightlord_signet', 'blink_shard',
]);
type MutableStatusAuraEntry = {
  id: string | number;
  kind: StatusAuraKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  intensity: number;
};
const STATUS_AURA_MAX_ENTRIES = 36;
const STATUS_AURA_RADIUS_SQ = 44 * 44;
const DUNGEON_SURFACE_ANCHORS = new Set<number>([
  B.bone_block, B.mossy_bricks, B.ash_mine, B.ward_turret, B.crystal_cyan, B.crystal_violet,
]);
const DUNGEON_RARE_ANCHORS = new Set<number>([
  B.bone_block, B.ash_mine, B.ward_turret, B.mana_ore, B.lumenite_ore,
  B.crystal_cyan, B.crystal_violet, B.glowshroom,
]);
type MutableWayfarerEntry = {
  id: string;
  kind: WayfarerStructureKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  windStrength: number;
};
const WAYFARER_SYNC_INTERVAL = 0.4;
const WAYFARER_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const WAYFARER_MAX_CANDIDATES = 1024;
const WAYFARER_COMPASS_X = [1, 1, 0, -1, -1, -1, 0, 1] as const;
const WAYFARER_COMPASS_Z = [0, 1, 1, 1, 0, -1, -1, -1] as const;
const WAYFARER_GROUND_SKIP = new Set<number>([
  B.cloud, B.oak_log, B.pine_log, B.pale_log, B.kapok_log, B.rose_log, B.star_log, B.cactus, B.thatch,
]);
const WAYFARER_SLOT_SPECS: readonly (readonly [string, WayfarerStructureKind])[] = [
  ['ow_coastal_lighthouse', 'coastal_lighthouse'],
  ['ow_wayfarer_camp_pavilion', 'wayfarer_camp_pavilion'],
  ['ow_lantern_bridge_arch', 'lantern_bridge_arch'],
  ['ow_sky_mooring_pylon', 'sky_mooring_pylon'],
  ['sky_mooring_pylon_w', 'sky_mooring_pylon'],
  ['sky_mooring_pylon_e', 'sky_mooring_pylon'],
  ['sky_lantern_bridge_arch', 'lantern_bridge_arch'],
];
type MutablePortalGatewayEntry = {
  id: string;
  kind: PortalGatewayKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  activation: number;
};
const PORTAL_GATEWAY_SYNC_INTERVAL = 0.4;
const PORTAL_GATEWAY_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const PORTAL_GATEWAY_MAX_CANDIDATES = 1024;
const PORTAL_GATEWAY_GROUND_SKIP = new Set<number>([
  B.cloud,
  B.oak_log, B.pine_log, B.pale_log, B.kapok_log, B.rose_log, B.star_log,
  B.oak_leaves, B.pine_leaves, B.pale_leaves, B.kapok_leaves, B.rose_leaves, B.star_leaves,
  B.gloom_stem, B.gloomcap_teal, B.gloomcap_violet,
  B.cactus, B.thatch, B.crystal_cyan, B.crystal_violet, B.crystal_amber, B.prism_crystal,
]);
const PORTAL_GATEWAY_SLOT_SPECS: readonly (readonly [string, PortalGatewayKind])[] = [
  ['ow_hollow_caldera_gate', 'hollow_caldera_gate'],
  ['ow_skyrift_citadel_gate', 'skyrift_citadel_gate'],
  ['ow_crucible_trial_gate', 'crucible_trial_gate'],
  ['ow_nightlord_void_rift', 'nightlord_void_rift'],
  ['hollow_caldera_arrival_gate', 'hollow_caldera_gate'],
  ['sky_skyrift_citadel_gate', 'skyrift_citadel_gate'],
  ['sky_nightlord_void_rift', 'nightlord_void_rift'],
];
type MutableShrineMonumentEntry = {
  id: string;
  kind: ShrineMonumentKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  blessed: number;
};
const SHRINE_MONUMENT_SYNC_INTERVAL = 0.4;
const SHRINE_MONUMENT_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const SHRINE_MONUMENT_MAX_CANDIDATES = 1024;
const SHRINE_MONUMENT_SLOT_SPECS: readonly (readonly [string, ShrineMonumentKind])[] = [
  ['ow_shrine_sunfire', 'shrine_sunfire'],
  ['ow_shrine_tideglass', 'shrine_tideglass'],
  ['ow_shrine_gale', 'shrine_gale'],
  ['ow_shrine_starfall', 'shrine_starfall'],
  ['sky_shrine_gale', 'shrine_gale'],
  ['sky_shrine_starfall', 'shrine_starfall'],
];
type MutableRitualBannerEntry = {
  id: string;
  kind: RitualBannerKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  windStrength: number;
  windYaw: number;
};
const RITUAL_BANNER_SYNC_INTERVAL = 0.4;
const RITUAL_BANNER_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const RITUAL_BANNER_SLOT_SPECS: readonly (readonly [string, RitualBannerKind])[] = [
  ['ow_sovereign_banner_l', 'sovereign_war_standard'],
  ['ow_sovereign_banner_r', 'sovereign_war_standard'],
  ['ow_tempest_banner_l', 'tempest_gale_pennant'],
  ['ow_tempest_banner_r', 'tempest_gale_pennant'],
  ['ow_glacies_banner_l', 'glacies_frost_banner'],
  ['ow_glacies_banner_r', 'glacies_frost_banner'],
  ['ow_nightlord_banner_l', 'nightlord_eclipse_banner'],
  ['ow_nightlord_banner_r', 'nightlord_eclipse_banner'],
  ['hollow_nightlord_banner_l', 'nightlord_eclipse_banner'],
  ['hollow_nightlord_banner_r', 'nightlord_eclipse_banner'],
  ['sky_tempest_banner_l', 'tempest_gale_pennant'],
  ['sky_tempest_banner_r', 'tempest_gale_pennant'],
  ['sky_nightlord_banner_l', 'nightlord_eclipse_banner'],
  ['sky_nightlord_banner_r', 'nightlord_eclipse_banner'],
];
const RITUAL_BANNER_SPIRAL_X = new Int8Array([
  0, 1, -1, 0, 0, 1, -1, 1, -1, 2, -2, 0, 0, 2, -2, 2, -2, 1, -1, 1, -1, 2, -2, 2, -2,
  3, -3, 0, 0, 3, -3, 3, -3, 1, -1, 1, -1,
]);
const RITUAL_BANNER_SPIRAL_Z = new Int8Array([
  0, 0, 0, 1, -1, 1, 1, -1, -1, 0, 0, 2, -2, 1, 1, -1, -1, 2, 2, -2, -2, 2, 2, -2, -2,
  0, 0, 3, -3, 1, 1, -1, -1, 3, 3, -3, -3,
]);
const RITUAL_BANNER_APPROACH_RADII = new Int8Array([18, 17, 19, 16, 20]);
const RITUAL_BANNER_DOOR_IDS = new Set<number>([
  B.door_x, B.door_z, B.door_x_open, B.door_z_open,
]);
type MutableGuardianStatueEntry = {
  id: string;
  kind: GuardianStatueKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  resonance: number;
};
const GUARDIAN_STATUE_SYNC_INTERVAL = 0.4;
const GUARDIAN_STATUE_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const GUARDIAN_STATUE_SLOT_SPECS: readonly (readonly [string, GuardianStatueKind])[] = [
  ['ow_sentinel_gate_l', 'sentinel_knight'],
  ['ow_sentinel_gate_r', 'sentinel_knight'],
  ['ow_seraph_terrace_l', 'seraph_watcher'],
  ['ow_seraph_terrace_r', 'seraph_watcher'],
  ['ow_colossus_caldera_l', 'basalt_colossus_idol'],
  ['ow_colossus_caldera_r', 'basalt_colossus_idol'],
  ['ow_eclipse_void_l', 'eclipse_owl_totem'],
  ['ow_eclipse_void_r', 'eclipse_owl_totem'],
  ['hollow_colossus_l', 'basalt_colossus_idol'],
  ['hollow_colossus_r', 'basalt_colossus_idol'],
  ['sky_seraph_terrace_l', 'seraph_watcher'],
  ['sky_seraph_terrace_r', 'seraph_watcher'],
  ['sky_eclipse_rift_l', 'eclipse_owl_totem'],
  ['sky_eclipse_rift_r', 'eclipse_owl_totem'],
];
type MutableAwakeningOrbEntry = {
  id: string;
  kind: AwakeningOrbKind;
  x: number;
  y: number;
  z: number;
  scale: number;
};
type BonusAwakeningOrbSlot = {
  id: string;
  kind: AwakeningOrbKind;
  active: boolean;
  dim: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  age: number;
  ttl: number;
  entry: MutableAwakeningOrbEntry;
};
const AWAKENING_ORB_SYNC_INTERVAL = 0.4;
const AWAKENING_ORB_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const AWAKENING_ORB_BONUS_TTL = 28.0;
const AWAKENING_ORB_PICKUP_RANGE = 4.2;
const AWAKENING_ORB_WORLD_SLOT_SPECS: readonly (readonly [string, AwakeningOrbKind])[] = [
  ['ow_orb_sanctuary_vit', 'vitality_ember_orb'],
  ['ow_orb_sanctuary_sta', 'stamina_gale_orb'],
  ['ow_orb_sanctuary_pos', 'posture_gold_orb'],
  ['ow_orb_sanctuary_soul', 'nightlord_soul_shard'],
  ['ow_orb_shrine_vit', 'vitality_ember_orb'],
  ['ow_orb_shrine_sta', 'stamina_gale_orb'],
  ['ow_orb_shrine_pos', 'posture_gold_orb'],
  ['ow_orb_shrine_soul', 'nightlord_soul_shard'],
  ['ow_orb_arena_vit', 'vitality_ember_orb'],
  ['ow_orb_arena_sta', 'stamina_gale_orb'],
  ['ow_orb_arena_pos', 'posture_gold_orb'],
  ['ow_orb_arena_soul', 'nightlord_soul_shard'],
  ['hollow_orb_vit', 'vitality_ember_orb'],
  ['hollow_orb_sta', 'stamina_gale_orb'],
  ['hollow_orb_pos', 'posture_gold_orb'],
  ['hollow_orb_soul', 'nightlord_soul_shard'],
  ['sky_orb_terrace_vit', 'vitality_ember_orb'],
  ['sky_orb_terrace_sta', 'stamina_gale_orb'],
  ['sky_orb_shrine_pos', 'posture_gold_orb'],
  ['sky_orb_rift_soul', 'nightlord_soul_shard'],
  ['sky_orb_shrine_sta', 'stamina_gale_orb'],
  ['sky_orb_terrace_pos', 'posture_gold_orb'],
];
const AWAKENING_ORB_BONUS_SLOT_SPECS: readonly (readonly [string, AwakeningOrbKind])[] = [
  ['bonus_orb_vit_0', 'vitality_ember_orb'],
  ['bonus_orb_vit_1', 'vitality_ember_orb'],
  ['bonus_orb_sta_0', 'stamina_gale_orb'],
  ['bonus_orb_sta_1', 'stamina_gale_orb'],
  ['bonus_orb_pos_0', 'posture_gold_orb'],
  ['bonus_orb_pos_1', 'posture_gold_orb'],
  ['bonus_orb_soul_0', 'nightlord_soul_shard'],
  ['bonus_orb_soul_1', 'nightlord_soul_shard'],
];
const AWAKENING_ORB_PARTICLE_COLOR: Readonly<Record<AwakeningOrbKind, number>> = {
  vitality_ember_orb: 0xff5a6e,
  stamina_gale_orb: 0x6efce0,
  posture_gold_orb: 0xffe08a,
  nightlord_soul_shard: 0xb788ff,
};
type MutableTownMarketEntry = {
  id: string;
  kind: TownMarketKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  activity: number;
};
const TOWN_MARKET_SYNC_INTERVAL = 0.4;
const TOWN_MARKET_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const TOWN_MARKET_SLOT_SPECS: readonly (readonly [string, TownMarketKind, number, number])[] = [
  ['ow_market_blacksmith', 'blacksmith_stall', 1, -1],
  ['ow_market_apothecary', 'apothecary_cart', 1, 1],
  ['ow_market_cartographer', 'cartographer_kiosk', -1, 1],
  ['ow_market_relic_curio', 'relic_curio_stand', -1, -1],
];
type MutableBiomeRuinEntry = {
  id: string;
  kind: BiomeRuinKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  resonance: number;
};
const BIOME_RUIN_SYNC_INTERVAL = 0.4;
const BIOME_RUIN_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const BIOME_RUIN_MAX_CANDIDATES = 1024;
const BIOME_RUIN_SLOT_SPECS: readonly (readonly [string, BiomeRuinKind])[] = [
  ['ow_ruin_sunstone', 'sunstone_aqueduct_arch'],
  ['ow_ruin_glacial', 'glacial_observatory_dome'],
  ['ow_ruin_basalt', 'basalt_forge_monolith'],
  ['ow_ruin_void', 'void_spire_obelisk'],
  ['hollow_ruin_basalt', 'basalt_forge_monolith'],
  ['hollow_ruin_void', 'void_spire_obelisk'],
  ['sky_ruin_glacial', 'glacial_observatory_dome'],
  ['sky_ruin_sunstone', 'sunstone_aqueduct_arch'],
];
type MutableDungeonTrapEntry = {
  id: string;
  kind: DungeonTrapKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  armed: number;
};
const DUNGEON_TRAP_SYNC_INTERVAL = 0.4;
const DUNGEON_TRAP_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const DUNGEON_TRAP_MAX_CANDIDATES = 1024;
const DUNGEON_TRAP_SLOT_SPECS: readonly (readonly [string, DungeonTrapKind])[] = [
  ['ow_trap_pendulum', 'swinging_pendulum_arch'],
  ['ow_trap_ember', 'ember_brazier_jet'],
  ['ow_trap_frost', 'frost_spike_portcullis'],
  ['ow_trap_eclipse', 'eclipse_prism_turret'],
  ['hollow_trap_ember', 'ember_brazier_jet'],
  ['hollow_trap_pendulum', 'swinging_pendulum_arch'],
  ['sky_trap_frost', 'frost_spike_portcullis'],
  ['sky_trap_eclipse', 'eclipse_prism_turret'],
];
type MutableTreasureChestEntry = {
  id: string;
  kind: TreasureChestKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  openT: number;
  snapOpen: boolean;
};
const TREASURE_CHEST_SYNC_INTERVAL = 0.4;
const TREASURE_CHEST_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const TREASURE_CHEST_MAX_CANDIDATES = 1024;
const TREASURE_CHEST_OPEN_RANGE_SQ = 4.5 * 4.5; // smoothly open lid when player approaches within 4.5m
const TREASURE_CHEST_SLOT_SPECS: readonly (readonly [string, TreasureChestKind])[] = [
  // Overworld (`dim === 0`): Sanctuary display coffer (open) + village/crucible/frostpeak/void hoards
  ['ow_chest_sanctuary_display', 'gilt_crucible_coffer'],
  ['ow_chest_wayfarer_village', 'oak_wayfarer_chest'],
  ['ow_chest_crucible_ruin', 'gilt_crucible_coffer'],
  ['ow_chest_frostpeak_vault', 'frost_vault_strongbox'],
  ['ow_chest_void_sanctum', 'nightlord_eclipse_casket'],
  // The Hollow (`dim === 1`): Crucible & Hollow Sanctum vaults
  ['hollow_chest_crucible', 'gilt_crucible_coffer'],
  ['hollow_chest_eclipse_a', 'nightlord_eclipse_casket'],
  ['hollow_chest_eclipse_b', 'nightlord_eclipse_casket'],
  // Sky Islands (`dim === 2`): Sky-Island Citadels & wayfarer outpost
  ['sky_chest_citadel_gilt', 'gilt_crucible_coffer'],
  ['sky_chest_citadel_frost', 'frost_vault_strongbox'],
  ['sky_chest_wayfarer_outpost', 'oak_wayfarer_chest'],
];
type MutableCampShrineEntry = {
  id: string;
  kind: CampShrineKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  kindled: boolean;
  snapKindle: boolean;
};
const CAMP_SHRINE_SYNC_INTERVAL = 0.4;
const CAMP_SHRINE_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const CAMP_SHRINE_MAX_CANDIDATES = 1024;
const CAMP_SHRINE_KINDLE_RANGE_SQ = 5.5 * 5.5; // smoothly kindle camp shrine when player approaches within ~5.5m
const CAMP_SHRINE_SLOT_SPECS: readonly (readonly [string, CampShrineKind])[] = [
  // Overworld (`dim === 0`): Sanctuary pre-kindled hearth + trailhead hearth, Frostpeak lantern camp & Void altar
  ['ow_camp_sanctuary_hearth', 'hearth_bonfire_shrine'],
  ['ow_camp_wayfarer_trail', 'hearth_bonfire_shrine'],
  ['ow_camp_frostpeak_lantern', 'frost_lantern_camp'],
  ['ow_camp_void_remembrance', 'eclipse_remembrance_altar'],
  // The Hollow (`dim === 1`): Eclipse remembrance altar + hearth bonfire on safe solid floor (sy >= 31)
  ['hollow_camp_remembrance', 'eclipse_remembrance_altar'],
  ['hollow_camp_hearth', 'hearth_bonfire_shrine'],
  // Sky Islands (`dim === 2`): Sky-Island Citadel windchime perch + frost lantern sky outpost (sy >= 24)
  ['sky_camp_windchime_perch', 'sky_windchime_perch'],
  ['sky_camp_frost_outpost', 'frost_lantern_camp'],
];
type MutableGuildWorkshopEntry = {
  id: string;
  kind: GuildWorkshopKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  active: boolean;
  snapIntensity: boolean;
};
const GUILD_WORKSHOP_SYNC_INTERVAL = 0.4;
const GUILD_WORKSHOP_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const GUILD_WORKSHOP_MAX_CANDIDATES = 1024;
const GUILD_WORKSHOP_ACTIVE_RANGE_SQ = 6.5 * 6.5; // smoothly activate when player is within ~6.5m
const GUILD_WORKSHOP_SLOT_SPECS: readonly (readonly [string, GuildWorkshopKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Smithy plaza (showcase active), Apothecary Quarter, Artisan terrace
  ['ow_workshop_runesmith_forge', 'runesmith_hearth_forge'],
  ['ow_workshop_alchemist_bench', 'alchemist_distillery_bench'],
  ['ow_workshop_starweaver_loom', 'starweaver_loom_frame'],
  // The Hollow (`dim === 1`, 1 slot): Crucible annex floor (`sy >= 31`)
  ['hollow_workshop_void_caldera', 'void_transmuter_caldera'],
  // Sky Islands (`dim === 2`, 2 slots): Sky-Island Citadel gallery + upper sky sanctuary (`sy >= 24`)
  ['sky_workshop_starweaver_loom', 'starweaver_loom_frame'],
  ['sky_workshop_void_caldera', 'void_transmuter_caldera'],
];
type MutableTrophyMonumentEntry = {
  id: string;
  kind: TrophyMonumentKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  claimed: boolean;
  snapClaim: boolean | undefined;
};
const TROPHY_MONUMENT_SYNC_INTERVAL = 0.4;
const TROPHY_MONUMENT_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const TROPHY_MONUMENT_MAX_CANDIDATES = 1024;
const TROPHY_MONUMENT_SLOT_SPECS: readonly (readonly [string, TrophyMonumentKind])[] = [
  // Overworld (`dim === 0`, 4 slots): Sanctuary Hall of Triumph semicircle of all 4 Domain Boss monuments
  ['ow_trophy_solar_seraph', 'solar_seraph_plinth'],
  ['ow_trophy_glacial_sovereign', 'glacial_sovereign_plinth'],
  ['ow_trophy_tempest_dragon', 'tempest_dragon_plinth'],
  ['ow_trophy_nightlord_eclipse', 'nightlord_eclipse_plinth'],
  // The Hollow (`dim === 1`, 1 slot): Grand Nightlord Eclipse mirror plinth on safe floor (`sy >= 31`)
  ['hollow_trophy_nightlord_eclipse', 'nightlord_eclipse_plinth'],
  // Sky Islands (`dim === 2`, 1 slot): Grand Solar Seraph mirror plinth on Citadel terrace (`sy >= 24`)
  ['sky_trophy_solar_seraph', 'solar_seraph_plinth'],
];
const TROPHY_MONUMENT_HALL_ANGLES: readonly number[] = [
  -0.36 * Math.PI,
  -0.12 * Math.PI,
  0.12 * Math.PI,
  0.36 * Math.PI,
];
const TROPHY_MONUMENT_SPARKLE_COLOR: Readonly<Record<TrophyMonumentKind, number>> = {
  solar_seraph_plinth: 0xffd25a,
  glacial_sovereign_plinth: 0x74e8ff,
  tempest_dragon_plinth: 0x5ee0ff,
  nightlord_eclipse_plinth: 0xc878ff,
};
type MutableWaybeaconEntry = {
  id: string;
  kind: WaybeaconKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  lit: boolean;
  snapBeacon: boolean | undefined;
};
const WAYBEACON_SYNC_INTERVAL = 0.4;
const WAYBEACON_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const WAYBEACON_MAX_CANDIDATES = 1024;
const WAYBEACON_VISIBILITY_RADIUS = 120; // generous horizon visibility radius for towering beacons
const WAYBEACON_IGNITE_RANGE_SQ = WAYBEACONS_PROXIMITY_RADIUS * WAYBEACONS_PROXIMITY_RADIUS;
const WAYBEACON_SLOT_SPECS: readonly (readonly [string, WaybeaconKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary coastal/ridge overlook (starts lit), Northern Frostpeak ridge, Southern/Western abyssal scar
  ['ow_waybeacon_dawn_lighthouse', 'dawn_lighthouse_beacon'],
  ['ow_waybeacon_frost_aurora', 'frost_aurora_spire'],
  ['ow_waybeacon_eclipse_omen', 'eclipse_omen_monolith'],
  // The Hollow (`dim === 1`, 1 slot): Hollow sanctum entrance overlook (`sy >= 31`)
  ['hollow_waybeacon_eclipse_omen', 'eclipse_omen_monolith'],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel crown plaza + outer skyward watch-promontory (`sy >= 24`)
  ['sky_waybeacon_citadel_orrery', 'sky_citadel_orrery'],
  ['sky_waybeacon_dawn_watch', 'dawn_lighthouse_beacon'],
];
const WAYBEACON_SPARK_COLOR: Readonly<Record<WaybeaconKind, number>> = {
  dawn_lighthouse_beacon: 0xffc857,
  frost_aurora_spire: 0x72f0ff,
  sky_citadel_orrery: 0xffe382,
  eclipse_omen_monolith: 0xd27cff,
};
type MutableSkyDockEntry = {
  id: string;
  kind: SkyDockKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  active: boolean;
  snapActive: boolean | undefined;
};
const SKY_DOCK_SYNC_INTERVAL = 0.4;
const SKY_DOCK_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const SKY_DOCK_MAX_CANDIDATES = 1024;
const SKY_DOCK_VISIBILITY_RADIUS = 110;
const SKY_DOCK_PROXIMITY_RANGE_SQ = SKY_DOCKS_PROXIMITY_RADIUS * SKY_DOCKS_PROXIMITY_RADIUS;
const SKY_DOCK_SLOT_SPECS: readonly (readonly [string, SkyDockKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary harbor/waterfront overlook, elevated Sanctuary bastion ridge, southern/western abyssal scar
  ['ow_skydock_harbor_crane', 'harbor_gondola_crane'],
  ['ow_skydock_bastion_ballista', 'siege_sun_ballista'],
  ['ow_skydock_abyssal_winch', 'rift_anchor_winch'],
  // The Hollow (`dim === 1`, 1 slot): Hollow sanctum chasm overlook (`sy >= 31`)
  ['hollow_skydock_sanctum_winch', 'rift_anchor_winch'],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel landing quay + opposite Sky Bastion parapet (`sy >= 24`)
  ['sky_skydock_citadel_skiff', 'sky_skiff_mooring'],
  ['sky_skydock_bastion_ballista', 'siege_sun_ballista'],
];
type MutableCitadelRelicEntry = {
  id: string;
  kind: CitadelRelicKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  active: boolean;
  snapActive: boolean | undefined;
};
const CITADEL_RELIC_SYNC_INTERVAL = 0.4;
const CITADEL_RELIC_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const CITADEL_RELIC_MAX_CANDIDATES = 1024;
const CITADEL_RELIC_VISIBILITY_RADIUS = 110;
const CITADEL_RELIC_SLOT_SPECS: readonly (readonly [string, CitadelRelicKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Citadel plaza, northern Frostpeak overlook, southern/western Abyssal Threshold
  ['ow_citadel_relic_throne', 'sunforged_sovereign_throne'],
  ['ow_citadel_relic_astrolabe', 'glacial_astrolabe_lectern'],
  ['ow_citadel_relic_cenotaph', 'nightlord_eclipse_cenotaph'],
  // The Hollow (`dim === 1`, 1 slot): Hollow inner sanctum (`sy >= 31`)
  ['hollow_citadel_relic_cenotaph', 'nightlord_eclipse_cenotaph'],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel crown spire + opposite elevated Sky Citadel sanctum terrace (`sy >= 24`)
  ['sky_citadel_relic_belltower', 'tempest_spire_belltower'],
  ['sky_citadel_relic_throne', 'sunforged_sovereign_throne'],
];
type MutableSanctuaryBridgeEntry = {
  id: string;
  kind: SanctuaryBridgeKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  active: boolean;
  snapActive: boolean | undefined;
};
const SANCTUARY_BRIDGE_SYNC_INTERVAL = 0.4;
const SANCTUARY_BRIDGE_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const SANCTUARY_BRIDGE_MAX_CANDIDATES = 1024;
const SANCTUARY_BRIDGE_VISIBILITY_RADIUS = 120;
const SANCTUARY_BRIDGE_PROXIMITY_RANGE_SQ =
  SANCTUARY_BRIDGE_PROXIMITY_RADIUS * SANCTUARY_BRIDGE_PROXIMITY_RADIUS;
const SANCTUARY_BRIDGE_SLOT_SPECS: readonly (readonly [string, SanctuaryBridgeKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary waterfront/river crossing, northern Frostpeak gorge/ridge, southern/western Abyssal Threshold
  ['ow_sanctuary_bridge_dawn_viaduct', 'dawn_arch_viaduct'],
  ['ow_sanctuary_bridge_frost_suspension', 'frost_suspension_span'],
  ['ow_sanctuary_bridge_abyssal_drawbridge', 'abyssal_chain_drawbridge'],
  // The Hollow (`dim === 1`, 1 slot): Hollow inner chasm approach (`sy >= 31`, 6-block ceiling clearance)
  ['hollow_sanctuary_bridge_abyssal_drawbridge', 'abyssal_chain_drawbridge'],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel approach + outer Sky span (`sy >= 24`, >= 20m separation)
  ['sky_sanctuary_bridge_aether_causeway', 'sky_aether_causeway'],
  ['sky_sanctuary_bridge_dawn_viaduct', 'dawn_arch_viaduct'],
];
type MutableAstralObservatoryEntry = {
  id: string;
  kind: AstralObservatoryKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  aligned: boolean;
  snapActive: boolean | undefined;
};
const ASTRAL_OBSERVATORY_SYNC_INTERVAL = 0.4;
const ASTRAL_OBSERVATORY_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const ASTRAL_OBSERVATORY_MAX_CANDIDATES = 1024;
const ASTRAL_OBSERVATORY_VISIBILITY_RADIUS = 120;
const ASTRAL_OBSERVATORY_PROXIMITY_RANGE_SQ =
  ASTRAL_OBSERVATORY_PROXIMITY_RADIUS * ASTRAL_OBSERVATORY_PROXIMITY_RADIUS;
const ASTRAL_OBSERVATORY_SLOT_SPECS: readonly (readonly [string, AstralObservatoryKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Crown Peak overlook, northern Frostpeak Summit ridge, southern/western Abyssal Threshold overlook
  ['ow_astral_obs_solar_dome', 'solar_heliostat_dome'],
  ['ow_astral_obs_glacial_sextant', 'glacial_star_sextant'],
  ['ow_astral_obs_nightlord_orrery', 'nightlord_eclipse_orrery'],
  // The Hollow (`dim === 1`, 1 slot): Hollow Threshold vault (`sy >= 31`, 6-block ceiling clearance)
  ['hollow_astral_obs_nightlord_orrery', 'nightlord_eclipse_orrery'],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel outer spire + opposite elevated Sky Observatory peak (`sy >= 24`, >= 20m separation)
  ['sky_astral_obs_tempest_spire', 'tempest_barometer_spire'],
  ['sky_astral_obs_solar_dome', 'solar_heliostat_dome'],
];
type MutableCitadelGateEntry = {
  id: string;
  kind: CitadelGateKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  open: boolean;
  snapActive: boolean | undefined;
};
const CITADEL_GATE_SYNC_INTERVAL = 0.4;
const CITADEL_GATE_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const CITADEL_GATE_MAX_CANDIDATES = 1024;
const CITADEL_GATE_VISIBILITY_RADIUS = 120;
const CITADEL_GATE_PROXIMITY_RANGE_SQ =
  CITADEL_GATE_PROXIMITY_RADIUS * CITADEL_GATE_PROXIMITY_RADIUS;
const CITADEL_GATE_SLOT_SPECS: readonly (readonly [string, CitadelGateKind])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Royal Road approach, northern Frostpeak Keep approach, southern/western Abyssal Threshold
  ['ow_citadel_gate_dawn_arch', 'dawn_triumphal_arch'],
  ['ow_citadel_gate_frost_portcullis', 'frost_iron_portcullis'],
  ['ow_citadel_gate_nightlord_obsidian', 'nightlord_obsidian_gate'],
  // The Hollow (`dim === 1`, 1 slot): Hollow Threshold Vault (`sy >= 31`, 6-block ceiling clearance)
  ['hollow_citadel_gate_nightlord_obsidian', 'nightlord_obsidian_gate'],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel Entry + opposite elevated Sky Citadel approach (`sy >= 24`, >= 20m separation)
  ['sky_citadel_gate_tempest_pylon', 'tempest_aether_pylon_gate'],
  ['sky_citadel_gate_dawn_arch', 'dawn_triumphal_arch'],
];
type MutableSanctuaryFountainEntry = {
  id: string;
  kind: SanctuaryFountainKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  flowing: boolean;
  snapActive: boolean | undefined;
  readonly baseFlowing: boolean;
  readonly slotIdx: number;
};
const SANCTUARY_FOUNTAIN_SYNC_INTERVAL = 0.4;
const SANCTUARY_FOUNTAIN_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const SANCTUARY_FOUNTAIN_MAX_CANDIDATES = 1024;
const SANCTUARY_FOUNTAIN_VISIBILITY_RADIUS = 110;
const SANCTUARY_FOUNTAIN_PROXIMITY_RANGE_SQ =
  SANCTUARY_FOUNTAIN_PROXIMITY_RADIUS * SANCTUARY_FOUNTAIN_PROXIMITY_RADIUS;
const SANCTUARY_FOUNTAIN_SLOT_SPECS: readonly (readonly [string, SanctuaryFountainKind, boolean])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Town Square (starts flowing!), northern Frostpeak Terrace, southern/western Abyssal Courtyard
  ['ow_sanctuary_fountain_dawn_sunbasin', 'dawn_sunbasin_fountain', true],
  ['ow_sanctuary_fountain_glacial_spring', 'glacial_spring_basin', false],
  ['ow_sanctuary_fountain_nightlord_ichor', 'nightlord_ichor_font', false],
  // The Hollow (`dim === 1`, 1 slot): Hollow Sanctum Courtyard (`sy >= 31`, 5-block ceiling clearance)
  ['hollow_sanctuary_fountain_nightlord_ichor', 'nightlord_ichor_font', false],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel Garden (starts flowing!) + opposite Sky Terrace (`sy >= 24`, >= 20m separation)
  ['sky_sanctuary_fountain_tempest_geyser', 'tempest_aether_geyser', true],
  ['sky_sanctuary_fountain_dawn_sunbasin', 'dawn_sunbasin_fountain', false],
];
type MutableClockTowerEntry = {
  id: string;
  kind: ClockTowerKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  chiming: boolean;
  snapActive: boolean | undefined;
  readonly baseChiming: boolean;
  readonly slotIdx: number;
};
const CLOCK_TOWER_SYNC_INTERVAL = 0.4;
const CLOCK_TOWER_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const CLOCK_TOWER_MAX_CANDIDATES = 1024;
const CLOCK_TOWER_VISIBILITY_RADIUS = 120;
const CLOCK_TOWER_PROXIMITY_RANGE_SQ =
  CLOCK_TOWER_PROXIMITY_RADIUS * CLOCK_TOWER_PROXIMITY_RADIUS;
const CLOCK_TOWER_SLOT_SPECS: readonly (readonly [string, ClockTowerKind, boolean])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Plaza Horologium (starts chiming!), northern Frostpeak Pendulum Spire, southern/western Abyssal Hourglass Monolith
  ['ow_clock_tower_dawn_horologium', 'dawn_horologium_tower', true],
  ['ow_clock_tower_glacial_pendulum', 'glacial_pendulum_spire', false],
  ['ow_clock_tower_nightlord_hourglass', 'nightlord_hourglass_monolith', false],
  // The Hollow (`dim === 1`, 1 slot): Hollow Sanctum Hourglass Monolith (`sy >= 31`, 6-block ceiling clearance)
  ['hollow_clock_tower_nightlord_hourglass', 'nightlord_hourglass_monolith', false],
  // Sky Islands (`dim === 2`, 2 slots): Sky Citadel Gearwork Belfry (starts chiming!) + opposite Sky Sun-Chime Horologium (`sy >= 24`, >= 20m separation)
  ['sky_clock_tower_tempest_gearwork', 'tempest_gearwork_belfry', true],
  ['sky_clock_tower_dawn_horologium', 'dawn_horologium_tower', false],
];
type MutableWarMonumentEntry = {
  id: string;
  kind: WarMonumentKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  honored: boolean;
  snapActive: boolean | undefined;
  readonly baseHonored: boolean;
  readonly slotIdx: number;
};
const WAR_MONUMENT_SYNC_INTERVAL = 0.4;
const WAR_MONUMENT_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const WAR_MONUMENT_MAX_CANDIDATES = 1024;
const WAR_MONUMENT_VISIBILITY_RADIUS = 120;
const WAR_MONUMENT_PROXIMITY_RANGE_SQ =
  WAR_MONUMENT_PROXIMITY_RADIUS * WAR_MONUMENT_PROXIMITY_RADIUS;
const WAR_MONUMENT_SLOT_SPECS: readonly (readonly [string, WarMonumentKind, boolean])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Royal Court Cenotaph (starts honored!), northern Frost Bastion Stele, southern/western Abyssal Vault Approach Spire
  ['ow_war_monument_dawn_paladin', 'dawn_paladin_cenotaph', true],
  ['ow_war_monument_glacial_vanguard', 'glacial_vanguard_stele', false],
  ['ow_war_monument_nightlord_requiem', 'nightlord_requiem_spire', false],
  // The Hollow (`dim === 1`, 1 slot): Hollow Vault Requiem Spire (`sy >= 31`, 6-block ceiling clearance)
  ['hollow_war_monument_nightlord_requiem', 'nightlord_requiem_spire', false],
  // Sky Islands (`dim === 2`, 2 slots): Sky Plaza Tempest Valkyrie Obelisk (starts honored!) + opposite elevated Sky Bastion Dawn Cenotaph (`sy >= 24`, >= 20m separation)
  ['sky_war_monument_tempest_valkyrie', 'tempest_valkyrie_obelisk', true],
  ['sky_war_monument_dawn_paladin', 'dawn_paladin_cenotaph', false],
];
type MutableSanctuaryPavilionEntry = {
  id: string;
  kind: SanctuaryPavilionKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  warmed: boolean;
  snapActive: boolean | undefined;
  readonly baseWarmed: boolean;
  readonly slotIdx: number;
};
const SANCTUARY_PAVILION_SYNC_INTERVAL = 0.4;
const SANCTUARY_PAVILION_MOVE_SQ = 16; // resync immediately on >= 4-block movement
const SANCTUARY_PAVILION_MAX_CANDIDATES = 1024;
const SANCTUARY_PAVILION_VISIBILITY_RADIUS = 120;
const SANCTUARY_PAVILION_PROXIMITY_RANGE_SQ =
  SANCTUARY_PAVILION_PROXIMITY_RADIUS * SANCTUARY_PAVILION_PROXIMITY_RADIUS;
const SANCTUARY_PAVILION_SLOT_SPECS: readonly (readonly [string, SanctuaryPavilionKind, boolean])[] = [
  // Overworld (`dim === 0`, 3 slots): Sanctuary Garden Court Gazebo (starts warmed!), northern Frost Ledge Crystal Arbor, southern/western Hollow Court Veil Rotunda
  ['ow_sanctuary_pavilion_dawn_colonnade', 'dawn_colonnade_gazebo', true],
  ['ow_sanctuary_pavilion_glacial_arbor', 'glacial_crystal_arbor', false],
  ['ow_sanctuary_pavilion_nightlord_veil', 'nightlord_veil_rotunda', false],
  // The Hollow (`dim === 1`, 1 slot): Hollow Court Obsidian Veil Rotunda (`sy >= 31`, 6-block ceiling clearance)
  ['hollow_sanctuary_pavilion_nightlord_veil', 'nightlord_veil_rotunda', false],
  // Sky Islands (`dim === 2`, 2 slots): Sky Terrace Tempest Wind Pavilion (starts warmed!) + opposite Sky Garden Dawn Colonnade Gazebo (`sy >= 24`, >= 20m separation)
  ['sky_sanctuary_pavilion_tempest_wind', 'tempest_wind_pavilion', true],
  ['sky_sanctuary_pavilion_dawn_colonnade', 'dawn_colonnade_gazebo', false],
];
type ArcTetherEndpointMode = 'fixed' | 'player' | 'mob';
type TrackedArcTether = {
  readonly id: string;
  active: boolean;
  isBossTether: boolean;
  kind: ArcTetherKind;
  age: number;
  duration: number;
  thickness: number;
  intensity: number;
  colorHex: number | undefined;
  startMode: ArcTetherEndpointMode;
  startMobId: number;
  startPos: THREE.Vector3;
  endMode: ArcTetherEndpointMode;
  endMobId: number;
  endPos: THREE.Vector3;
};
const ARC_TETHER_TRACK_SLOTS = 12;
const ARC_TETHER_BREAK_DIST_SQ = 26 * 26;
const SPIRIT_ARSENAL_BOSS_TRACK_SLOTS = 8;
const SPIRIT_ARSENAL_BOSS_RADIUS_SQ = 72 * 72;
type MutableGuardianShieldEntry = {
  id: string | number;
  kind: GuardianShieldKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  yaw: number;
  intensity: number;
  colorHex: number | undefined;
};
const GUARDIAN_SHIELD_MAX_ENTRIES = 8;
const GUARDIAN_SHIELD_BOSS_RADIUS_SQ = 72 * 72;
const BOSS_WARD_TRACK_SLOTS = 8;
type MutableWeaponInfusionEntry = {
  id: string;
  kind: WeaponInfusionKind;
  x: number;
  y: number;
  z: number;
  bladeLen: number;
  bladeWidth: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  matrix: THREE.Matrix4 | undefined;
  intensity: number;
  swingSpeed: number;
  colorHex: number | undefined;
};
type WorldInfusionBurstSlot = {
  active: boolean;
  age: number;
  duration: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  spinRate: number;
  riseSpeed: number;
  entry: MutableWeaponInfusionEntry;
};
const WORLD_INFUSION_BURST_POOL_SIZE = 8;
const BOSS_WEAPON_INFUSION_SPECS: readonly (readonly [string, WeaponInfusionKind])[] = [
  ['boss_inf_moonsword', 'void_eclipse'],
  ['boss_inf_tempest', 'storm_arc'],
  ['boss_inf_solar', 'ember_edge'],
  ['boss_inf_frost', 'frost_rime'],
  ['boss_inf_void', 'void_eclipse'],
];
const EMBER_INFUSION_RE = /(ember|fire|flame|solar|sun|pyre|cinder|ignis|lava|molten|forge|ash|crimson|meteor)/i;
const FROST_INFUSION_RE = /(frost|ice|cryo|glacial|glacies|rime|aurora|snow|winter|prism|tide)/i;
const STORM_INFUSION_RE = /(storm|tempest|thunder|lightning|volt|spark|gale|vajra|shock|arc)/i;
const bossPhaseAuraKind = (key: string): StatusAuraKind | null => {
  switch (key) {
    case 'b_ignis': case 'b_maw': case 'b_arbiter': return 'burn';
    case 'b_glacies': case 'b_warden': return 'frost';
    case 'b_tempest': case 'b_regent': case 'b_seraph': case 'b_luminarch': return 'shock';
    case 'b_sporemother': case 'b_colossus': return 'venom';
    case 'b_void': case 'b_eclipse': case 'b_abyssal': case 'b_hart': return 'void_mark';
    case 'b_sovereign': case 'b_harrier': return 'ward_aegis';
    default: return null;
  }
};
const VOID_BOSS_KEYS = new Set(['b_void', 'b_eclipse', 'b_abyssal', 'b_hart']);
const VOID_KEY_RE = /(void|eclipse|abyssal|nightlord|kala|dim_|rift_|seam_|crescent_)/i;
const SOLAR_CIRCLE_RE = /(solar|radiant|sanctu|heal|aegis|bulwark)/i;
const FROST_CIRCLE_RE = /(frost|cryo|glacial|aurora|rime)/i;
const STORM_CIRCLE_RE = /(storm|thunder|tempest|lightning|shock)/i;
const ECLIPSE_CIRCLE_RE = /(eclipse|void|rift|abyssal)/i;
const BLADE_WAVE_COMBO_ROLLS = [-0.28, 0.26, 0.0, -0.42] as const;
const MOONLIGHT_WAVE_RE = /(moon|lunar|crescent|frost|glacial|rime|aurora|prism|starlight|sapphire)/i;
const WAVE_SLASH_WEAPON_RE = /(moon|lunar|crescent|katana|scythe|claymore|greatsword|saber|glaive|halberd|blade|sword|reaver|cleaver|edge|fang)/i;
const WAVE_ACTIVE_SKILLS = new Set<string>([
  'lunar_rift',
  'void_rift_cut',
  'crimson_blossom',
  'jade_tempest',
  'glacial_lance',
  'tidal_surge',
  'tempest_spear',
  'ember_brand',
  'star_chorus',
  'eclipse_domain',
  'volcanic_spire',
  'solar_pillar',
  'abyssal_crown',
  'thunder_step',
  'sky_breaker',
  'briar_whip',
]);
const JUKEBOX_TRACK_TO_MOOD: Readonly<Record<JukeboxTrackId, Mood>> = {
  overworld: 'day',
  biome_sky: 'biome_sky',
  sky_citadel: 'sky_citadel',
  hollow: 'hollows',
  biome_hollows: 'biome_hollows',
  islands: 'rift',
  crucible_trial: 'crucible_trial',
  boss_generic: 'boss',
  boss_harrier: 'boss_harrier',
  boss_seraph: 'boss_seraph',
  boss_abyssal: 'boss_abyssal',
  boss_arbiter: 'boss_arbiter',
  boss_moonsword_p1: 'boss_moonsword_p1',
  boss_moonsword_p2: 'boss_moonsword_p2',
  boss_tempest_p1: 'boss_tempest_p1',
  boss_tempest_p2: 'boss_tempest_p2',
  boss_solar_p1: 'boss_solar_p1',
  boss_solar_p2: 'boss_solar_p2',
  boss_frost_p1: 'boss_frost_p1',
  boss_frost_p2: 'boss_frost_p2',
  boss_void_p1: 'boss_void_p1',
  boss_void_p2: 'boss_void_p2',
};
const PHOTO_PRESET_CLOCK_FRAC: Readonly<Record<PhotoPresetId, number>> = {
  dawn_crest: 0.24,
  solar_noon: 0.50,
  twilight_rift: 0.76,
  aurora_night: 0.94,
};


export class Game {
  readonly gfx: Gfx; readonly pool: WorkerPool; readonly world: World; readonly input: Input;
  readonly player = new Player(); readonly interact: Interact; readonly debug: DebugOverlay; climate: Climate;
  readonly session: Session; readonly invc: InvClient; readonly blocks: BlockClient; readonly combat: Combat; readonly fx: FxPlay;
  readonly particles = new Particles(); readonly boxes = new BoxBatch(); readonly slash = new SlashView(); readonly grappleView = new GrappleView(); readonly afterimages = new AfterimageView(); readonly beacons = new BeaconView(); readonly haloView = new HaloView(); readonly npcEmotes = new NpcEmoteView(); readonly deathFx = new DeathFxView(); readonly audio = new GameAudio();
  readonly domainShift: DomainShift; readonly moonswordView: MoonswordView; readonly tempestView: TempestView; readonly solarView: SolarView; readonly frostView: FrostView; readonly voidView: VoidView; readonly combatJuice: CombatJuice; readonly combatVfx: CombatVfxPool; readonly castAuraView: CastAuraView; readonly temperAura: TemperAuraView; readonly offhandView: OffhandView; readonly ambientFx: AmbientFxView; readonly ultView: UltView; readonly mountView: MountView; readonly echoView: EchoView; readonly ziplineView: ZiplineView; readonly starfallView: StarfallView; readonly slashArcs: SlashArcs; readonly pedestals: PedestalView; readonly stationView: StationView; readonly altarView: AltarView; readonly lootBeams: LootBeamView; readonly chestView: ChestView; readonly floraView: FloraView; readonly landmarkPropsView: LandmarkPropsView; readonly liquidVfxView: LiquidVfxView; readonly oreVeinView: OreVeinView; readonly ambientWorldView: AmbientWorldView; readonly arenaPropsView: ArenaPropsView; readonly townAccentsView: TownAccentsView; readonly dungeonPropsView: DungeonPropsView; readonly trophyGallery: BossTrophyGallery; readonly reliquaryGallery: ReliquaryGalleryView; readonly artView: ArtVfxView; readonly beamView: BeamView; readonly trialView: TrialView; readonly eventSkyView: EventSkyView; readonly portalView: PortalView; readonly skyShrineView: SkyShrineView; readonly monolithView: MonolithView; readonly weatherView: WeatherView; readonly celestialView: CelestialView; readonly bossHazardView: BossHazardView; readonly bossAscensionVfx: BossAscensionVfxView; readonly statusAuras: StatusAuraVfxView;
  private readonly fpOffhand = new FirstPersonOffhandView();
  private combatFinishers: CombatFinisherVfxView;
  private mobilityVfx: MobilityVfxView;
  private spellCircles: SpellCircleVfxView;
  private weaponInfusions: WeaponInfusionVfxView;
  private handWeaponInfusion: WeaponInfusionVfxView;
  private echoResonance: EchoResonanceVfxView;
  private readonly echoSpawnOpts: { yaw: number; scale: number; duration: number; colorHex: number | undefined } = {
    yaw: 0,
    scale: 1,
    duration: 2.6,
    colorHex: undefined,
  };
  private readonly lastEchoResonanceAt: Record<EchoResonanceKind, number> = {
    solar_flare_echo: -1e9,
    frost_valkyrie_echo: -1e9,
    tempest_drake_echo: -1e9,
    nightlord_reaper_echo: -1e9,
  };
  private impactCraters: ImpactCraterVfxView;
  private readonly impactCraterOpts: { radius: number; yaw: number; duration: number; colorHex: number | undefined } = {
    radius: 2.2,
    yaw: 0,
    duration: 3.2,
    colorHex: undefined,
  };
  private readonly lastImpactCraterAt: Record<ImpactCraterKind, number> = {
    molten_caldera_slam: -1e9,
    glacial_shatter_burst: -1e9,
    tempest_thunder_crater: -1e9,
    nightlord_void_fissure: -1e9,
  };
  private orbitalBeamVfx: OrbitalBeamVfxView;
  private readonly orbitalBeamOpts: {
    radius: number;
    height: number;
    duration: number;
    yaw: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    radius: 1.6,
    height: 7.8,
    duration: 3.1,
    yaw: 0,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastOrbitalBeamAt: Record<OrbitalBeamKind, number> = {
    solar_judgment_pillar: -1e9,
    glacial_lance_barrage: -1e9,
    tempest_sky_smite: -1e9,
    nightlord_eclipse_beam: -1e9,
  };
  private domainNovaVfx: DomainNovaVfxView;
  private readonly domainNovaOpts: {
    radius: number;
    duration: number;
    yaw: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    radius: 3.1,
    duration: 4.2,
    yaw: 0,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastDomainNovaAt: Record<DomainNovaKind, number> = {
    solar_corona_nova: -1e9,
    glacial_absolute_zero: -1e9,
    tempest_maelstrom_surge: -1e9,
    nightlord_eclipse_domain: -1e9,
  };
  private lastDomainNovaSfxAt = -1e9;
  private readonly audioPos3: [number, number, number] = [0, 0, 0];
  private guardianShieldVfx: GuardianShieldVfxView;
  private readonly guardianShieldPool: MutableGuardianShieldEntry[] = Array.from(
    { length: GUARDIAN_SHIELD_MAX_ENTRIES },
    () => ({
      id: 0,
      kind: 'solar_aegis_dome',
      x: 0,
      y: 0,
      z: 0,
      radius: 1.55,
      height: 2.35,
      yaw: 0,
      intensity: 1,
      colorHex: undefined,
    }),
  );
  private readonly guardianShieldEntries: GuardianShieldEntry[] = [];
  private readonly bossWardIds = new Int32Array(BOSS_WARD_TRACK_SLOTS);
  private readonly bossWardRem = new Float32Array(BOSS_WARD_TRACK_SLOTS);
  private playerShieldActive = false;
  private readonly shieldHitDir = new THREE.Vector3();
  private arcTetherVfx: ArcTetherVfxView;
  private readonly arcTetherTracks: TrackedArcTether[] = Array.from(
    { length: ARC_TETHER_TRACK_SLOTS },
    (_, i) => ({
      id: `live_tether_${i}`,
      active: false,
      isBossTether: false,
      kind: 'solar_radiant_tether' as ArcTetherKind,
      age: 0,
      duration: 1.0,
      thickness: 1.0,
      intensity: 1.0,
      colorHex: undefined,
      startMode: 'fixed' as ArcTetherEndpointMode,
      startMobId: 0,
      startPos: new THREE.Vector3(),
      endMode: 'fixed' as ArcTetherEndpointMode,
      endMobId: 0,
      endPos: new THREE.Vector3(),
    }),
  );
  private arcTetherCursor = 0;
  private readonly arcTetherSetOpts: {
    thickness: number;
    intensity: number;
    colorHex: number | undefined;
  } = { thickness: 1.0, intensity: 1.0, colorHex: undefined };
  private readonly lastHeroTetherAt: Record<ArcTetherKind, number> = {
    solar_radiant_tether: -1e9,
    glacial_frost_chain: -1e9,
    tempest_chain_lightning: -1e9,
    nightlord_void_siphon: -1e9,
  };
  private spiritArsenalVfx: SpiritArsenalVfxView;
  private readonly spiritArsenalSetOpts: {
    yaw: number;
    scale: number;
    intensity: number;
    colorHex: number | undefined;
  } = { yaw: 0, scale: 1.0, intensity: 1.0, colorHex: undefined };
  private readonly spiritArsenalDir = new THREE.Vector3();
  private playerArsenalT = 0;
  private playerArsenalKind: SpiritArsenalKind | null = null;
  private playerArsenalMountedKind: SpiritArsenalKind | null = null;
  private playerArsenalActive = false;
  private lastPlayerArsenalVolleyAt = -1e9;
  private readonly bossArsenalIds = new Int32Array(SPIRIT_ARSENAL_BOSS_TRACK_SLOTS);
  private readonly bossArsenalRem = new Float32Array(SPIRIT_ARSENAL_BOSS_TRACK_SLOTS);
  private readonly bossArsenalActiveIds = new Int32Array(SPIRIT_ARSENAL_BOSS_TRACK_SLOTS);
  private readonly bossArsenalSeen = new Uint8Array(SPIRIT_ARSENAL_BOSS_TRACK_SLOTS);
  private bladeWaveVfxView: BladeWaveVfxView;
  private readonly bladeWaveOrigin = new THREE.Vector3();
  private readonly bladeWaveDir = new THREE.Vector3();
  private readonly bladeWaveOpts: {
    speed: number;
    duration: number;
    scale: number;
    roll: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    speed: 13.0,
    duration: 1.45,
    scale: 1.0,
    roll: 0.0,
    colorHex: undefined,
    initialProgress: 0,
  };
  private bladeWaveComboIdx = 0;
  private lastHeroBladeWaveAt = -1e9;
  private lastBossBladeWaveAt = -1e9;
  private lastBladeWaveSfxAt = -1e9;
  private celestialSummonVfx: CelestialSummonVfxView;
  private readonly celestialSummonOrigin = new THREE.Vector3();
  private readonly celestialSummonFwd = new THREE.Vector3();
  private readonly celestialSummonOpts: {
    scale: number;
    duration: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    duration: 3.8,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastCelestialSummonAt: Record<CelestialSummonKind, number> = {
    solar_phoenix_avatar: -1e9,
    glacial_leviathan_coil: -1e9,
    tempest_wyrm_spiral: -1e9,
    nightlord_astral_hand: -1e9,
  };
  private lastCelestialSummonSfxAt = -1e9;
  private sigilFieldVfx: SigilFieldVfxView;
  private readonly sigilFieldOrigin = new THREE.Vector3();
  private readonly sigilFieldOpts: {
    radius: number;
    scale: number;
    duration: number;
    yaw: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    radius: 2.7,
    scale: 1.0,
    duration: 6.5,
    yaw: 0,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastSigilFieldAt: Record<SigilFieldKind, number> = {
    solar_sanctuary_sigil: -1e9,
    glacial_permafrost_field: -1e9,
    tempest_conduit_grid: -1e9,
    nightlord_eclipse_mire: -1e9,
  };
  private meteorBarrageVfx: MeteorBarrageVfxView;
  private readonly meteorBarrageOrigin = new THREE.Vector3();
  private readonly meteorBarrageOpts: {
    scale: number;
    duration: number;
    angle: number | undefined;
    yaw: number;
    startDist: number | undefined;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    duration: 2.3,
    angle: undefined,
    yaw: 0,
    startDist: undefined,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastMeteorBarrageAt: Record<MeteorBarrageKind, number> = {
    solar_crucible_meteor: -1e9,
    glacial_comet_hail: -1e9,
    tempest_thunderbolt_lance: -1e9,
    nightlord_eclipse_star: -1e9,
  };
  private riftTearVfx: RiftTearVfxView;
  private readonly riftTearOrigin = new THREE.Vector3();
  private readonly riftTearForward = new THREE.Vector3();
  private readonly riftTearOpts: {
    scale: number;
    duration: number;
    roll: number | undefined;
    pitch: number | undefined;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    duration: 2.7,
    roll: undefined,
    pitch: undefined,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastRiftTearAt: Record<RiftTearKind, number> = {
    solar_corona_rent: -1e9,
    glacial_mirror_fracture: -1e9,
    tempest_void_slipstream: -1e9,
    nightlord_destined_fissure: -1e9,
  };
  private parryBurstVfx: ParryBurstVfxView;
  private readonly parryBurstOrigin = new THREE.Vector3();
  private readonly parryBurstForward = new THREE.Vector3();
  private readonly parryBurstOpts: {
    scale: number;
    duration: number;
    roll: number | undefined;
    pitch: number | undefined;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    duration: 1.55,
    roll: undefined,
    pitch: undefined,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastParryBurstAt: Record<ParryBurstKind, number> = {
    solar_aegis_clash: -1e9,
    glacial_mirror_riposte: -1e9,
    tempest_gale_deflect: -1e9,
    nightlord_eclipse_parry: -1e9,
  };
  private astralChainVfx: AstralChainVfxView;
  private readonly astralChainPos = new THREE.Vector3();
  private readonly astralChainOpts: {
    scale: number;
    radius: number;
    duration: number;
    yaw: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    radius: 2.35,
    duration: 4.8,
    yaw: 0,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastAstralChainAt: Record<AstralChainKind, number> = {
    solar_oath_shackles: -1e9,
    glacial_rime_fetters: -1e9,
    tempest_arc_tethers: -1e9,
    nightlord_destined_chains: -1e9,
  };
  private lastAstralChainSfxAt = -1e9;
  private executionBurstVfx: ExecutionBurstVfxView;
  private readonly executionBurstPos = new THREE.Vector3();
  private readonly executionBurstOpts: {
    scale: number;
    duration: number;
    roll: number | undefined;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    duration: 3.1,
    roll: undefined,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastExecutionBurstAt: Record<ExecutionBurstKind, number> = {
    solar_verdict_cleave: -1e9,
    glacial_shatter_judgment: -1e9,
    tempest_thunder_verdict: -1e9,
    nightlord_destined_end: -1e9,
  };
  private lastExecutionBurstSfxAt = -1e9;
  private resonancePulseVfx: ResonancePulseVfxView;
  private readonly resonancePulsePos = new THREE.Vector3();
  private readonly resonancePulseOpts: {
    scale: number;
    radiusM: number | undefined;
    duration: number;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    radiusM: undefined,
    duration: 2.85,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastResonancePulseAt: Record<ResonancePulseKind, number> = {
    solar_flare_ripple: -1e9,
    glacial_frost_nova: -1e9,
    tempest_sonic_boom: -1e9,
    nightlord_abyssal_toll: -1e9,
  };
  private lastResonancePulseSfxAt = -1e9;
  private phantomSlashVfx: PhantomSlashVfxView;
  private readonly phantomSlashPos = new THREE.Vector3();
  private readonly phantomSlashOpts: {
    scale: number;
    radiusM: number | undefined;
    duration: number;
    roll: number | undefined;
    colorHex: number | undefined;
    initialProgress: number;
  } = {
    scale: 1.0,
    radiusM: undefined,
    duration: 2.75,
    roll: undefined,
    colorHex: undefined,
    initialProgress: 0,
  };
  private readonly lastPhantomSlashAt: Record<PhantomSlashKind, number> = {
    solar_radiant_draw: -1e9,
    glacial_mirror_sever: -1e9,
    tempest_gale_judgement: -1e9,
    nightlord_void_sever: -1e9,
  };
  private lastPhantomSlashSfxAt = -1e9;
  private readonly handInfusionLocalMat = new THREE.Matrix4();
  private readonly handInfusionWorldMat = new THREE.Matrix4();
  private readonly handInfusionPos = new THREE.Vector3();
  private readonly handInfusionEuler = new THREE.Euler();
  private readonly handInfusionQuat = new THREE.Quaternion();
  private readonly handInfusionScale = new THREE.Vector3(1, 1, 1);
  private readonly handInfusionEntry: MutableWeaponInfusionEntry = {
    id: 'player_fp_weapon',
    kind: 'ember_edge',
    x: 0,
    y: 0,
    z: 0,
    bladeLen: 0.42,
    bladeWidth: 0.052,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    matrix: undefined,
    intensity: 0.85,
    swingSpeed: 0,
    colorHex: undefined,
  };
  private readonly handInfusionEntries: WeaponInfusionEntry[] = [];
  private readonly worldInfusionBursts: WorldInfusionBurstSlot[] = Array.from(
    { length: WORLD_INFUSION_BURST_POOL_SIZE },
    (_, i) => ({
      active: false,
      age: 0,
      duration: 1.0,
      baseRotX: 0,
      baseRotY: 0,
      baseRotZ: 0,
      spinRate: 0,
      riseSpeed: 0,
      entry: {
        id: `world_inf_burst_${i}`,
        kind: 'ember_edge' as WeaponInfusionKind,
        x: 0,
        y: 0,
        z: 0,
        bladeLen: 1.15,
        bladeWidth: 0.11,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        matrix: undefined,
        intensity: 1.0,
        swingSpeed: 0.7,
        colorHex: undefined,
      },
    }),
  );
  private readonly bossInfusionPool: MutableWeaponInfusionEntry[] = BOSS_WEAPON_INFUSION_SPECS.map(([id, kind]) => ({
    id,
    kind,
    x: 0,
    y: 0,
    z: 0,
    bladeLen: 1.85,
    bladeWidth: 0.16,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    matrix: undefined,
    intensity: 0.9,
    swingSpeed: 0.25,
    colorHex: undefined,
  }));
  private readonly worldInfusionEntries: WeaponInfusionEntry[] = [];
  private worldInfusionBurstCursor = 0;
  private weaponInfusionSwingK = 0;
  private weaponInfusionBuffKind: WeaponInfusionKind | null = null;
  private weaponInfusionBuffT = 0;
  private lastShrineBlessAt = -1e9;
  private lastShrineBlessId = '';
  private readonly spellCircleOpts: { yaw: number; colorHex: number | undefined; intensity: number } = {
    yaw: 0,
    colorHex: undefined,
    intensity: 1,
  };
  private readonly telemetryEv: {
    kind: 'hit' | 'parry' | 'stagger';
    timeSec: number;
    amount: number | undefined;
    channel: DamageChannel | undefined;
    weaponKey: string | undefined;
    masteryLabel: string | undefined;
  } = {
    kind: 'hit',
    timeSec: 0,
    amount: undefined,
    channel: undefined,
    weaponKey: undefined,
    masteryLabel: undefined,
  };
  private lastReactionKind = '';
  private lastReactionAt = -1e9;
  private lastSkillCastKey = '';
  private lastSkillCastAt = -1e9;
  private lastStaggerTelemetryAt = -1e9;
  private readonly lastFinisherAt: Record<CombatFinisherKind, number> = {
    parry_clash: -1e9,
    crit_cleave: -1e9,
    riposte_break: -1e9,
    void_execute: -1e9,
  };
  private readonly lastMobilityVfxAt: Record<MobilityVfxKind, number> = {
    air_dash_ring: -1e9,
    wing_launch_burst: -1e9,
    dive_slam_crater: -1e9,
    warp_blink_ribbon: -1e9,
  };
  private pendingWarpRibbon = false;
  private pendingWarpYaw = 0;
  private readonly staggeredMobIds = new Set<number>();
  private readonly seenStaggeredIds = new Set<number>();
  private readonly pinnedMobIds = new Set<number>();
  private readonly seenPinnedIds = new Set<number>();
  private batchHadRiposte = false;
  private lastStudioRev = getStudioRev();
  private lastPhotoState: PhotoModeState = getPhotoModeState();
  private photoPresetActive = false;
  private photoFovActive = false;
  private photoOrbitAngle = 0;
  private readonly fpOffhandState: FirstPersonOffhandState = {
    firstPerson: false, heldId: '', armorTier: 0, relicId: undefined, isBow: false,
    guardK: 0, deflectK: 0, channelK: 0, moveSpeed: 0, grounded: true,
  };
  private deflectK = 0;
  private mswAtk = 0; private tmpAtk = 0; private solAtk = 0; private frsAtk = 0; private vdbAtk = 0;
  private lastBossAtkKind = ''; private lastBossAtkWind = 0; private lastBossHazardAt = -1e9;
  private openChestAt: [number, number, number] | null = null;
  private trophySyncT = 0; private trophyInvRev = -1; private trophyFlagsN = -1;
  private trophyTownRev = -1; private trophyProgressRev = -1; private trophyPylonsRev = -1;
  private reliquaryMask = -1; private reliquaryHubX = NaN; private reliquaryHubZ = NaN;
  private readonly reliquaryEntryPool: MutableReliquaryEntry[] = RELIQUARY_KEYS.map((key) => ({ key, x: 0, y: 0, z: 0, yaw: 0, scale: 1 }));
  private readonly reliquaryEntries: ReliquaryEntry[] = [];
  private readonly statusAuraPool: MutableStatusAuraEntry[] = Array.from({ length: STATUS_AURA_MAX_ENTRIES }, () => ({
    id: 0, kind: 'burn', x: 0, y: 0, z: 0, radius: 0.65, height: 1.8, intensity: 1,
  }));
  private readonly statusAuraEntries: StatusAuraEntry[] = [];
  private readonly statusKindCounts = new Int32Array(6);
  private playerAegisT = 0;
  private playerFrostWardT = 0;
  private readonly dungeonPropWorld: DungeonPropWorldReader = {
    getBlock: (x: number, y: number, z: number): number => this.readDungeonPropBlock(x, y, z),
  };
  private wayfarerStructures: WayfarerStructuresView;
  private readonly wayfarerEntryPool: MutableWayfarerEntry[] = WAYFARER_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, seed: 0, windStrength: 1,
  }));
  private readonly wayfarerEntries: WayfarerStructureEntry[] = [];
  private wayfarerSyncT = 0;
  private wayfarerLastX = NaN;
  private wayfarerLastZ = NaN;
  private wayfarerLastDim = -1;
  private wayfarerSkyArrivalX = 0;
  private wayfarerSkyArrivalZ = 0;
  private readonly wfCandX = new Int32Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandY = new Int32Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandZ = new Int32Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandSurf = new Uint16Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandSlope = new Uint8Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandWater = new Uint8Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandWaterYaw = new Float32Array(WAYFARER_MAX_CANDIDATES);
  private readonly wfCandFlat2 = new Uint8Array(WAYFARER_MAX_CANDIDATES);
  private portalGateways: PortalGatewaysView;
  private readonly portalGatewayEntryPool: MutablePortalGatewayEntry[] = PORTAL_GATEWAY_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, seed: 0, activation: 1,
  }));
  private readonly portalGatewayEntries: PortalGatewayEntry[] = [];
  private portalGatewaySyncT = 0;
  private portalGatewayLastX = NaN;
  private portalGatewayLastZ = NaN;
  private portalGatewayLastDim = -1;
  private portalGatewayArrivalX = 0;
  private portalGatewayArrivalY = 64;
  private portalGatewayArrivalZ = 0;
  private readonly pgCandX = new Int32Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private readonly pgCandY = new Int32Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private readonly pgCandZ = new Int32Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private readonly pgCandSurf = new Uint16Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private readonly pgCandSlope = new Uint8Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private readonly pgCandFlat2 = new Uint8Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private readonly pgCandVoid = new Uint8Array(PORTAL_GATEWAY_MAX_CANDIDATES);
  private shrineMonuments: ShrineMonumentsView;
  private readonly shrineMonumentEntryPool: MutableShrineMonumentEntry[] = SHRINE_MONUMENT_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, seed: 0, blessed: 0,
  }));
  private readonly shrineMonumentEntries: ShrineMonumentEntry[] = [];
  private shrineMonumentSyncT = 0;
  private shrineMonumentLastX = NaN;
  private shrineMonumentLastZ = NaN;
  private shrineMonumentLastDim = -1;
  private shrineMonumentArrivalX = 0;
  private shrineMonumentArrivalZ = 0;
  private readonly smCandX = new Int32Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private readonly smCandY = new Int32Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private readonly smCandZ = new Int32Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private readonly smCandSurf = new Uint16Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private readonly smCandSlope = new Uint8Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private readonly smCandWater = new Uint8Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private readonly smCandFlat2 = new Uint8Array(SHRINE_MONUMENT_MAX_CANDIDATES);
  private ritualBanners: RitualBannersView;
  private readonly ritualBannerEntryPool: MutableRitualBannerEntry[] = RITUAL_BANNER_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, windStrength: 1, windYaw: 0,
  }));
  private readonly ritualBannerEntries: RitualBannerEntry[] = [];
  private ritualBannerSyncT = 0;
  private ritualBannerLastX = NaN;
  private ritualBannerLastZ = NaN;
  private ritualBannerLastDim = -1;
  private ritualBannerLastGateCount = -1;
  private ritualBannerLastShrineCount = -1;
  private ritualBannerArrivalX = 0;
  private ritualBannerArrivalY = 64;
  private ritualBannerArrivalZ = 0;
  private guardianStatues: GuardianStatuesView;
  private readonly guardianStatueEntryPool: MutableGuardianStatueEntry[] = GUARDIAN_STATUE_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, seed: 0, resonance: 0,
  }));
  private readonly guardianStatueEntries: GuardianStatueEntry[] = [];
  private guardianStatueSyncT = 0;
  private guardianStatueLastX = NaN;
  private guardianStatueLastZ = NaN;
  private guardianStatueLastDim = -1;
  private guardianStatueLastGateCount = -1;
  private guardianStatueLastShrineCount = -1;
  private guardianStatueArrivalX = 0;
  private guardianStatueArrivalY = 64;
  private guardianStatueArrivalZ = 0;
  private awakeningOrbs: AwakeningOrbsView;
  private readonly awakeningOrbWorldPool: MutableAwakeningOrbEntry[] = AWAKENING_ORB_WORLD_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, scale: 1,
  }));
  private readonly awakeningOrbWorldEntries: AwakeningOrbEntry[] = [];
  private readonly awakeningOrbBonusPool: BonusAwakeningOrbSlot[] = AWAKENING_ORB_BONUS_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, active: false, dim: 0, x: 0, y: 0, z: 0, scale: 1, age: 0, ttl: AWAKENING_ORB_BONUS_TTL,
    entry: { id, kind, x: 0, y: 0, z: 0, scale: 1 },
  }));
  private readonly awakeningOrbEntries: AwakeningOrbEntry[] = [];
  private readonly awakeningOrbBonusCursor = new Uint8Array(4);
  private awakeningOrbSyncT = 0;
  private awakeningOrbLastX = NaN;
  private awakeningOrbLastZ = NaN;
  private awakeningOrbLastDim = -1;
  private awakeningOrbLastGateCount = -1;
  private awakeningOrbLastShrineCount = -1;
  private awakeningOrbArrivalX = 0;
  private awakeningOrbArrivalY = 64;
  private awakeningOrbArrivalZ = 0;
  private awakeningOrbDirty = false;
  private awakeningOrbEliteCycle = 0;
  private townMarket: TownMarketView;
  private readonly townMarketEntryPool: MutableTownMarketEntry[] = TOWN_MARKET_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, activity: 0,
  }));
  private readonly townMarketEntries: TownMarketEntry[] = [];
  private townMarketSyncT = 0;
  private townMarketLastX = NaN;
  private townMarketLastZ = NaN;
  private townMarketLastDim = -1;
  private townMarketLastAnchorSig = -1;
  private biomeRuins: BiomeRuinsView;
  private readonly biomeRuinEntryPool: MutableBiomeRuinEntry[] = BIOME_RUIN_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, resonance: 0,
  }));
  private readonly biomeRuinEntries: BiomeRuinEntry[] = [];
  private biomeRuinSyncT = 0;
  private biomeRuinLastX = NaN;
  private biomeRuinLastZ = NaN;
  private biomeRuinLastDim = -1;
  private biomeRuinLastAnchorSig = -1;
  private biomeRuinArrivalX = 0;
  private biomeRuinArrivalY = 64;
  private biomeRuinArrivalZ = 0;
  private readonly brCandX = new Int32Array(BIOME_RUIN_MAX_CANDIDATES);
  private readonly brCandY = new Int32Array(BIOME_RUIN_MAX_CANDIDATES);
  private readonly brCandZ = new Int32Array(BIOME_RUIN_MAX_CANDIDATES);
  private readonly brCandSurf = new Uint16Array(BIOME_RUIN_MAX_CANDIDATES);
  private readonly brCandSlope = new Uint8Array(BIOME_RUIN_MAX_CANDIDATES);
  private readonly brCandFlat2 = new Uint8Array(BIOME_RUIN_MAX_CANDIDATES);
  private dungeonTraps: DungeonTrapsView;
  private readonly dungeonTrapEntryPool: MutableDungeonTrapEntry[] = DUNGEON_TRAP_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, armed: 0,
  }));
  private readonly dungeonTrapEntries: DungeonTrapEntry[] = [];
  private dungeonTrapSyncT = 0;
  private dungeonTrapLastX = NaN;
  private dungeonTrapLastZ = NaN;
  private dungeonTrapLastDim = -1;
  private dungeonTrapLastAnchorSig = -1;
  private dungeonTrapArrivalX = 0;
  private dungeonTrapArrivalY = 64;
  private dungeonTrapArrivalZ = 0;
  private readonly dtCandX = new Int32Array(DUNGEON_TRAP_MAX_CANDIDATES);
  private readonly dtCandY = new Int32Array(DUNGEON_TRAP_MAX_CANDIDATES);
  private readonly dtCandZ = new Int32Array(DUNGEON_TRAP_MAX_CANDIDATES);
  private readonly dtCandSurf = new Uint16Array(DUNGEON_TRAP_MAX_CANDIDATES);
  private readonly dtCandSlope = new Uint8Array(DUNGEON_TRAP_MAX_CANDIDATES);
  private readonly dtCandFlat2 = new Uint8Array(DUNGEON_TRAP_MAX_CANDIDATES);
  private treasureChestsView: TreasureChestsView;
  private readonly treasureChestEntryPool: MutableTreasureChestEntry[] = TREASURE_CHEST_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, openT: 0, snapOpen: false,
  }));
  private readonly treasureChestEntries: MutableTreasureChestEntry[] = [];
  private readonly treasureChestOpenedIds = new Set<string>();
  private treasureChestSyncT = 0;
  private treasureChestLastX = NaN;
  private treasureChestLastZ = NaN;
  private treasureChestLastDim = -1;
  private treasureChestLastAnchorSig = -1;
  private treasureChestArrivalX = 0;
  private treasureChestArrivalY = 64;
  private treasureChestArrivalZ = 0;
  private readonly tcCandX = new Int32Array(TREASURE_CHEST_MAX_CANDIDATES);
  private readonly tcCandY = new Int32Array(TREASURE_CHEST_MAX_CANDIDATES);
  private readonly tcCandZ = new Int32Array(TREASURE_CHEST_MAX_CANDIDATES);
  private readonly tcCandSurf = new Uint16Array(TREASURE_CHEST_MAX_CANDIDATES);
  private readonly tcCandSlope = new Uint8Array(TREASURE_CHEST_MAX_CANDIDATES);
  private readonly tcCandFlat2 = new Uint8Array(TREASURE_CHEST_MAX_CANDIDATES);
  private campShrinesView: CampShrinesView;
  private readonly campShrineEntryPool: MutableCampShrineEntry[] = CAMP_SHRINE_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, kindled: false, snapKindle: false,
  }));
  private readonly campShrineEntries: MutableCampShrineEntry[] = [];
  private readonly campShrineKindledIds = new Set<string>();
  private readonly campShrinePlayerPos = new THREE.Vector3();
  private campShrineSyncT = 0;
  private campShrineLastX = NaN;
  private campShrineLastZ = NaN;
  private campShrineLastDim = -1;
  private campShrineLastAnchorSig = -1;
  private campShrineArrivalX = 0;
  private campShrineArrivalY = 64;
  private campShrineArrivalZ = 0;
  private readonly csCandX = new Int32Array(CAMP_SHRINE_MAX_CANDIDATES);
  private readonly csCandY = new Int32Array(CAMP_SHRINE_MAX_CANDIDATES);
  private readonly csCandZ = new Int32Array(CAMP_SHRINE_MAX_CANDIDATES);
  private readonly csCandSurf = new Uint16Array(CAMP_SHRINE_MAX_CANDIDATES);
  private readonly csCandSlope = new Uint8Array(CAMP_SHRINE_MAX_CANDIDATES);
  private readonly csCandFlat2 = new Uint8Array(CAMP_SHRINE_MAX_CANDIDATES);
  private guildWorkshopsView: GuildWorkshopsView;
  private readonly guildWorkshopEntryPool: MutableGuildWorkshopEntry[] = GUILD_WORKSHOP_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, active: false, snapIntensity: false,
  }));
  private readonly guildWorkshopEntries: MutableGuildWorkshopEntry[] = [];
  private readonly guildWorkshopPlayerPos = new THREE.Vector3();
  private guildWorkshopSyncT = 0;
  private guildWorkshopLastX = NaN;
  private guildWorkshopLastZ = NaN;
  private guildWorkshopLastDim = -1;
  private guildWorkshopLastAnchorSig = -1;
  private guildWorkshopArrivalX = 0;
  private guildWorkshopArrivalY = 64;
  private guildWorkshopArrivalZ = 0;
  private readonly gwCandX = new Int32Array(GUILD_WORKSHOP_MAX_CANDIDATES);
  private readonly gwCandY = new Int32Array(GUILD_WORKSHOP_MAX_CANDIDATES);
  private readonly gwCandZ = new Int32Array(GUILD_WORKSHOP_MAX_CANDIDATES);
  private readonly gwCandSurf = new Uint16Array(GUILD_WORKSHOP_MAX_CANDIDATES);
  private readonly gwCandSlope = new Uint8Array(GUILD_WORKSHOP_MAX_CANDIDATES);
  private readonly gwCandFlat2 = new Uint8Array(GUILD_WORKSHOP_MAX_CANDIDATES);
  private trophyMonumentsView: TrophyMonumentsView;
  private readonly trophyMonumentEntryPool: MutableTrophyMonumentEntry[] = TROPHY_MONUMENT_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, claimed: false, snapClaim: undefined,
  }));
  private readonly trophyMonumentEntries: MutableTrophyMonumentEntry[] = [];
  private readonly claimedTrophyMonumentKinds = new Set<TrophyMonumentKind>();
  private readonly trophyMonumentPlayerPos = new THREE.Vector3();
  private trophyMonumentSyncT = 0;
  private trophyMonumentLastX = NaN;
  private trophyMonumentLastZ = NaN;
  private trophyMonumentLastDim = -1;
  private trophyMonumentLastAnchorSig = -1;
  private trophyMonumentArrivalX = 0;
  private trophyMonumentArrivalY = 64;
  private trophyMonumentArrivalZ = 0;
  private readonly tmCandX = new Int32Array(TROPHY_MONUMENT_MAX_CANDIDATES);
  private readonly tmCandY = new Int32Array(TROPHY_MONUMENT_MAX_CANDIDATES);
  private readonly tmCandZ = new Int32Array(TROPHY_MONUMENT_MAX_CANDIDATES);
  private readonly tmCandSurf = new Uint16Array(TROPHY_MONUMENT_MAX_CANDIDATES);
  private readonly tmCandSlope = new Uint8Array(TROPHY_MONUMENT_MAX_CANDIDATES);
  private readonly tmCandFlat2 = new Uint8Array(TROPHY_MONUMENT_MAX_CANDIDATES);
  private waybeaconsView: WaybeaconsView;
  private readonly waybeaconEntryPool: MutableWaybeaconEntry[] = WAYBEACON_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, lit: false, snapBeacon: undefined,
  }));
  private readonly waybeaconEntries: MutableWaybeaconEntry[] = [];
  private readonly litWaybeaconIds = new Set<string>(['ow_waybeacon_dawn_lighthouse']);
  private readonly celebratedWaybeaconIds = new Set<string>(['ow_waybeacon_dawn_lighthouse']);
  private waybeaconSyncT = 0;
  private waybeaconLastX = NaN;
  private waybeaconLastZ = NaN;
  private waybeaconLastDim = -1;
  private waybeaconLastAnchorSig = -1;
  private waybeaconArrivalX = 0;
  private waybeaconArrivalY = 64;
  private waybeaconArrivalZ = 0;
  private readonly wbCandX = new Int32Array(WAYBEACON_MAX_CANDIDATES);
  private readonly wbCandY = new Int32Array(WAYBEACON_MAX_CANDIDATES);
  private readonly wbCandZ = new Int32Array(WAYBEACON_MAX_CANDIDATES);
  private readonly wbCandSurf = new Uint16Array(WAYBEACON_MAX_CANDIDATES);
  private readonly wbCandSlope = new Uint8Array(WAYBEACON_MAX_CANDIDATES);
  private readonly wbCandFlat2 = new Uint8Array(WAYBEACON_MAX_CANDIDATES);
  private skyDocksView: SkyDocksView;
  private readonly skyDockEntryPool: MutableSkyDockEntry[] = SKY_DOCK_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, active: false, snapActive: undefined,
  }));
  private readonly skyDockEntries: MutableSkyDockEntry[] = [];
  private readonly skyDockPlayerPos = new THREE.Vector3();
  private readonly skyDockInProx = new Uint8Array(SKY_DOCK_SLOT_SPECS.length);
  private readonly skyDockSfxNextAt = new Float64Array(SKY_DOCK_SLOT_SPECS.length);
  private skyDockSyncT = 0;
  private skyDockLastX = NaN;
  private skyDockLastZ = NaN;
  private skyDockLastDim = -1;
  private skyDockLastAnchorSig = -1;
  private skyDockArrivalX = 0;
  private skyDockArrivalY = 64;
  private skyDockArrivalZ = 0;
  private readonly sdCandX = new Int32Array(SKY_DOCK_MAX_CANDIDATES);
  private readonly sdCandY = new Int32Array(SKY_DOCK_MAX_CANDIDATES);
  private readonly sdCandZ = new Int32Array(SKY_DOCK_MAX_CANDIDATES);
  private readonly sdCandSurf = new Uint16Array(SKY_DOCK_MAX_CANDIDATES);
  private readonly sdCandSlope = new Uint8Array(SKY_DOCK_MAX_CANDIDATES);
  private readonly sdCandFlat2 = new Uint8Array(SKY_DOCK_MAX_CANDIDATES);
  private citadelRelicsView: CitadelRelicsView;
  private readonly citadelRelicEntryPool: MutableCitadelRelicEntry[] = CITADEL_RELIC_SLOT_SPECS.map(([id, kind]) => ({
    id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, active: false, snapActive: undefined,
  }));
  private readonly citadelRelicEntries: MutableCitadelRelicEntry[] = [];
  private readonly citadelRelicPlayerPos = new THREE.Vector3();
  private citadelRelicSyncT = 0;
  private citadelRelicLastX = NaN;
  private citadelRelicLastZ = NaN;
  private citadelRelicLastDim = -1;
  private citadelRelicLastAnchorSig = -1;
  private citadelRelicArrivalX = 0;
  private citadelRelicArrivalY = 64;
  private citadelRelicArrivalZ = 0;
  private readonly crCandX = new Int32Array(CITADEL_RELIC_MAX_CANDIDATES);
  private readonly crCandY = new Int32Array(CITADEL_RELIC_MAX_CANDIDATES);
  private readonly crCandZ = new Int32Array(CITADEL_RELIC_MAX_CANDIDATES);
  private readonly crCandSurf = new Uint16Array(CITADEL_RELIC_MAX_CANDIDATES);
  private readonly crCandSlope = new Uint8Array(CITADEL_RELIC_MAX_CANDIDATES);
  private readonly crCandFlat2 = new Uint8Array(CITADEL_RELIC_MAX_CANDIDATES);
  private sanctuaryBridgesView: SanctuaryBridgesView;
  private readonly sanctuaryBridgeEntryPool: MutableSanctuaryBridgeEntry[] = SANCTUARY_BRIDGE_SLOT_SPECS.map(
    ([id, kind]) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, active: false, snapActive: undefined,
    }),
  );
  private readonly sanctuaryBridgeEntries: MutableSanctuaryBridgeEntry[] = [];
  private readonly sanctuaryBridgePlayerPos = new THREE.Vector3();
  private sanctuaryBridgeSyncT = 0;
  private sanctuaryBridgeLastX = NaN;
  private sanctuaryBridgeLastZ = NaN;
  private sanctuaryBridgeLastDim = -1;
  private sanctuaryBridgeLastAnchorSig = -1;
  private sanctuaryBridgeArrivalX = 0;
  private sanctuaryBridgeArrivalY = 64;
  private sanctuaryBridgeArrivalZ = 0;
  private readonly sbCandX = new Int32Array(SANCTUARY_BRIDGE_MAX_CANDIDATES);
  private readonly sbCandY = new Int32Array(SANCTUARY_BRIDGE_MAX_CANDIDATES);
  private readonly sbCandZ = new Int32Array(SANCTUARY_BRIDGE_MAX_CANDIDATES);
  private readonly sbCandSurf = new Uint16Array(SANCTUARY_BRIDGE_MAX_CANDIDATES);
  private readonly sbCandSlope = new Uint8Array(SANCTUARY_BRIDGE_MAX_CANDIDATES);
  private readonly sbCandFlat2 = new Uint8Array(SANCTUARY_BRIDGE_MAX_CANDIDATES);
  private astralObservatoriesView: AstralObservatoriesView;
  private readonly astralObservatoryEntryPool: MutableAstralObservatoryEntry[] = ASTRAL_OBSERVATORY_SLOT_SPECS.map(
    ([id, kind]) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, aligned: false, snapActive: undefined,
    }),
  );
  private readonly astralObservatoryEntries: MutableAstralObservatoryEntry[] = [];
  private readonly astralObservatoryPlayerPos = new THREE.Vector3();
  private astralObservatorySyncT = 0;
  private astralObservatoryLastX = NaN;
  private astralObservatoryLastZ = NaN;
  private astralObservatoryLastDim = -1;
  private astralObservatoryLastAnchorSig = -1;
  private astralObservatoryArrivalX = 0;
  private astralObservatoryArrivalY = 64;
  private astralObservatoryArrivalZ = 0;
  private readonly aoCandX = new Int32Array(ASTRAL_OBSERVATORY_MAX_CANDIDATES);
  private readonly aoCandY = new Int32Array(ASTRAL_OBSERVATORY_MAX_CANDIDATES);
  private readonly aoCandZ = new Int32Array(ASTRAL_OBSERVATORY_MAX_CANDIDATES);
  private readonly aoCandSurf = new Uint16Array(ASTRAL_OBSERVATORY_MAX_CANDIDATES);
  private readonly aoCandSlope = new Uint8Array(ASTRAL_OBSERVATORY_MAX_CANDIDATES);
  private readonly aoCandFlat2 = new Uint8Array(ASTRAL_OBSERVATORY_MAX_CANDIDATES);
  private citadelGatesView: CitadelGatesView;
  private readonly citadelGateEntryPool: MutableCitadelGateEntry[] = CITADEL_GATE_SLOT_SPECS.map(
    ([id, kind]) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, open: false, snapActive: undefined,
    }),
  );
  private readonly citadelGateEntries: MutableCitadelGateEntry[] = [];
  private readonly citadelGatePlayerPos = new THREE.Vector3();
  private citadelGateSyncT = 0;
  private citadelGateLastX = NaN;
  private citadelGateLastZ = NaN;
  private citadelGateLastDim = -1;
  private citadelGateLastAnchorSig = -1;
  private citadelGateArrivalX = 0;
  private citadelGateArrivalY = 64;
  private citadelGateArrivalZ = 0;
  private readonly cgCandX = new Int32Array(CITADEL_GATE_MAX_CANDIDATES);
  private readonly cgCandY = new Int32Array(CITADEL_GATE_MAX_CANDIDATES);
  private readonly cgCandZ = new Int32Array(CITADEL_GATE_MAX_CANDIDATES);
  private readonly cgCandSurf = new Uint16Array(CITADEL_GATE_MAX_CANDIDATES);
  private readonly cgCandSlope = new Uint8Array(CITADEL_GATE_MAX_CANDIDATES);
  private readonly cgCandFlat2 = new Uint8Array(CITADEL_GATE_MAX_CANDIDATES);
  private sanctuaryFountainsView: SanctuaryFountainsView;
  private readonly sanctuaryFountainEntryPool: MutableSanctuaryFountainEntry[] = SANCTUARY_FOUNTAIN_SLOT_SPECS.map(
    ([id, kind, baseFlowing], slotIdx) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, flowing: baseFlowing, snapActive: undefined, baseFlowing, slotIdx,
    }),
  );
  private readonly sanctuaryFountainEntries: MutableSanctuaryFountainEntry[] = [];
  private readonly sanctuaryFountainPlayerPos = new THREE.Vector3();
  private readonly sanctuaryFountainFlowState = new Uint8Array(SANCTUARY_FOUNTAIN_SLOT_SPECS.length);
  private readonly sanctuaryFountainSfxNextAt = new Float64Array(SANCTUARY_FOUNTAIN_SLOT_SPECS.length);
  private lastSanctuaryFountainSfxAt = -1e9;
  private sanctuaryFountainSyncT = 0;
  private sanctuaryFountainLastX = NaN;
  private sanctuaryFountainLastZ = NaN;
  private sanctuaryFountainLastDim = -1;
  private sanctuaryFountainLastAnchorSig = -1;
  private sanctuaryFountainArrivalX = 0;
  private sanctuaryFountainArrivalY = 64;
  private sanctuaryFountainArrivalZ = 0;
  private readonly sfCandX = new Int32Array(SANCTUARY_FOUNTAIN_MAX_CANDIDATES);
  private readonly sfCandY = new Int32Array(SANCTUARY_FOUNTAIN_MAX_CANDIDATES);
  private readonly sfCandZ = new Int32Array(SANCTUARY_FOUNTAIN_MAX_CANDIDATES);
  private readonly sfCandSurf = new Uint16Array(SANCTUARY_FOUNTAIN_MAX_CANDIDATES);
  private readonly sfCandSlope = new Uint8Array(SANCTUARY_FOUNTAIN_MAX_CANDIDATES);
  private readonly sfCandFlat2 = new Uint8Array(SANCTUARY_FOUNTAIN_MAX_CANDIDATES);
  private clockTowersView: ClockTowersView;
  private readonly clockTowerEntryPool: MutableClockTowerEntry[] = CLOCK_TOWER_SLOT_SPECS.map(
    ([id, kind, baseChiming], slotIdx) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, chiming: baseChiming, snapActive: undefined, baseChiming, slotIdx,
    }),
  );
  private readonly clockTowerEntries: MutableClockTowerEntry[] = [];
  private readonly clockTowerPlayerPos = new THREE.Vector3();
  private readonly clockTowerChimeState = new Uint8Array(CLOCK_TOWER_SLOT_SPECS.length);
  private readonly clockTowerSfxNextAt = new Float64Array(CLOCK_TOWER_SLOT_SPECS.length);
  private lastClockTowerSfxAt = -1e9;
  private clockTowerSyncT = 0;
  private clockTowerLastX = NaN;
  private clockTowerLastZ = NaN;
  private clockTowerLastDim = -1;
  private clockTowerLastAnchorSig = -1;
  private clockTowerArrivalX = 0;
  private clockTowerArrivalY = 64;
  private clockTowerArrivalZ = 0;
  private readonly ctCandX = new Int32Array(CLOCK_TOWER_MAX_CANDIDATES);
  private readonly ctCandY = new Int32Array(CLOCK_TOWER_MAX_CANDIDATES);
  private readonly ctCandZ = new Int32Array(CLOCK_TOWER_MAX_CANDIDATES);
  private readonly ctCandSurf = new Uint16Array(CLOCK_TOWER_MAX_CANDIDATES);
  private readonly ctCandSlope = new Uint8Array(CLOCK_TOWER_MAX_CANDIDATES);
  private readonly ctCandFlat2 = new Uint8Array(CLOCK_TOWER_MAX_CANDIDATES);
  private warMonumentsView: WarMonumentsView;
  private readonly warMonumentEntryPool: MutableWarMonumentEntry[] = WAR_MONUMENT_SLOT_SPECS.map(
    ([id, kind, baseHonored], slotIdx) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, honored: baseHonored, snapActive: undefined, baseHonored, slotIdx,
    }),
  );
  private readonly warMonumentEntries: MutableWarMonumentEntry[] = [];
  private readonly warMonumentPlayerPos = new THREE.Vector3();
  private readonly warMonumentHonorState = new Uint8Array(WAR_MONUMENT_SLOT_SPECS.length);
  private readonly warMonumentSfxNextAt = new Float64Array(WAR_MONUMENT_SLOT_SPECS.length);
  private lastWarMonumentSfxAt = -1e9;
  private warMonumentSyncT = 0;
  private warMonumentLastX = NaN;
  private warMonumentLastZ = NaN;
  private warMonumentLastDim = -1;
  private warMonumentLastAnchorSig = -1;
  private warMonumentArrivalX = 0;
  private warMonumentArrivalY = 64;
  private warMonumentArrivalZ = 0;
  private readonly wmCandX = new Int32Array(WAR_MONUMENT_MAX_CANDIDATES);
  private readonly wmCandY = new Int32Array(WAR_MONUMENT_MAX_CANDIDATES);
  private readonly wmCandZ = new Int32Array(WAR_MONUMENT_MAX_CANDIDATES);
  private readonly wmCandSurf = new Uint16Array(WAR_MONUMENT_MAX_CANDIDATES);
  private readonly wmCandSlope = new Uint8Array(WAR_MONUMENT_MAX_CANDIDATES);
  private readonly wmCandFlat2 = new Uint8Array(WAR_MONUMENT_MAX_CANDIDATES);
  private sanctuaryPavilionsView: SanctuaryPavilionsView;
  private readonly sanctuaryPavilionEntryPool: MutableSanctuaryPavilionEntry[] = SANCTUARY_PAVILION_SLOT_SPECS.map(
    ([id, kind, baseWarmed], slotIdx) => ({
      id, kind, x: 0, y: 0, z: 0, yaw: 0, scale: 1, warmed: baseWarmed, snapActive: undefined, baseWarmed, slotIdx,
    }),
  );
  private readonly sanctuaryPavilionEntries: MutableSanctuaryPavilionEntry[] = [];
  private readonly sanctuaryPavilionPlayerPos = new THREE.Vector3();
  private readonly sanctuaryPavilionWarmState = new Uint8Array(SANCTUARY_PAVILION_SLOT_SPECS.length);
  private readonly sanctuaryPavilionSfxNextAt = new Float64Array(SANCTUARY_PAVILION_SLOT_SPECS.length);
  private lastSanctuaryPavilionSfxAt = -1e9;
  private sanctuaryPavilionSyncT = 0;
  private sanctuaryPavilionLastX = NaN;
  private sanctuaryPavilionLastZ = NaN;
  private sanctuaryPavilionLastDim = -1;
  private sanctuaryPavilionLastAnchorSig = -1;
  private sanctuaryPavilionArrivalX = 0;
  private sanctuaryPavilionArrivalY = 64;
  private sanctuaryPavilionArrivalZ = 0;
  private readonly spCandX = new Int32Array(SANCTUARY_PAVILION_MAX_CANDIDATES);
  private readonly spCandY = new Int32Array(SANCTUARY_PAVILION_MAX_CANDIDATES);
  private readonly spCandZ = new Int32Array(SANCTUARY_PAVILION_MAX_CANDIDATES);
  private readonly spCandSurf = new Uint16Array(SANCTUARY_PAVILION_MAX_CANDIDATES);
  private readonly spCandSlope = new Uint8Array(SANCTUARY_PAVILION_MAX_CANDIDATES);
  private readonly spCandFlat2 = new Uint8Array(SANCTUARY_PAVILION_MAX_CANDIDATES);
  private readonly weatherAnchorPool: WaystoneAnchor[] = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0, kind: 'waystone' as const }));
  private readonly weatherAnchors: WaystoneAnchor[] = [];
  resCharge = 0; concerto = 0;
  activeSkill = ''; activeSkillCount = 0; activeSkillCd = 0;
  awakening: { act: number; done: number; total: number; next: string } | null = null;
  private hiddenBossIds = new Set<number>(); private mswPhase = 1; private tmpPhase = 1; private solPhase = 1; private frsPhase = 1; private vdbPhase = 1;
  private hudHiddenByCine = false;
  private dmFlashT = 0;
  private dmFlashCol = 0xffffff;
  private ziplinePosts: ZiplinePost[] = [];
  private zipRide: ZiplineRide | null = null;
  readonly ents: EntityStore;
  readonly cutscene: CutsceneDirector;
  /** The mirrors of step 5 state (docs/rpg/DESIGN.md 0.7). */
  readonly rpg = new RpgMirror();
  readonly icons: Icons; readonly models: ItemModels; readonly hud: PlayHud; readonly win: PlayWindows; readonly menu: GameMenu;
  /** The kit's root and what is mounted on it (docs/ui/WIRING.md 1). */
  readonly host: PlayHost;
  readonly quests: QuestView;
  time = 0; ready = false; paused = false;
  prof = { world: 0, tick: 0, render: 0 };
  private last = performance.now(); private acc = 0; private raf = 0;
  /** The host has welcomed this client: there is a world to load. */
  private joined = false; private everReady = false;
  /** A frame whose step is still on its way; the frames that start meanwhile do nothing. */
  private busy: Promise<void> | null = null;
  private nTicks = 0; private tickMs = 0; private frameN = 0;
  /** The clock the host's tick is estimated against and round trips are timed with: wall time less the time this client
   *  stood still (paused, or with no frame for longer than a frame may count), since a host it steps stood still with it. */
  private heldMs = 0; private pausedAt = 0;
  /** A host on its own clock in this browser (the solo worker) was told to stand still. */
  private hostPaused = false;
  /** When a script last ran a frame, and the timer that looks, once it has stopped, whether a hidden tab should stand still. */
  private drivenAt = -Infinity; private driveT: ReturnType<typeof setTimeout> | null = null;
  private env: Env = { time: 0, dim: 0, fogTint: [1, 1, 1], haze: 0, cave: 0, underwater: false, moonTint: null, moonPhase: 0, darkness: 0 };
  private loading: LoadingView; private loadMsg = tx('realm:raising');
  private handKey = '?'; private handGroup = new THREE.Group(); private leftHandGroup = new THREE.Group(); private handLight = new THREE.Vector4(1, 0, 0, 0);
  private armGeo: THREE.BufferGeometry; private gripGeo: THREE.BufferGeometry; private leftArmGeo: THREE.BufferGeometry;
  private armMesh: THREE.Mesh; private leftArmMesh: THREE.Mesh; private itemMesh: THREE.Mesh;
  private gauntletMesh: THREE.Mesh; private gauntletTrimMesh: THREE.Mesh; private gauntletKey = '?';
  private handAnim = new HandAnimator();
  private seenDims = new Set<number>([0]); private pendingRealmCine: number = 0;
  private stepN = 0; private flapN = 0; private wakeT = 0; private ghostT = 0; private wasWet = false; private wasUnder = false; private wasLava = false; private splashCd = 0;
  private portalT = 0; private portalArmed = true; private portalA = 0; private portalGold = false;
  private v = new THREE.Vector3();
  private vfxPos = new THREE.Vector3();
  private vfxDir = new THREE.Vector3();
  private castAuraPos = new THREE.Vector3();
  private castChargeT = 0;
  private lastHitPos = new THREE.Vector3();
  private lastHitAt = -1e9;
  private lastSlamPos = new THREE.Vector3();
  private lastSlamAt = -1e9;
  private wasInUpdraft = false; private updraftSfxCd = 0;
  private lastLightningCount = 0; private lastLightningFlash = 0; private thunderSfxCd = 0;
  private lastLegendDropAt = -1e9;
  private lastVictoryFanfareAt = -1e9;
  private lastWaystoneWarpAt = -1e9;
  private wingFlapCd = 0; private wasGliding: 0 | 1 | 2 = 0;
  private mountGallopCd = 0;
  private lastEchoKey: string | null = null; private echoInitSynced = false; private wasEchoStriking = false; private lastEchoSummonAt = -1e9;
  private bossStartAt = new Map<string, number>();
  private bossKillCount = new Map<string, number>();
  private lastBossVictoryAt = new Map<string, number>();
  private domainBossPos = new Map<string, [number, number, number]>();
  private lastPlayerLevel = 0;
  private lastMasteryBurstAt = -1e9;
  private trialActive = false; private trialWave = 0; private lastTrialHornAt = -1e9;
  private trialStartAt = -1;
  private lastTrialVictoryAt = -1e9;
  worldEventPos: { x: number; z: number; dim: number } | null = null;
  private batchHasLevelUp = false;
  private batchTrialGrade: TrialGrade | null = null;
  private batchTrialSub = '';
  private hudOn = true;
  private npcPromptT = 0; private npcPrompt: string | null = null; private npcMob: MobView | null = null;
  /** Date.now() of the last successful save (0 = not yet). */
  lastSave = 0; private saveFailT = -1e9; private noSaveWarned = false;
  private saveWaiters: (() => void)[] = [];
  private cmdId = 0; private cmds = new Map<number, (text: string) => void>();
  // movement: the last teleport applied, the `ready` said for it, and what the last movement message told of jumps
  private tpId = 0; private readySent = -1; private moveT = 0;
  private mv: MoveState = { tp: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, flags: 0 };
  private moveMark = 0; private jumpsSeen = 0; private jumpsSent = 0;
  private boot = 0;

  // ---- mirrors: the shared world state as the host last told it, and the local player's as the inventory client holds it ----
  flags = new Set<string>();
  /** Days; advanced here between two `time` messages. */
  clock = 0.06;
  /** Index of the guide step the world has reached. */
  quest = 0;
  /** The world event as the HUD shows it: which is running, kills, goal. */
  event: EventWire = { a: null, k: 0, g: 0 };
  dim = 0;
  /** Where the player starts without a bed, as x and z. */
  worldSpawn: [number, number] = [0, 0];
  seed = 0; seedText = ''; worldName = '';
  /** The world's generator version: which structures its ground has (core/constants.ts GEN). */
  gen = 1;
  /** This client's slot on the host. */
  slot = 0;
  get inv(): Inventory { return this.invc.inv; }
  get stats(): PlayerStats { return this.invc.stats; }
  get creative(): boolean { return this.invc.modes.creative; }
  get spawn(): [number, number, number] | null { return this.invc.bed; }
  /** Recall stone cooldown in seconds; the HUD shades the stone's slot with it. */
  get recallT(): number { return this.invc.recallT; }
  get feeder(): boolean { return this.invc.feeder; }
  /** Last death as [dimension, x, y, z], shown on the compass until the player walks back to it. */
  get deathAt(): [number, number, number, number] | null { return this.invc.deathAt; }
  /** What the open shop bought from the player and still offers back, oldest first. */
  get sold(): readonly { id: number; it: Item; price: number }[] { return this.invc.sold; }
  /** Who else is here, what was said, where they pointed. */
  get social(): Social { return this.hud.social; }
  /** The townsperson, or a fire, that a shop window opens for. */
  npc(key: string): NpcDef | undefined { return key === 'fire' ? FIRE_SHOP : NPCS.find((q) => q.key === key); }

  constructor(canvas: HTMLCanvasElement, readonly cfg: GameConfig) {
    const s = this.session = cfg.session;
    const g = this;
    this.gfx = new Gfx(canvas);
    this.icons = new Icons(this.gfx.atlas); this.models = new ItemModels(this.gfx.atlas, this.icons);
    this.domainShift = new DomainShift(this.gfx.scene);
    this.moonswordView = new MoonswordView(this.gfx.scene);
    this.tempestView = new TempestView(this.gfx.scene);
    this.solarView = new SolarView(this.gfx.scene);
    this.frostView = new FrostView(this.gfx.scene);
    this.voidView = new VoidView(this.gfx.scene);
    this.combatJuice = new CombatJuice(this.gfx.scene);
    this.combatVfx = new CombatVfxPool(this.gfx.scene);
    this.castAuraView = new CastAuraView(this.gfx.scene);
    this.temperAura = new TemperAuraView();
    this.offhandView = new OffhandView();
    this.ambientFx = new AmbientFxView(this.gfx.scene);
    this.ultView = new UltView(this.gfx.scene);
    this.mountView = new MountView(this.gfx.scene);
    this.echoView = new EchoView(this.gfx.scene);
    this.ziplineView = new ZiplineView(this.gfx.scene);
    this.starfallView = new StarfallView(this.gfx.scene);
    this.slashArcs = new SlashArcs(this.gfx.scene);
    this.artView = new ArtVfxView(this.gfx.scene);
    this.beamView = new BeamView(this.gfx.scene);
    this.trialView = new TrialView(this.gfx.scene);
    this.eventSkyView = new EventSkyView(this.gfx.scene);
    this.portalView = new PortalView(this.gfx.scene);
    this.skyShrineView = new SkyShrineView(this.gfx.scene);
    this.monolithView = new MonolithView(this.gfx.scene);
    this.weatherView = new WeatherView(this.gfx.scene);
    this.celestialView = new CelestialView(this.gfx.scene);
    this.bossHazardView = new BossHazardView(this.gfx.scene);
    this.bossAscensionVfx = new BossAscensionVfxView(this.gfx.scene);
    this.combatFinishers = new CombatFinisherVfxView(this.gfx.scene);
    this.mobilityVfx = new MobilityVfxView(this.gfx.scene);
    this.spellCircles = new SpellCircleVfxView(this.gfx.scene);
    this.weaponInfusions = new WeaponInfusionVfxView(this.gfx.scene);
    this.handWeaponInfusion = new WeaponInfusionVfxView(this.gfx.handScene);
    this.echoResonance = new EchoResonanceVfxView(this.gfx.scene);
    this.impactCraters = new ImpactCraterVfxView(this.gfx.scene);
    this.orbitalBeamVfx = new OrbitalBeamVfxView(this.gfx.scene);
    this.orbitalBeamVfx.group.visible = false;
    this.domainNovaVfx = new DomainNovaVfxView(this.gfx.scene);
    this.domainNovaVfx.group.visible = false;
    this.guardianShieldVfx = new GuardianShieldVfxView(this.gfx.scene);
    this.guardianShieldVfx.group.visible = false;
    this.arcTetherVfx = new ArcTetherVfxView(this.gfx.scene);
    this.arcTetherVfx.group.visible = false;
    this.spiritArsenalVfx = new SpiritArsenalVfxView(this.gfx.scene);
    this.spiritArsenalVfx.group.visible = false;
    this.bladeWaveVfxView = new BladeWaveVfxView(this.gfx.scene);
    this.bladeWaveVfxView.group.visible = false;
    this.celestialSummonVfx = new CelestialSummonVfxView(this.gfx.scene);
    this.celestialSummonVfx.group.visible = false;
    this.sigilFieldVfx = new SigilFieldVfxView(this.gfx.scene);
    this.sigilFieldVfx.group.visible = false;
    this.meteorBarrageVfx = new MeteorBarrageVfxView(this.gfx.scene);
    this.meteorBarrageVfx.group.visible = false;
    this.riftTearVfx = new RiftTearVfxView(this.gfx.scene);
    this.riftTearVfx.group.visible = false;
    this.parryBurstVfx = new ParryBurstVfxView(this.gfx.scene);
    this.parryBurstVfx.group.visible = false;
    this.astralChainVfx = new AstralChainVfxView(this.gfx.scene);
    this.astralChainVfx.group.visible = false;
    this.executionBurstVfx = new ExecutionBurstVfxView(this.gfx.scene);
    this.executionBurstVfx.group.visible = false;
    this.resonancePulseVfx = new ResonancePulseVfxView(this.gfx.scene);
    this.resonancePulseVfx.group.visible = false;
    this.phantomSlashVfx = new PhantomSlashVfxView(this.gfx.scene);
    this.phantomSlashVfx.group.visible = false;
    this.statusAuras = new StatusAuraVfxView(this.gfx.scene);
    this.photoPresetActive = this.lastPhotoState.preset !== 'dawn_crest';
    this.photoFovActive = this.lastPhotoState.fov !== 62;
    this.pedestals = new PedestalView(this.models);
    this.stationView = new StationView(this.gfx.scene);
    this.altarView = new AltarView(this.gfx.scene);
    this.lootBeams = new LootBeamView(this.gfx.scene); this.chestView = new ChestView(this.gfx.scene); this.floraView = new FloraView(this.gfx.scene); this.landmarkPropsView = new LandmarkPropsView(this.gfx.scene); this.liquidVfxView = new LiquidVfxView(this.gfx.scene); this.oreVeinView = new OreVeinView(this.gfx.scene); this.ambientWorldView = new AmbientWorldView(this.gfx.scene); this.arenaPropsView = new ArenaPropsView(this.gfx.scene); this.townAccentsView = new TownAccentsView(this.gfx.scene); this.dungeonPropsView = new DungeonPropsView(this.gfx.scene); this.wayfarerStructures = new WayfarerStructuresView(this.gfx.scene); this.portalGateways = new PortalGatewaysView(this.gfx.scene); this.shrineMonuments = new ShrineMonumentsView(this.gfx.scene); this.ritualBanners = new RitualBannersView(this.gfx.scene); this.guardianStatues = new GuardianStatuesView(this.gfx.scene); this.awakeningOrbs = new AwakeningOrbsView(this.gfx.scene); this.townMarket = new TownMarketView(this.gfx.scene, { maxStalls: 8 }); this.biomeRuins = new BiomeRuinsView(this.gfx.scene, { maxRuins: 16 }); this.dungeonTraps = new DungeonTrapsView(this.gfx.scene, { maxTraps: 16 }); this.treasureChestsView = new TreasureChestsView({ maxChests: 16 }); this.gfx.scene.add(this.treasureChestsView.group); this.treasureChestsView.group.visible = false; this.campShrinesView = new CampShrinesView({ maxShrines: 16 }); this.gfx.scene.add(this.campShrinesView.group); this.campShrinesView.group.visible = false; this.guildWorkshopsView = new GuildWorkshopsView({ maxWorkshops: 8 }); this.gfx.scene.add(this.guildWorkshopsView.group); this.guildWorkshopsView.group.visible = false; this.trophyMonumentsView = new TrophyMonumentsView({ maxMonuments: 8 }); this.gfx.scene.add(this.trophyMonumentsView.group); this.trophyMonumentsView.group.visible = false; this.waybeaconsView = new WaybeaconsView({ maxBeacons: 8 }); this.gfx.scene.add(this.waybeaconsView.group); this.waybeaconsView.group.visible = false; this.skyDocksView = new SkyDocksView(this.gfx.scene, { maxSlots: 8 }); this.skyDocksView.group.visible = false; this.citadelRelicsView = new CitadelRelicsView(this.gfx.scene, { maxSlots: 8 }); this.citadelRelicsView.group.visible = false; this.sanctuaryBridgesView = new SanctuaryBridgesView(this.gfx.scene, { maxSlots: 8 }); this.sanctuaryBridgesView.group.visible = false; this.astralObservatoriesView = new AstralObservatoriesView(this.gfx.scene, { maxSlots: 8 }); this.astralObservatoriesView.group.visible = false; this.citadelGatesView = new CitadelGatesView(this.gfx.scene, { maxSlots: 8 }); this.citadelGatesView.group.visible = false; this.sanctuaryFountainsView = new SanctuaryFountainsView(this.gfx.scene, { maxSlots: 8 }); this.sanctuaryFountainsView.group.visible = false; this.clockTowersView = new ClockTowersView(this.gfx.scene, { maxSlots: 8 }); this.clockTowersView.group.visible = false; this.warMonumentsView = new WarMonumentsView(this.gfx.scene, { maxSlots: 8 }); this.warMonumentsView.group.visible = false; this.sanctuaryPavilionsView = new SanctuaryPavilionsView(this.gfx.scene, { maxSlots: 8 }); this.sanctuaryPavilionsView.group.visible = false;
    this.trophyGallery = new BossTrophyGallery(this.gfx.scene);
    this.reliquaryGallery = new ReliquaryGalleryView(this.gfx.scene);
    this.pool = cfg.pool;
    // seed and dimension come with the welcome; nothing is generated before it
    this.world = new World(this.pool, this.gfx.materials, 0, 0);
    this.climate = new Climate(0);
    this.world.vox.attach(s);
    this.invc = new InvClient(s, () => this.flags);
    this.invc.asks = () => this.rpg.asks;
    this.gfx.scene.add(this.world.group, this.boxes.mesh, this.particles.mesh, this.slash.group, this.grappleView.group, this.afterimages.group, this.beacons.group, this.haloView.group, this.npcEmotes.group, this.deathFx.group, this.pedestals.group);
    this.gfx.shadowCasters = this.world.group;
    this.gfx.boxCaster = this.boxes;
    this.input = new Input(canvas);
    this.interact = new Interact(this.gfx.scene, this.world, this.player);
    this.ents = new EntityStore(this, this.models); this.ents.connect(s);
    this.rpg.connect(s); this.ents.onGone = (id) => this.rpg.forget(id);
    this.gfx.scene.add(this.ents.mobRender.shadows.mesh, this.ents.dropRender.group, this.ents.playerRender.group);
    // the route of every key goes in ahead of Input's own listener
    this.host = makeHost({ small: tx('ui.core:small'), icons: iconSource(this.icons, this.gfx.atlas) });
    if (cfg.det) this.host.root.clock = () => this.time;
    this.host.onCue = (c) => { if (c === 'refuse') this.audio.play('error', 0.4); else if (c === 'press' || c === 'tab' || c === 'page') this.audio.play('click', c === 'press' ? 0.5 : 0.4); };
    this.hud = new PlayHud(this, this.host); this.win = new PlayWindows(this.host, this); this.menu = createGameMenu(this);
    installKeys(this.host, {
      get ready() { return g.ready; }, get menu() { return g.menu; }, get stats() { return g.stats; }, get input() { return g.input; }, get win() { return g.win; },
      chatOpen: () => this.hud.chat.isOpen, openChat: (p) => this.hud.chat.open(p), roster: (on) => this.hud.roster.show(on), ping: () => this.hud.ping(),
      toggleHud: () => { this.hudOn = !this.hudOn; if (!this.hudHiddenByCine) this.hud.setVisible(this.hudOn); }, toggleDebug: () => this.debug.toggle(),
    });
    // a window up frees the pointer; the last one down asks for it back. A refused lock leaves the game running unlocked,
    // and the tick says "Click to take control" until a press on the world takes it
    installReadout(this.host, { play: () => this.ready, chat: () => this.hud.chat.isOpen, title: () => false });
    this.host.onModal((on) => { this.input.uiMode = on; if (on) this.input.unlock(); else if (!this.stats.dead && !this.menu.open) void this.input.lock(); });
    this.debug = debugPlate();
    this.quests = new QuestView(this);
    this.cutscene = new CutsceneDirector({
      gfx: this.gfx, audio: this.audio, particles: this.particles, slash: this.slash,
      banner: (title, sub, color) => this.hud.showBanner(title, sub, color),
      bossPos: (bossKey) => {
        const b = this.ents.boss();
        return b && b.def.key === bossKey ? { x: b.x, y: b.y, z: b.z, h: b.h } : null;
      },
    });
    this.fx = new FxPlay({
      audio: this.audio, particles: this.particles, hud: this.hud, player: this.player, world: this.world, ents: this.ents,
      gfx: this.gfx,
      onHit: (crit) => this.onHit(crit),
      onParry: (x, y, z) => {
        this.audio.play('parry_clash', 0.9, 1.0, [x, y, z]);
        this.hud.combatCallout('parry');
        this.recordTelemetryEvent('parry');
        this.combatJuice.spawnParryClash(x, y, z, 0xffd252);
        this.combatJuice.triggerHitStop(48);
        this.combatJuice.triggerCamPunch(0.45, 0, 0.28, -3.0);
        this.offhandView.triggerParryWard(true);
        this.deflectK = 1;
        const p = this.player, nx = p.x - x, ny = p.y + p.eye - y, nz = p.z - z;
        if (nx * nx + ny * ny + nz * nz > 0.04) this.vfxDir.set(nx, ny, nz);
        else p.dir(this.vfxDir);
        this.combatVfx.spawnParryClash(this.vfxPos.set(x, y, z), this.vfxDir, 0xffd252);
        if (!this.batchHadRiposte) {
          const fxDist = Math.hypot(x - p.x, z - p.z);
          if (fxDist < 3.2) {
            const dir = p.dir(this.v);
            this.triggerCombatFinisher(
              'parry_clash',
              p.x + dir.x * 1.15,
              p.y + p.eye - 0.18 + dir.y * 0.75,
              p.z + dir.z * 1.15,
              p.yaw,
              1.35,
              0xffd252,
            );
          } else {
            this.triggerCombatFinisher('parry_clash', x, y, z, undefined, 1.35, 0xffd252);
          }
        }
        this.weaponInfusionSwingK = 1.0;
        this.triggerPlayerShieldRipple(x - p.x, Math.max(0.18, y - (p.y + 1.0)), z - p.z, 1.0, true);
        const parryBurstKind = this.resolvePlayerParryBurstKind(this.inv.held()?.k ?? '');
        const pbDist = Math.hypot(x - p.x, z - p.z);
        if (pbDist < 3.2) {
          const dir = p.dir(this.v);
          this.triggerParryBurst(
            parryBurstKind,
            p.x + dir.x * 1.15,
            Math.max(p.y + 1.25, p.y + p.eye - 0.18 + dir.y * 0.55),
            p.z + dir.z * 1.15,
            -dir.x,
            -dir.y * 0.22,
            -dir.z,
            p.yaw + Math.PI,
            0.0,
            1.18,
            1.6,
            undefined,
            undefined,
            p.y,
            0.08,
          );
        } else {
          this.triggerParryBurst(
            parryBurstKind,
            x,
            Math.max(y, p.y + 1.25),
            z,
            this.vfxDir.x,
            this.vfxDir.y * 0.25,
            this.vfxDir.z,
            p.yaw + Math.PI,
            0.0,
            1.18,
            1.6,
            undefined,
            undefined,
            undefined,
            0.08,
          );
        }
        const parryEcho = this.resolvePlayerEchoResonanceKind('solar_flare_echo');
        this.triggerEchoResonance(parryEcho, x, y, z, p.yaw, 1.05, 2.2, undefined, false, 1.1);
        const parryTargetMob = this.findNearestCombatMob(x, z, 6.5, -1);
        const parryChainX = parryTargetMob ? parryTargetMob.x : x;
        const parryChainY = parryTargetMob ? parryTargetMob.y : y;
        const parryChainZ = parryTargetMob ? parryTargetMob.z : z;
        const parryChainKind = this.resolvePlayerAstralChainKind(this.inv.held()?.k ?? '');
        const parryChainYaw = Math.atan2(p.x - parryChainX, p.z - parryChainZ);
        this.triggerAstralChain(
          parryChainKind,
          parryChainX,
          parryChainY,
          parryChainZ,
          parryChainYaw,
          parryTargetMob?.def.boss ? 2.8 : 2.15,
          parryTargetMob?.def.boss ? 1.18 : 0.96,
          4.2,
          undefined,
          undefined,
          0.65,
        );
        const parryPulseKind = this.resolvePlayerResonancePulseKind(this.inv.held()?.k ?? '');
        this.triggerResonancePulse(
          parryPulseKind,
          x,
          y,
          z,
          p.yaw + Math.PI,
          1.04,
          7.6,
          2.45,
          undefined,
          undefined,
          0.55,
        );
        const parrySlashKind = this.resolvePlayerPhantomSlashKind(this.inv.held()?.k ?? '');
        const parrySlashX = parryTargetMob ? parryTargetMob.x : x;
        const parrySlashY = parryTargetMob ? parryTargetMob.y : y;
        const parrySlashZ = parryTargetMob ? parryTargetMob.z : z;
        const parrySlashYaw = Math.atan2(p.x - parrySlashX, p.z - parrySlashZ);
        this.triggerPhantomSlash(
          parrySlashKind,
          parrySlashX,
          parrySlashY,
          parrySlashZ,
          parrySlashYaw,
          1.04,
          7.2,
          2.45,
          undefined,
          undefined,
          undefined,
          0.48,
        );
        this.severBossArcTethers();
      },
      onBossSummon: (mobIdx, x, y, z) => this.onBossSummon(mobIdx, x, y, z),
      onBossDeath: (mobIdx, x, y, z) => this.onBossDeath(mobIdx, x, y, z),
      onBossPhase: (mobIdx, x, y, z) => this.onBossPhase(mobIdx, x, y, z),
      onDomain: (domainId, x, y, z, yaw, dur) => {
        if (domainId > 0) {
          this.domainShift.trigger({ x, y, z }, yaw, 'd' + domainId + '_' + Math.round(this.time * 10), this.domAudio(), dur, domainId === 5 ? 5 : domainId === 4 ? 4 : domainId === 3 ? 3 : domainId === 2 ? 2 : 1);
          this.dmFlashT = 0.55;
          this.dmFlashCol = domainId === 5 ? 0xa64dff : domainId === 4 ? 0x66e8ff : domainId === 3 ? 0xffbf33 : domainId === 2 ? 0x55e8ff : 0xdd55cc;
          const domCircle: SpellCircleKind = domainId === 3 ? 'solar_sanctum' : domainId === 4 ? 'frost_domain' : domainId === 2 ? 'storm_conduit' : 'eclipse_rift_seal';
          this.spawnSpellCircle(domCircle, x, y, z, 4.6, 4.8, yaw, 1.0);
          const domNova: DomainNovaKind = domainId === 3 ? 'solar_corona_nova' : domainId === 4 ? 'glacial_absolute_zero' : domainId === 2 ? 'tempest_maelstrom_surge' : 'nightlord_eclipse_domain';
          this.triggerDomainNova(domNova, x, y, z, 4.5, 4.6, yaw, this.dmFlashCol, false, 1.0);
          const domSummon = this.resolveDomainCelestialSummonKind(domainId);
          this.triggerCelestialSummon(domSummon, x, y, z, Math.sin(yaw), Math.cos(yaw), yaw, 1.35, 4.4, this.dmFlashCol, false, 1.2);
          const domSigil = this.resolveDomainSigilFieldKind(domainId);
          this.triggerSigilField(domSigil, x, y, z, 4.2, 6.8, yaw, 1.18, this.dmFlashCol, false, 1.5);
          const domMeteor = this.resolveDomainMeteorBarrageKind(domainId);
          this.triggerMeteorBarrage(domMeteor, x, y, z, yaw, 1.32, 2.55, this.dmFlashCol, false, 0.8);
          const domRift = this.resolveDomainRiftTearKind(domainId);
          this.triggerRiftTear(domRift, x, y + 1.65, z, Math.sin(yaw), 0, Math.cos(yaw), yaw, 2.6, 1.45, 3.1, domainId === 1 || domainId === 5 ? 1.18 : undefined, this.dmFlashCol, undefined, 0.5);
          const domChain = this.resolveDomainAstralChainKind(domainId);
          this.triggerAstralChain(domChain, x, y, z, yaw, 3.2, 1.32, 5.4, undefined, undefined, 1.2);
          const domExec = this.resolveDomainExecutionBurstKind(domainId);
          this.triggerExecutionBurst(domExec, x, y, z, yaw, 1.52, 3.35, undefined, undefined, undefined, 1.0);
          const domPulse = this.resolveDomainResonancePulseKind(domainId);
          this.triggerResonancePulse(domPulse, x, y, z, yaw, 1.42, 11.2, 3.2, undefined, undefined, 0.9);
          const domSlash = this.resolveDomainPhantomSlashKind(domainId);
          this.triggerPhantomSlash(
            domSlash,
            x,
            y,
            z,
            yaw,
            1.44,
            10.4,
            3.15,
            domainId === 1 || domainId === 5 ? 0.34 : undefined,
            this.dmFlashCol,
            undefined,
            0.85,
          );
          const domWave: BladeWaveKind = domainId === 3 ? 'solar_dawn_wave' : domainId === 4 ? 'glacial_moonlight_arc' : domainId === 2 ? 'tempest_gale_crescent' : 'nightlord_destined_cleave';
          const p = this.player;
          this.triggerBossBladeWave(undefined, x, y, z, 3.0, yaw, p.ex, p.ey - 0.35, p.ez, {
            kind: domWave,
            scale: 1.55,
            speed: 15.0,
            duration: 1.65,
            roll: domainId === 1 || domainId === 5 ? 1.28 : 0.0,
            colorHex: this.dmFlashCol,
            cooldown: 0,
          });
        } else this.domainShift.endDomain(this.domAudio());
      },
      onPedestal: (x, y, z, k) => { this.pedestals.set(this.dim, x, y, z, k); },
      onMoonsword: (mobId, phase, atkState, x, y, z, yaw, hp, maxHp) => { const was = this.moonswordView.active; const prevPhase = this.mswPhase; this.mswPhase = mobId > 0 ? phase : 1; this.moonswordView.sync(mobId > 0, mobId, phase, atkState, x, y, z, yaw, hp, maxHp); this.mswAtk = this.onDomainBossAttack('void_rift', this.mswAtk, mobId, atkState, x, y, z, yaw, 0xdd55cc, 'b_eclipse'); this.onDomainBossSync('b_eclipse', was, mobId, prevPhase, phase, x, y, z, 0xdd55cc, 0xffd27a); },
      onTempest: (mobId, phase, atkState, x, y, z, yaw, hp, maxHp) => { const was = this.tempestView.active; const prevPhase = this.tmpPhase; this.tmpPhase = mobId > 0 ? phase : 1; this.tempestView.sync(mobId > 0, mobId, phase, atkState, x, y, z, yaw, hp, maxHp); this.tmpAtk = this.onDomainBossAttack('lance_grid', this.tmpAtk, mobId, atkState, x, y, z, yaw, 0x55e8ff, 'b_tempest'); this.onDomainBossSync('b_tempest', was, mobId, prevPhase, phase, x, y, z, 0x55e8ff, 0xfff0a0); },
      onSolar: (mobId, phase, atkState, x, y, z, yaw, hp, maxHp) => { const was = this.solarView.active; const prevPhase = this.solPhase; this.solPhase = mobId > 0 ? phase : 1; this.solarView.sync(mobId > 0, mobId, phase, atkState, x, y, z, yaw, hp, maxHp); this.solAtk = this.onDomainBossAttack('judgement_pillar', this.solAtk, mobId, atkState, x, y, z, yaw, 0xffbf33, 'b_ignis'); this.onDomainBossSync('b_ignis', was, mobId, prevPhase, phase, x, y, z, 0xffbf33, 0xff5a22); },
      onFrost: (mobId, phase, atkState, x, y, z, yaw, hp, maxHp) => { const was = this.frostView.active; const prevPhase = this.frsPhase; this.frsPhase = mobId > 0 ? phase : 1; this.frostView.sync(mobId > 0, mobId, phase, atkState, x, y, z, yaw, hp, maxHp); this.frsAtk = this.onDomainBossAttack('lance_grid', this.frsAtk, mobId, atkState, x, y, z, yaw, 0x66e8ff, 'b_glacies'); this.onDomainBossSync('b_glacies', was, mobId, prevPhase, phase, x, y, z, 0x66e8ff, 0xc8f4ff); },
      onVoid: (mobId, phase, atkState, x, y, z, yaw, hp, maxHp) => { const was = this.voidView.active; const prevPhase = this.vdbPhase; this.vdbPhase = mobId > 0 ? phase : 1; this.voidView.sync(mobId > 0, mobId, phase, atkState, x, y, z, yaw, hp, maxHp); this.vdbAtk = this.onDomainBossAttack('void_rift', this.vdbAtk, mobId, atkState, x, y, z, yaw, 0xa64dff, 'b_void'); this.onDomainBossSync('b_void', was, mobId, prevPhase, phase, x, y, z, 0xa64dff, 0xff62d8); },
      onUlt: (kind, x, y, z, dx, dz, color, slot) => {
        const k = Math.max(0, Math.min(3, kind)) as UltKind;
        const isLocal = slot === undefined ? true : slot === this.slot;
        this.ultView.trigger(k, x, y, z, dx, dz, color, isLocal);
        if (isLocal) this.castChargeT = 0;
        const castEl = this.resolveUltCastElement(k, isLocal);
        this.castAuraView.triggerRelease(this.castAuraPos.set(x, y, z), castEl);
        const ultCircle = this.resolveUltSpellCircle(k, castEl);
        const ultYaw = dx * dx + dz * dz > 1e-4 ? Math.atan2(dx, dz) : this.player.yaw;
        this.spawnSpellCircle(ultCircle, x, isLocal ? this.player.y : y, z, 3.3, 4.0, ultYaw, 1.0);
        const ultEcho = this.resolveCastElementEchoKind(castEl);
        this.triggerEchoResonance(ultEcho, x, isLocal ? this.player.y : y, z, ultYaw, 1.35, 3.0, color > 0 ? color : undefined, false, 0.75);
        const ultCrater = this.resolveCastElementCraterKind(castEl);
        this.triggerImpactCrater(ultCrater, x, isLocal ? this.player.y : y, z, 3.1, ultYaw, 3.6, color > 0 ? color : undefined, false, 0.45);
        const ultBeam = this.resolveCastElementOrbitalBeamKind(castEl);
        const ultHasDir = dx * dx + dz * dz > 1e-4;
        const ultBx = ultHasDir ? x + dx * 2.2 : x;
        const ultBz = ultHasDir ? z + dz * 2.2 : z;
        this.triggerOrbitalBeam(ultBeam, ultBx, isLocal ? this.player.y : y, ultBz, 2.2, 9.4, 3.3, ultYaw, color > 0 ? color : undefined, false, 0.4);
        const ultNova = this.resolveUltDomainNovaKind(k, castEl, isLocal);
        this.triggerDomainNova(ultNova, x, isLocal ? this.player.y : y, z, 3.3, 4.0, ultYaw, color > 0 ? color : undefined, false, 0.75);
        const ultSummon = this.resolveUltCelestialSummonKind(k, castEl, isLocal);
        this.triggerCelestialSummon(ultSummon, x, isLocal ? this.player.y : y, z, dx, dz, this.player.yaw + Math.PI, 1.12, 4.0, color > 0 ? color : undefined, false, 1.0);
        const ultSigil = this.resolveUltSigilFieldKind(k, castEl, isLocal);
        this.triggerSigilField(ultSigil, x, isLocal ? this.player.y : y, z, 3.2, 6.2, ultYaw, 1.05, color > 0 ? color : undefined, false, 1.4);
        const ultMeteor = this.resolveUltMeteorBarrageKind(k, castEl, isLocal);
        const ultAimX = ultHasDir ? x + dx * 4.2 : x;
        const ultAimZ = ultHasDir ? z + dz * 4.2 : z;
        const ultTargetMob = this.findNearestCombatMob(ultAimX, ultAimZ, 12.0, -1);
        const ultMx = ultTargetMob ? ultTargetMob.x : (ultHasDir ? x + dx * 3.6 : x);
        const ultMz = ultTargetMob ? ultTargetMob.z : (ultHasDir ? z + dz * 3.6 : z);
        const ultMRefY = ultTargetMob ? ultTargetMob.y : (isLocal ? this.player.y : y);
        this.triggerMeteorBarrage(ultMeteor, ultMx, ultMRefY, ultMz, ultYaw, 1.24, 2.45, color > 0 ? color : undefined, false, 0.6);
        const ultRift = this.resolveUltRiftTearKind(k, castEl, isLocal);
        const ultRiftBaseY = isLocal ? this.player.y : y;
        this.triggerRiftTear(ultRift, x, ultRiftBaseY + 1.48, z, dx, -0.02, dz, ultYaw, 2.8, 1.38, 2.85, undefined, color > 0 ? color : undefined, isLocal ? this.player.y : undefined, 0.35);
        const ultChain = this.resolveUltAstralChainKind(k, castEl, isLocal);
        const ultChainDx = x - ultMx;
        const ultChainDz = z - ultMz;
        const ultChainYaw = ultChainDx * ultChainDx + ultChainDz * ultChainDz > 1e-4
          ? Math.atan2(ultChainDx, ultChainDz)
          : ultYaw;
        this.triggerAstralChain(
          ultChain,
          ultMx,
          ultMRefY,
          ultMz,
          ultChainYaw,
          ultTargetMob?.def.boss ? 3.1 : 2.55,
          ultTargetMob?.def.boss ? 1.24 : 1.08,
          4.9,
          undefined,
          undefined,
          0.9,
        );
        const ultExec = this.resolveUltExecutionBurstKind(k, castEl, isLocal);
        this.triggerExecutionBurst(
          ultExec,
          ultMx,
          ultMRefY,
          ultMz,
          ultChainYaw,
          ultTargetMob?.def.boss ? 1.45 : 1.24,
          3.2,
          undefined,
          undefined,
          undefined,
          0.85,
        );
        const ultPulse = this.resolveUltResonancePulseKind(k, castEl, isLocal);
        this.triggerResonancePulse(
          ultPulse,
          x,
          isLocal ? this.player.y : y,
          z,
          ultYaw,
          1.34,
          10.4,
          3.05,
          undefined,
          undefined,
          0.75,
        );
        const ultSlash = this.resolveUltPhantomSlashKind(k, castEl, isLocal);
        this.triggerPhantomSlash(
          ultSlash,
          ultMx,
          ultMRefY,
          ultMz,
          ultYaw,
          ultTargetMob?.def.boss ? 1.42 : 1.28,
          ultTargetMob?.def.boss ? 9.8 : 8.8,
          3.05,
          undefined,
          color > 0 ? color : undefined,
          undefined,
          0.65,
        );
        const ultInf = this.resolveCastElementInfusionKind(castEl);
        if (isLocal) this.grantWeaponInfusionBuff(ultInf, 14.0);
        this.triggerWorldWeaponInfusionBurst(ultInf, x + dx * 1.35, y + 0.65, z + dz * 1.35, ultYaw, 1.55, 0.14, 1.05, 1.0, color > 0 ? color : undefined);
        if (k === 2 || castEl === 'void') {
          this.triggerCombatFinisher('void_execute', x + dx * 2.0, y + 1.25, z + dz * 2.0, undefined, 2.1, color > 0 ? color : undefined);
        }
        this.triggerHeroSkillArcTether(
          this.resolveCastElementArcTetherKind(castEl),
          x,
          isLocal ? this.player.y : y,
          z,
          dx,
          dz,
          isLocal,
          1.28,
          1.25,
          color > 0 ? color : undefined,
        );
        if (isLocal) {
          this.triggerPlayerArsenalVolley(dx, -0.05, dz, this.resolveCastElementSpiritArsenalKind(castEl), 12.0);
        }
        const ultWave = this.resolveUltBladeWaveKind(k, castEl, isLocal);
        this.triggerHeroBladeWave(
          ultWave,
          x,
          isLocal ? this.player.y + 1.28 : y + 1.28,
          z,
          dx,
          -0.02,
          dz,
          {
            scale: 1.52,
            speed: 15.6,
            duration: 1.7,
            roll: this.nextHeroBladeWaveRoll(),
            colorHex: color > 0 ? color : undefined,
            groundY: isLocal ? this.player.y : undefined,
            cooldown: 0,
          },
        );
      },
      onRes: (charge) => { this.resCharge = charge; },
      onStarfall: (kind, x, y, z, big) => { this.starfallView.onEvent(kind, x, y, z, big); },
      onZiplinePost: (on, x, y, z) => {
        if (on) ziplinePlaced(this.ziplinePosts, this.dim, x, y, z);
        else ziplineBroken(this.ziplinePosts, this.dim, x, y, z);
        this.ziplineView.setPosts(this.ziplinePosts, this.dim);
      },
      onZiplineRide: (ax, ay, az, bx, by, bz) => {
        const len = Math.hypot(bx - ax, by - ay, bz - az);
        this.zipRide = { dim: this.dim, ax, ay, az, bx, by, bz, t: 0, len };
      },
      onHeavyArt: (kind, x, y, z, dx, dy, dz, color, scale) => {
        this.artView.spawnHeavy(kind, x, y, z, dx, dy, dz, color, scale);
        this.castChargeT = 0;
        this.castAuraView.triggerRelease(this.castAuraPos.set(x, y, z), this.resolveHeavyCastElement(kind));
        const hasMobHit = this.time - this.lastHitAt < 0.08;
        const fx = hasMobHit ? this.lastHitPos.x : x + dx * 1.6;
        const fy = hasMobHit ? this.lastHitPos.y : y + Math.max(0.25, dy * 1.2);
        const fz = hasMobHit ? this.lastHitPos.z : z + dz * 1.6;
        const fRad = clamp(1.55 * (scale || 1), 1.2, 2.4);
        const heldKey = this.inv.held()?.k ?? '';
        const finisherKind: CombatFinisherKind = VOID_KEY_RE.test(kind) || this.isVoidWeapon(heldKey) ? 'void_execute' : 'crit_cleave';
        this.triggerCombatFinisher(finisherKind, fx, fy, fz, undefined, fRad, color > 0 ? color : undefined);
        const heavyInf = this.resolveWeaponInfusionKind(heldKey) ?? this.resolveCastElementInfusionKind(this.resolveHeavyCastElement(kind));
        const heavyYaw = dx * dx + dz * dz > 1e-4 ? Math.atan2(dx, dz) : this.player.yaw + Math.PI;
        this.triggerExecutionBurst(
          this.resolveInfusionExecutionBurstKind(heavyInf),
          fx,
          fy,
          fz,
          heavyYaw,
          clamp(1.06 * (scale || 1), 0.95, 1.48),
          2.95,
          undefined,
          undefined,
          undefined,
          0.85,
        );
        this.grantWeaponInfusionBuff(heavyInf, 8.0);
        this.triggerWorldWeaponInfusionBurst(heavyInf, fx, Math.max(fy - 0.35, y), fz, heavyYaw, 1.32, 0.12, 0.85, 0.95, color > 0 ? color : undefined);
        this.triggerImpactCrater(
          this.resolveInfusionCraterKind(heavyInf),
          fx,
          fy,
          fz,
          clamp(fRad * 1.12, 1.65, 2.8),
          heavyYaw,
          2.8,
          color > 0 ? color : undefined,
          false,
          0.45,
        );
        this.triggerPlayerArsenalVolley(dx, dy, dz, this.resolveInfusionSpiritArsenalKind(heavyInf), 8.5);
        const heavyWave = this.resolveHeavyBladeWaveKind(kind, heldKey, heavyInf);
        const nearPlayer = Math.hypot(x - this.player.x, z - this.player.z) <= 2.8;
        const heavyGroundY = nearPlayer ? this.player.y : floorNear(this.world, x, z, y);
        const heavyOriginY = Math.max(heavyGroundY + 1.18, nearPlayer ? this.player.y + this.player.eye - 0.32 : y + 0.2);
        const heavyScale = clamp(1.18 * (scale || 1), 1.0, 1.85);
        const primaryRoll = this.nextHeroBladeWaveRoll();
        this.triggerHeroBladeWave(heavyWave, x, heavyOriginY, z, dx, dy, dz, {
          scale: heavyScale,
          speed: 14.8,
          duration: 1.55,
          roll: primaryRoll,
          colorHex: color > 0 ? color : undefined,
          groundY: heavyGroundY,
          cooldown: 0.1,
        });
        if (
          kind === 'dim_sheath' || kind === 'crescent_sunder' || kind === 'soul_guillotine'
          || kind === 'ember_draw' || kind === 'solar_whirl'
        ) {
          const twinRoll = primaryRoll < 0 ? 0.26 : -0.42;
          this.triggerHeroBladeWave(heavyWave, x, heavyOriginY + 0.14, z, dx, dy, dz, {
            scale: clamp(heavyScale * 0.88, 0.9, 1.6),
            speed: 13.4,
            duration: 1.4,
            roll: twinRoll,
            colorHex: color > 0 ? color : undefined,
            groundY: heavyGroundY,
            cooldown: 0,
          });
          const heavyRift = this.resolveHeavyRiftTearKind(kind, heldKey, heavyInf);
          const riftOriginX = hasMobHit ? this.lastHitPos.x : x;
          const riftOriginZ = hasMobHit ? this.lastHitPos.z : z;
          const riftOriginY = Math.max(heavyGroundY + 1.4, hasMobHit ? this.lastHitPos.y : heavyOriginY + 0.16);
          const riftFwdDist = hasMobHit ? 0.0 : 2.35;
          this.triggerRiftTear(
            heavyRift,
            riftOriginX,
            riftOriginY,
            riftOriginZ,
            dx,
            dy,
            dz,
            heavyYaw,
            riftFwdDist,
            clamp(1.14 * (scale || 1), 1.0, 1.65),
            2.75,
            primaryRoll,
            color > 0 ? color : undefined,
            heavyGroundY,
            0.14,
          );
        } else {
          const heavyRift = this.resolveHeavyRiftTearKind(kind, heldKey, heavyInf);
          this.triggerRiftTear(
            heavyRift,
            x,
            Math.max(heavyGroundY + 1.38, heavyOriginY + 0.12),
            z,
            dx,
            dy,
            dz,
            heavyYaw,
            2.25,
            clamp(0.96 * (scale || 1), 0.88, 1.42),
            2.5,
            primaryRoll,
            color > 0 ? color : undefined,
            heavyGroundY,
            0.3,
          );
        }
        const heavySlash = this.resolveHeavyPhantomSlashKind(kind, heldKey, heavyInf);
        const isIaidoHeavy =
          kind === 'dim_sheath' || kind === 'crescent_sunder' || kind === 'soul_guillotine'
          || kind === 'ember_draw' || kind === 'solar_whirl';
        this.triggerPhantomSlash(
          heavySlash,
          hasMobHit ? this.lastHitPos.x : x + dx * 2.1,
          hasMobHit ? this.lastHitPos.y : heavyGroundY,
          hasMobHit ? this.lastHitPos.z : z + dz * 2.1,
          heavyYaw,
          clamp((isIaidoHeavy ? 1.18 : 1.0) * (scale || 1), 0.92, 1.52),
          isIaidoHeavy ? 8.0 : 7.0,
          isIaidoHeavy ? 2.85 : 2.55,
          primaryRoll,
          color > 0 ? color : undefined,
          hasMobHit ? undefined : heavyGroundY,
          isIaidoHeavy ? 0.35 : 0.6,
        );
      },
      onActiveSkill: (skillKey, x, y, z, dx, dy, dz, color) => {
        this.artView.spawnSkill(skillKey, x, y, z, dx, dy, dz, color);
        this.castChargeT = 0;
        this.castAuraView.triggerRelease(this.castAuraPos.set(x, y, z), this.castElementOfKey(skillKey, elementOfSkill(skillKey)));
        const nearPlayer = Math.hypot(x - this.player.x, z - this.player.z) <= 2.5;
        const skillYaw = dx * dx + dz * dz > 1e-4 ? Math.atan2(dx, dz) : this.player.yaw + Math.PI;
        const skillCol = color > 0 ? color : undefined;
        if (skillKey === 'storm_dash' || skillKey === 'thunder_step' || skillKey === 'sand_step') {
          this.triggerMobilityVfx('air_dash_ring', x, (nearPlayer ? this.player.y : y) + 0.95, z, skillYaw, 1.45, skillCol);
        } else if (skillKey === 'gale_vault') {
          this.triggerMobilityVfx('wing_launch_burst', x, nearPlayer ? this.player.y : floorNear(this.world, x, z, y), z, skillYaw, 1.85, skillCol);
        } else if (skillKey === 'sky_breaker') {
          const gy = floorNear(this.world, x, z, y);
          this.triggerMobilityVfx('dive_slam_crater', x, gy, z, skillYaw, 2.35, skillCol);
          const sbEl = this.castElementOfKey(skillKey, elementOfSkill(skillKey));
          this.triggerImpactCrater(this.resolveCastElementCraterKind(sbEl), x, gy, z, 2.45, skillYaw, 3.1, skillCol, true, 0.4);
        } else if (
          skillKey === 'shadow_step' || skillKey === 'shadow_swap' || skillKey === 'lunar_rift'
          || /(blink|warp)/i.test(skillKey)
        ) {
          this.triggerMobilityVfx('warp_blink_ribbon', x, (nearPlayer ? this.player.y : y) + 1.0, z, skillYaw, 1.5, skillCol);
        }
        const scKind = this.resolveSkillSpellCircle(skillKey);
        const skillInf = this.resolveSkillInfusionKind(skillKey);
        if (skillInf) {
          if (nearPlayer) this.grantWeaponInfusionBuff(skillInf, 12.0);
          this.triggerWorldWeaponInfusionBurst(skillInf, x + dx * 1.15, (nearPlayer ? this.player.y + 0.95 : y + 0.5), z + dz * 1.15, skillYaw, 1.28, 0.12, 0.9, 0.92, skillCol);
        }
        if (scKind) {
          const scYaw = dx * dx + dz * dz > 1e-4 ? Math.atan2(dx, dz) : this.player.yaw;
          this.spawnSpellCircle(scKind, x, nearPlayer ? this.player.y : y, z, 2.55, 3.4, scYaw, 1.0);
          const scEcho = this.resolveSpellCircleEchoKind(scKind);
          this.triggerEchoResonance(scEcho, x, nearPlayer ? this.player.y : y, z, scYaw, 1.02, 2.35, skillCol, false, 1.5);
        }
        const skillBeam = this.resolveSkillOrbitalBeamKind(skillKey);
        if (skillBeam) {
          const selfCentered = skillKey === 'sky_breaker' || skillKey === 'frost_ring' || skillKey === 'eclipse_domain' || skillKey === 'abyssal_crown';
          const sbHasDir = !selfCentered && (dx * dx + dz * dz > 1e-4);
          const sbx = sbHasDir ? x + dx * 2.0 : x;
          const sbz = sbHasDir ? z + dz * 2.0 : z;
          this.triggerOrbitalBeam(skillBeam, sbx, nearPlayer ? this.player.y : y, sbz, 1.75, 8.2, 2.8, skillYaw, skillCol, false, 0.55);
        }
        const skillSummon = this.resolveApexSkillCelestialSummonKind(skillKey);
        if (skillSummon) {
          this.triggerCelestialSummon(skillSummon, x, nearPlayer ? this.player.y : y, z, dx, dz, skillYaw, 0.94, 3.5, skillCol, false, 1.6);
        }
        const skillSigil = this.resolveSkillSigilFieldKind(skillKey, scKind);
        if (skillSigil) {
          this.triggerSigilField(skillSigil, x, nearPlayer ? this.player.y : y, z, 2.75, 5.4, skillYaw, 1.0, skillCol, false, 1.6);
        }
        const skillChain = this.resolveSkillAstralChainKind(skillKey, scKind);
        if (skillChain) {
          const selfCenteredChain =
            skillKey === 'frost_ring' || skillKey === 'eclipse_domain' || skillKey === 'abyssal_crown'
            || skillKey === 'solar_aegis' || skillKey === 'mirror_aegis' || skillKey === 'stone_bulwark'
            || skillKey === 'aurora_shroud' || skillKey === 'sky_breaker';
          const hasChainDir = !selfCenteredChain && (dx * dx + dz * dz > 1e-4);
          const chainAimX = hasChainDir ? x + dx * 3.8 : x;
          const chainAimZ = hasChainDir ? z + dz * 3.8 : z;
          const chainTargetMob = this.findNearestCombatMob(chainAimX, chainAimZ, 10.5, -1);
          const cx = chainTargetMob ? chainTargetMob.x : (hasChainDir ? x + dx * 2.8 : x);
          const cz = chainTargetMob ? chainTargetMob.z : (hasChainDir ? z + dz * 2.8 : z);
          const cy = chainTargetMob ? chainTargetMob.y : (nearPlayer ? this.player.y : y);
          const cDx = this.player.x - cx;
          const cDz = this.player.z - cz;
          const chainYaw = cDx * cDx + cDz * cDz > 1e-4 ? Math.atan2(cDx, cDz) : skillYaw;
          this.triggerAstralChain(
            skillChain,
            cx,
            cy,
            cz,
            chainYaw,
            chainTargetMob?.def.boss ? 2.9 : 2.4,
            chainTargetMob?.def.boss ? 1.18 : 1.04,
            4.5,
            undefined,
            undefined,
            1.1,
          );
        }
        const skillPulse = this.resolveSkillResonancePulseKind(skillKey, scKind);
        if (skillPulse) {
          const pulseGroundY = nearPlayer ? this.player.y : floorNear(this.world, x, z, y);
          const isBurstSkill =
            skillKey === 'sky_breaker' || skillKey === 'frost_ring'
            || skillKey === 'eclipse_domain' || skillKey === 'abyssal_crown'
            || skillKey === 'solar_pillar' || skillKey === 'volcanic_spire'
            || skillKey === 'jade_tempest';
          this.triggerResonancePulse(
            skillPulse,
            x,
            pulseGroundY,
            z,
            skillYaw,
            isBurstSkill ? 1.18 : 0.96,
            isBurstSkill ? 8.8 : 7.4,
            isBurstSkill ? 2.85 : 2.5,
            undefined,
            pulseGroundY,
            0.85,
          );
        }
        const skillMeteor = this.resolveSkillMeteorBarrageKind(skillKey);
        if (skillMeteor) {
          const selfCenteredMeteor =
            skillKey === 'sky_breaker' || skillKey === 'eclipse_domain' || skillKey === 'abyssal_crown';
          const hasMeteorDir = !selfCenteredMeteor && dx * dx + dz * dz > 1e-4;
          const aimX = hasMeteorDir ? x + dx * 4.5 : x;
          const aimZ = hasMeteorDir ? z + dz * 4.5 : z;
          const targetMob = !selfCenteredMeteor ? this.findNearestCombatMob(aimX, aimZ, 12.0, -1) : null;
          const mx = targetMob
            ? targetMob.x
            : selfCenteredMeteor
              ? x
              : hasMeteorDir
                ? x + dx * 4.2
                : x + Math.sin(skillYaw) * 3.8;
          const mz = targetMob
            ? targetMob.z
            : selfCenteredMeteor
              ? z
              : hasMeteorDir
                ? z + dz * 4.2
                : z + Math.cos(skillYaw) * 3.8;
          const mRefY = targetMob ? targetMob.y : (nearPlayer ? this.player.y : y);
          this.triggerMeteorBarrage(skillMeteor, mx, mRefY, mz, skillYaw, 1.08, 2.25, skillCol, false, 0.55);
        }
        const skillTetherKind = this.resolveSkillArcTetherKind(skillKey);
        if (skillTetherKind) {
          this.triggerHeroSkillArcTether(
            skillTetherKind,
            x,
            nearPlayer ? this.player.y : y,
            z,
            dx,
            dz,
            nearPlayer,
            1.02,
            1.08,
            skillCol,
          );
        }
        if (nearPlayer) {
          this.triggerPlayerArsenalVolley(dx, dy, dz, this.resolveSkillSpiritArsenalKind(skillKey), 10.0);
        }
        if (WAVE_ACTIVE_SKILLS.has(skillKey)) {
          const skillWave = this.resolveSkillBladeWaveKind(skillKey);
          const skillGroundY = nearPlayer ? this.player.y : floorNear(this.world, x, z, y);
          const skillOriginY = Math.max(skillGroundY + 1.18, nearPlayer ? this.player.y + this.player.eye - 0.32 : y + 0.25);
          this.triggerHeroBladeWave(skillWave, x, skillOriginY, z, dx, dy, dz, {
            scale: 1.24,
            speed: 14.5,
            duration: 1.55,
            roll: this.nextHeroBladeWaveRoll(),
            colorHex: skillCol,
            groundY: skillGroundY,
            cooldown: 0.12,
          });
        }
        const skillRift = this.resolveSkillRiftTearKind(skillKey);
        if (skillRift) {
          const skillRiftGroundY = nearPlayer ? this.player.y : floorNear(this.world, x, z, y);
          const skillRiftY = Math.max(skillRiftGroundY + 1.4, nearPlayer ? this.player.y + this.player.eye - 0.24 : y + 0.35);
          const isSpatialDomainSkill =
            skillKey === 'eclipse_domain' || skillKey === 'abyssal_crown'
            || skillKey === 'solar_pillar' || skillKey === 'sky_breaker';
          this.triggerRiftTear(
            skillRift,
            x,
            skillRiftY,
            z,
            dx,
            dy,
            dz,
            skillYaw,
            isSpatialDomainSkill ? 2.6 : 2.35,
            isSpatialDomainSkill ? 1.26 : 1.12,
            isSpatialDomainSkill ? 2.85 : 2.6,
            undefined,
            skillCol,
            skillRiftGroundY,
            0.22,
          );
        }
        const skillSlash = this.resolveSkillPhantomSlashKind(skillKey);
        if (skillSlash) {
          const skillSlashGroundY = nearPlayer ? this.player.y : floorNear(this.world, x, z, y);
          const hasSlashDir = dx * dx + dz * dz > 1e-4;
          const slashAimX = hasSlashDir ? x + dx * 2.8 : x;
          const slashAimZ = hasSlashDir ? z + dz * 2.8 : z;
          const slashTargetMob = this.findNearestCombatMob(slashAimX, slashAimZ, 10.5, -1);
          const slx = slashTargetMob ? slashTargetMob.x : (hasSlashDir ? x + dx * 2.4 : x);
          const slz = slashTargetMob ? slashTargetMob.z : (hasSlashDir ? z + dz * 2.4 : z);
          const sly = slashTargetMob ? slashTargetMob.y : skillSlashGroundY;
          const isJudgementSkill =
            skillKey === 'void_rift_cut' || skillKey === 'lunar_rift'
            || skillKey === 'jade_tempest' || skillKey === 'sky_breaker'
            || skillKey === 'crimson_blossom' || skillKey === 'glacial_lance';
          this.triggerPhantomSlash(
            skillSlash,
            slx,
            sly,
            slz,
            skillYaw,
            isJudgementSkill ? 1.18 : 1.02,
            isJudgementSkill ? 8.2 : 7.2,
            isJudgementSkill ? 2.85 : 2.55,
            undefined,
            skillCol,
            slashTargetMob ? undefined : skillSlashGroundY,
            0.55,
          );
        }
        if (Math.hypot(x - this.player.x, z - this.player.z) <= 3.5) {
          if (skillKey === 'solar_aegis') this.playerAegisT = Math.max(this.playerAegisT, 6.0);
          else if (skillKey === 'mirror_aegis') this.playerAegisT = Math.max(this.playerAegisT, 5.0);
          else if (skillKey === 'stone_bulwark') this.playerAegisT = Math.max(this.playerAegisT, 4.0);
          else if (skillKey === 'aurora_shroud') this.playerFrostWardT = Math.max(this.playerFrostWardT, 4.0);
          else if (skillKey === 'frost_ring') this.playerFrostWardT = Math.max(this.playerFrostWardT, 2.5);
        }
      },
      onSkillSync: (equipped, count, cd) => {
        this.activeSkill = equipped; this.activeSkillCount = count; this.activeSkillCd = cd;
      },
      onReaction: (kind, x, y, z, color) => {
        this.artView.spawnReaction(kind, x, y, z, color);
        this.castAuraView.triggerRelease(this.castAuraPos.set(x, y, z), this.resolveReactionCastElement(kind));
        this.combatJuice.spawnCritBurst(x, y + 0.6, z, color);
        this.combatJuice.triggerHitStop(34);
        this.combatJuice.triggerCamPunch(0.32, 0, -0.35, -1.8);
        this.hud.combatCallout('resonance');
        const p = this.player;
        this.combatVfx.spawnHitImpact(this.vfxPos.set(x, y + 0.6, z), this.vfxDir.set(x - p.x, 0.25, z - p.z), this.inferHitStyle(false, kind));
        const rxFinisher: CombatFinisherKind = kind === 'eclipse_detonation' || kind === 'crystal_collapse' ? 'void_execute' : 'crit_cleave';
        this.triggerCombatFinisher(rxFinisher, x, y + 0.9, z, undefined, rxFinisher === 'void_execute' ? 1.85 : 1.75, color > 0 ? color : undefined);
        const rxEl = this.resolveReactionCastElement(kind);
        const rxYaw = Math.atan2(p.x - x, p.z - z);
        this.triggerEchoResonance(this.resolveCastElementEchoKind(rxEl), x, y, z, rxYaw, 1.12, 2.4, color > 0 ? color : undefined, false, 0.9);
        this.triggerImpactCrater(this.resolveCastElementCraterKind(rxEl), x, y, z, 2.35, rxYaw, 2.9, color > 0 ? color : undefined, false, 0.45);
        this.triggerOrbitalBeam(this.resolveCastElementOrbitalBeamKind(rxEl), x, y, z, 1.6, 7.8, 2.5, rxYaw, color > 0 ? color : undefined, false, 0.9, 0.24);
        this.triggerAstralChain(
          this.resolveCastElementAstralChainKind(rxEl),
          x,
          y,
          z,
          rxYaw,
          2.4,
          1.04,
          4.4,
          undefined,
          undefined,
          0.85,
        );
        this.triggerExecutionBurst(
          this.resolveCastElementExecutionBurstKind(rxEl),
          x,
          y,
          z,
          rxYaw,
          rxFinisher === 'void_execute' ? 1.22 : 1.08,
          2.95,
          undefined,
          undefined,
          undefined,
          0.9,
        );
        this.triggerResonancePulse(
          this.resolveCastElementResonancePulseKind(rxEl),
          x,
          y,
          z,
          rxYaw,
          rxFinisher === 'void_execute' ? 1.18 : 1.06,
          rxFinisher === 'void_execute' ? 8.8 : 8.0,
          2.8,
          undefined,
          undefined,
          0.75,
        );
        const rxInf = this.resolveCastElementInfusionKind(rxEl);
        this.grantWeaponInfusionBuff(rxInf, 10.0);
        this.triggerWorldWeaponInfusionBurst(rxInf, x, y + 0.35, z, rxYaw, 1.35, 0.13, 0.95, 1.0, color > 0 ? color : undefined);
        this.triggerHeroReactionArcTether(
          this.resolveCastElementArcTetherKind(rxEl),
          x,
          y,
          z,
          color > 0 ? color : undefined,
        );
        this.triggerPlayerArsenalVolley(
          x - p.x,
          y + 0.6 - (p.y + p.eye),
          z - p.z,
          this.resolveInfusionSpiritArsenalKind(rxInf),
          9.5,
        );
      },
      onIntro: (style, x, y, z, dx, dy, dz, color) => {
        this.artView.spawnIntro(style, x, y, z, dx, dy, dz, color);
        this.combatJuice.triggerCamPunch(0.28, dx * 0.25, -0.2, 2.2);
        if (style === 'blade_plunge') {
          const plungeYaw = dx * dx + dz * dz > 1e-4 ? Math.atan2(dx, dz) : this.player.yaw + Math.PI;
          const gy = floorNear(this.world, x, z, y);
          this.triggerMobilityVfx('dive_slam_crater', x, gy, z, plungeYaw, 1.95, color > 0 ? color : undefined);
          this.triggerImpactCrater(this.resolvePlayerCraterKind('molten_caldera_slam'), x, gy, z, 2.05, plungeYaw, 2.8, color > 0 ? color : undefined, true, 0.35);
          this.triggerResonancePulse(
            this.resolvePlayerResonancePulseKind(this.inv.held()?.k ?? ''),
            x,
            gy,
            z,
            plungeYaw,
            1.02,
            7.6,
            2.55,
            undefined,
            gy,
            0.55,
          );
        }
        const introWave = this.resolvePlayerBladeWaveKind(this.inv.held()?.k ?? '');
        const introGroundY = floorNear(this.world, x, z, y);
        const introSummon = this.resolvePlayerCelestialSummonKind(this.inv.held()?.k ?? '');
        this.triggerCelestialSummon(introSummon, x, introGroundY, z, dx, dz, this.player.yaw + Math.PI, 0.96, 3.4, color > 0 ? color : undefined, true, 1.6);
        this.triggerHeroBladeWave(introWave, x, Math.max(introGroundY + 1.18, y + 0.25), z, dx, dy, dz, {
          scale: 1.14,
          speed: 14.2,
          duration: 1.45,
          roll: this.nextHeroBladeWaveRoll(),
          colorHex: color > 0 ? color : undefined,
          groundY: introGroundY,
          cooldown: 0.14,
        });
        const introRift = this.resolvePlayerRiftTearKind(this.inv.held()?.k ?? '');
        const introYaw = dx * dx + dz * dz > 1e-4 ? Math.atan2(dx, dz) : this.player.yaw + Math.PI;
        this.triggerRiftTear(
          introRift,
          x,
          Math.max(introGroundY + 1.38, y + 0.35),
          z,
          dx,
          dy,
          dz,
          introYaw,
          2.2,
          1.06,
          2.4,
          undefined,
          color > 0 ? color : undefined,
          introGroundY,
          0.25,
        );
      },
      onConcerto: (charge) => { this.concerto = charge; },
      onAwakening: (act, done, total, next) => {
        const prev = this.awakening;
        this.awakening = { act, done, total, next };
        if (this.ready && prev && (act > prev.act || done > prev.done)) {
          const fwdYaw = this.player.yaw + Math.PI;
          const ox = this.player.x + Math.sin(fwdYaw) * 2.4;
          const oz = this.player.z + Math.cos(fwdYaw) * 2.4;
          this.spawnBonusAwakeningOrb(
            act > prev.act ? 'nightlord_soul_shard' : 'posture_gold_orb',
            ox,
            this.player.y,
            oz,
            1.15,
          );
        }
      },
      onPrismBeam: (ax, ay, az, bx, by, bz, color, bounces) => {
        this.beamView.spawnBeam(ax, ay, az, bx, by, bz, color, bounces);
        if (bounces > 0) this.audio.play('prism_bounce', 0.55, 0.92 + bounces * 0.12, [bx, by, bz]);
      },
      onSentry: (id, x, y, z, color) => { if (color === 0) this.beamView.removeSentry(id); else this.beamView.spawnSentry(id, x, y, z, color); },
      onMeteorDive: (x, y, z, r, _h, color) => {
        this.audio.play('dive_slam_impact', 0.95, 0.92, [x, y, z]);
        this.combatJuice.spawnCritBurst(x, y + 0.5, z, color || 0xffd27a);
        this.combatJuice.triggerHitStop(44);
        this.combatJuice.triggerCamPunch(0.55, 0, -0.8, -3.2);
        this.spawnGroundSlamVfx(x, y, z, Math.max(3.2, r || 4.5), color || 0xffd27a);
        const gy = floorNear(this.world, x, z, y);
        const diveYaw = this.player.yaw + Math.PI;
        this.triggerMobilityVfx('dive_slam_crater', x, gy, z, diveYaw, clamp((r || 4.5) * 0.55, 1.9, 3.6), color > 0 ? color : undefined);
        this.triggerImpactCrater(this.resolvePlayerCraterKind('molten_caldera_slam'), x, gy, z, clamp((r || 4.5) * 0.58, 2.0, 3.8), diveYaw, 3.4, color > 0 ? color : undefined, true, 0.35);
        this.triggerOrbitalBeam(this.resolvePlayerOrbitalBeamKind('solar_judgment_pillar'), x, gy, z, clamp((r || 4.5) * 0.45, 1.5, 2.8), 8.6, 2.6, diveYaw, color > 0 ? color : undefined, true, 0.65, 0.26);
        this.triggerResonancePulse(
          this.resolvePlayerResonancePulseKind(this.inv.held()?.k ?? ''),
          x,
          gy,
          z,
          diveYaw,
          clamp((r || 4.5) * 0.25, 1.0, 1.48),
          clamp((r || 4.5) * 1.9, 6.5, 12.0),
          2.85,
          undefined,
          gy,
          0.5,
        );
      },
      onTrial: (state, tierIdx, wave, totalWaves, x, y, z, radius, modMask, colorHex) => {
        const wasActive = this.trialActive;
        const prevWave = this.trialWave;
        this.trialView.sync(state, tierIdx, wave, totalWaves, x, y, z, radius, modMask, colorHex);
        if (state === 0) {
          this.trialActive = false;
          this.trialWave = 0;
          this.trialStartAt = -1;
        } else if (state === 3) {
          this.trialActive = false;
          this.trialWave = 0;
          this.gfx.pulseEffect?.(0.32, 0.25);
          this.triggerTrialVictory(tierIdx, wave, modMask, x, y, z, colorHex);
        } else {
          this.trialActive = true;
          this.trialWave = wave;
          const trialStarted = !wasActive;
          const waveAdvanced = wasActive && wave > prevWave;
          if ((state === 2 && wave <= 1) || this.trialStartAt < 0) this.trialStartAt = this.time;
          if (state === 2) this.gfx.pulseEffect?.(0.18, 0.14);
          if ((trialStarted || waveAdvanced) && this.time - this.lastTrialHornAt >= 0.8) {
            this.lastTrialHornAt = this.time;
            this.audio.play('trial_wave_horn', 0.9, 0.94 + Math.min(0.24, Math.max(0, wave - 1) * 0.05), [x, y, z]);
          }
        }
      },
      onWorldEvent: (eventId, progress, x, y, z, colorHex) => {
        const wasSame = this.eventSkyView.eventId === eventId && this.eventSkyView.active;
        this.eventSkyView.sync(eventId, progress, x, y, z, colorHex);
        this.worldEventPos = eventId && Number.isFinite(x) && Number.isFinite(z) ? { x, z, dim: this.dim } : null;
        if (eventId && !wasSame) this.gfx.pulseEffect?.(0.24, 0.2);
      },
    });
    s.on('fx', (m) => {
      if (s.stale) return;
      this.batchHasLevelUp = false;
      this.batchHadRiposte = false;
      this.batchTrialGrade = null;
      this.batchTrialSub = '';
      let domainEnded = false;
      let hasVictory = false;
      let hasTemperCraft = false;
      let temperBurst: { x: number; y: number; z: number; color: number } | null = null;
      let bestDrop: { rar: number; x: number; y: number; z: number } | null = null;
      let batchReaction = '';
      let batchSkill = '';
      for (let i = 0; i < m.l.length; i++) {
        const e = m.l[i];
        if (e[0] === 'rxn') {
          batchReaction = e[1];
          this.lastReactionKind = e[1];
          this.lastReactionAt = this.time;
        } else if (e[0] === 'art') {
          batchSkill = e[1];
          this.lastSkillCastKey = e[1];
          this.lastSkillCastAt = this.time;
        }
      }
      for (const ev of m.l) {
        if (ev[0] === 'f') {
          if (ev[4] === tx('toast:void_stance')) {
            this.batchHadRiposte = true;
            const gy = floorNear(this.world, ev[1], ev[3], ev[2] - 1.5);
            this.triggerCombatFinisher('riposte_break', ev[1], gy, ev[3], undefined, 2.05, 0xffe27a);
            const riposteParryKind = this.resolvePlayerParryBurstKind(this.inv.held()?.k ?? '');
            this.triggerParryBurst(
              riposteParryKind,
              ev[1],
              Math.max(ev[2], gy + 1.35),
              ev[3],
              this.player.x - ev[1],
              0.12,
              this.player.z - ev[3],
              this.player.yaw,
              0.0,
              1.28,
              1.65,
              undefined,
              0xffe27a,
              gy,
              0.18,
            );
            this.triggerEchoResonance('nightlord_reaper_echo', ev[1], gy, ev[3], this.player.yaw, 1.2, 2.5, undefined, true, 1.0);
            const riposteChainKind = this.resolvePlayerAstralChainKind(this.inv.held()?.k ?? '', 'void_eclipse');
            this.triggerAstralChain(
              riposteChainKind,
              ev[1],
              gy,
              ev[3],
              Math.atan2(this.player.x - ev[1], this.player.z - ev[3]),
              2.45,
              1.12,
              4.8,
              undefined,
              gy,
              0.45,
            );
            const riposteExecKind = this.resolvePlayerExecutionBurstKind(this.inv.held()?.k ?? '', 'void_eclipse');
            this.triggerExecutionBurst(
              riposteExecKind,
              ev[1],
              gy,
              ev[3],
              Math.atan2(this.player.x - ev[1], this.player.z - ev[3]),
              1.26,
              3.15,
              undefined,
              undefined,
              gy,
              0.35,
            );
            const riposteSlashKind = this.resolvePlayerPhantomSlashKind(this.inv.held()?.k ?? '', 'void_eclipse');
            this.triggerPhantomSlash(
              riposteSlashKind,
              ev[1],
              gy,
              ev[3],
              Math.atan2(this.player.x - ev[1], this.player.z - ev[3]),
              1.22,
              8.2,
              2.85,
              undefined,
              undefined,
              gy,
              0.35,
            );
            this.recordTelemetryEvent('stagger');
          } else {
            const raw = ev[4];
            const c0 = raw.length > 0 ? raw.charCodeAt(0) : 0;
            if (c0 >= 49 && c0 <= 57) {
              const dmg = Number(raw);
              if (Number.isFinite(dmg) && dmg > 0) {
                const dx = ev[1] - this.player.x, dz = ev[3] - this.player.z;
                const d2 = dx * dx + dz * dz;
                if (d2 <= 1296) {
                  this.recordTelemetryHit(dmg, batchReaction || undefined, batchSkill || undefined);
                }
                if (ev[6] && dmg >= 60 && d2 <= 256) {
                  const kind: CombatFinisherKind = this.isVoidWeapon(this.inv.held()?.k ?? '') ? 'void_execute' : 'crit_cleave';
                  this.triggerCombatFinisher(kind, ev[1], ev[2] - 0.55, ev[3], undefined, kind === 'void_execute' ? 1.55 : 1.65);
                }
              }
            }
          }
          continue;
        }
        if (ev[0] === 'md' && ev[2] === 1) {
          const killed = this.ents.mob(ev[1]);
          if (killed) {
            const heldKey = this.inv.held()?.k ?? '';
            const dx = killed.x - this.player.x, dz = killed.z - this.player.z;
            const isVoidMob = VOID_BOSS_KEYS.has(killed.def.key);
            const isExec = isVoidMob || !!killed.def.boss || !!killed.def.elder
              || this.staggeredMobIds.has(killed.id) || (this.rpg.stateOf(killed.id) & MS_DOWN) !== 0;
            if (isVoidMob || (dx * dx + dz * dz <= 256 && (isExec || this.isVoidWeapon(heldKey)))) {
              this.triggerCombatFinisher(
                'void_execute',
                killed.x,
                killed.y + Math.max(0.95, killed.h * 0.55),
                killed.z,
                undefined,
                killed.def.boss ? 2.4 : 1.65,
              );
            }
            if (isVoidMob || killed.def.boss || dx * dx + dz * dz <= 256) {
              const killGy = floorNear(this.world, killed.x, killed.z, killed.y);
              const killYaw = Math.atan2(this.player.x - killed.x, this.player.z - killed.z);
              const killExecKind = (killed.def.boss || isVoidMob)
                ? this.resolveBossExecutionBurstKind(killed.def.key)
                : this.resolvePlayerExecutionBurstKind(heldKey);
              this.triggerExecutionBurst(
                killExecKind,
                killed.x,
                killGy,
                killed.z,
                killYaw,
                killed.def.boss ? 1.52 : killed.def.elder ? 1.24 : isExec ? 1.08 : 0.94,
                killed.def.boss ? 3.25 : isExec ? 3.05 : 2.75,
                undefined,
                undefined,
                killGy,
                killed.def.boss ? 0.35 : isExec ? 0.45 : 0.75,
              );
            }
            if (!killed.def.boss && killed.def.elder && dx * dx + dz * dz <= 1024) {
              const kind: AwakeningOrbKind = isVoidMob
                ? 'nightlord_soul_shard'
                : (['vitality_ember_orb', 'stamina_gale_orb', 'posture_gold_orb'] as const)[(this.awakeningOrbEliteCycle++) % 3];
              this.spawnBonusAwakeningOrb(kind, killed.x, killed.y, killed.z, 1.05);
            }
          }
          continue;
        }
        if (ev[0] === 's' && ev[1] === 'levelup') {
          this.batchHasLevelUp = true;
          continue;
        }
        if (ev[0] === 's' && ev[1] === 'craft' && ev[4] !== undefined) {
          hasTemperCraft = true;
          continue;
        }
        if (ev[0] === 's' && ev[1] === 'echo_pulse') {
          const ex = ev[4], ey = ev[5], ez = ev[6];
          const nearLocal = ex === undefined || Math.hypot(ex - this.player.x, (ey ?? this.player.y) - (this.player.y + 1.75), (ez ?? this.player.z) - this.player.z) < 4.5;
          if (nearLocal && this.echoView.activeEcho) this.echoView.pulse();
          if (this.time - this.lastEchoSummonAt >= 0.9) {
            this.lastEchoSummonAt = this.time;
            this.audio.play('echo_summon', 0.65, 1.04, ex === undefined ? undefined : [ex, ey!, ez!]);
          }
          const sx = ex ?? this.player.x;
          const sy = ey ?? this.player.y;
          const sz = ez ?? this.player.z;
          const echoKind = this.resolveEchoCompanionResonanceKind(this.echoView.activeEcho ?? this.lastEchoKey);
          this.triggerEchoResonance(echoKind, sx, sy, sz, this.player.yaw + Math.PI, 1.0, 2.35, undefined, false, 1.35);
          continue;
        }
        if (ev[0] === 'n') {
          const grade = this.matchTrialGrade(ev[1], ev[3]);
          if (grade) {
            this.batchTrialGrade = grade;
            this.batchTrialSub = ev[2];
          }
          continue;
        }
        if (ev[0] === 't') {
          if (!this.batchTrialGrade) {
            const grade = this.matchTrialGrade('', ev[2]);
            if (grade) this.batchTrialGrade = grade;
          }
          continue;
        }
        if (ev[0] === 'trl') {
          if (ev[1] === 3) hasVictory = true;
          continue;
        }
        if (
          (ev[0] === 'msw' && ev[1] === 0 && this.moonswordView.active) ||
          (ev[0] === 'tmp' && ev[1] === 0 && this.tempestView.active) ||
          (ev[0] === 'sol' && ev[1] === 0 && this.solarView.active) ||
          (ev[0] === 'frs' && ev[1] === 0 && this.frostView.active) ||
          (ev[0] === 'vdb' && ev[1] === 0 && this.voidView.active)
        ) {
          domainEnded = true;
          continue;
        }
        if (ev[0] === 'da') {
          const rar = ITEMS.get(ev[2])?.rarity ?? 0;
          if (rar >= 4 && (!bestDrop || rar > bestDrop.rar)) {
            bestDrop = { rar, x: ev[5], y: ev[6], z: ev[7] };
          }
          continue;
        }
        if (ev[0] === 'u') {
          if (this.time - this.lastLegendDropAt >= 1.0) {
            const rar = ITEMS.get(ev[1])?.rarity ?? 0;
            if (rar >= 5) {
              this.lastLegendDropAt = this.time;
              this.audio.play('legendary_drop', 0.88, rar >= 6 ? 1.08 : 1.0);
            }
          }
          continue;
        }
        if (ev[0] === 'mk') {
          const owner = this.ents.mob(ev[1]) ?? this.ents.boss();
          const ownerKey = owner?.def.key;
          const kind: HazardKind = ownerKey === 'b_abyssal' || ownerKey === 'b_hart' ? 'void_rift'
            : ownerKey === 'b_seraph' || ownerKey === 'b_luminarch' || ownerKey === 'b_warden' ? 'lance_grid'
              : 'judgement_pillar';
          const col = owner?.def.parts[0]?.c;
          const obKind = this.resolveBossOrbitalBeamKind(ownerKey);
          let spawned = 0;
          for (let i = 2; i + 2 < ev.length && spawned < 4; i += 3) {
            const mx = ev[i] as number, mz = ev[i + 1] as number, dur = ev[i + 2] as number;
            const gy = floorNear(this.world, mx, mz, this.player.y);
            this.bossHazardView.spawn(kind, mx, gy, mz, {
              radius: 2.2,
              duration: clamp(dur / 0.65, 0.85, 5.0),
              color: col,
            });
            if (spawned < 2) {
              this.triggerOrbitalBeam(obKind, mx, gy, mz, 1.65, 8.2, clamp(dur / 0.55, 1.6, 4.4), 0, col, true, 0);
            }
            spawned++;
          }
          continue;
        }
        if (ev[0] !== 'p') continue;
        if (ev[1] === BURST.bossDeath) {
          hasVictory = true;
        } else if (ev[1] === BURST.puff && ev[5] === 18 && ev[6] > 0) {
          temperBurst = { x: ev[2], y: ev[3] - 1.0, z: ev[4], color: ev[6] };
        } else if (ev[1] === BURST.mobHit) {
          this.lastHitPos.set(ev[2], ev[3], ev[4]);
          this.lastHitAt = this.time;
        } else if (ev[1] === BURST.slamRing) {
          this.spawnGroundSlamVfx(ev[2], ev[3], ev[4], ev[5], ev[6]);
          const slamCol = this.resolveSlamColor(ev[6]);
          this.bossHazardView.spawn('seismic_slam', ev[2], ev[3], ev[4], {
            radius: clamp(ev[5] || 3.5, 1.5, 10),
            duration: 1.8,
            color: slamCol,
          });
          this.triggerImpactCrater(this.resolveSlamCraterKind(), ev[2], ev[3], ev[4], clamp((ev[5] || 3.5) * 0.68, 1.8, 4.2), 0, 3.0, slamCol, false, 0.35);
          this.triggerResonancePulse(
            this.resolveSlamResonancePulseKind(),
            ev[2],
            ev[3],
            ev[4],
            Math.atan2(this.player.x - ev[2], this.player.z - ev[4]),
            clamp((ev[5] || 3.5) * 0.24, 0.85, 1.38),
            clamp((ev[5] || 3.5) * 1.8, 5.5, 11.5),
            2.65,
            undefined,
            undefined,
            0.65,
          );
        } else if (ev[1] === BURST.eruption) {
          this.spawnGroundSlamVfx(ev[2], ev[3], ev[4], 5.2, ev[6] || 0xff7a22);
          this.bossHazardView.spawn('seismic_slam', ev[2], ev[3], ev[4], {
            radius: 4.5,
            duration: 2.0,
            color: ev[6] || 0xff7a22,
          });
          this.triggerImpactCrater('molten_caldera_slam', ev[2], ev[3], ev[4], 3.2, 0, 3.4, ev[6] || 0xff7a22, false, 0.35);
          this.triggerOrbitalBeam('solar_judgment_pillar', ev[2], ev[3], ev[4], 2.1, 8.8, 2.8, 0, ev[6] || 0xff7a22, false, 0.85);
          this.triggerResonancePulse(
            'solar_flare_ripple',
            ev[2],
            ev[3],
            ev[4],
            Math.atan2(this.player.x - ev[2], this.player.z - ev[4]),
            1.22,
            9.2,
            2.85,
            undefined,
            undefined,
            0.65,
          );
        }
      }
      if (domainEnded && this.batchHasLevelUp) hasVictory = true;
      if (hasTemperCraft && temperBurst && this.ready) {
        this.triggerMasteryBurst(temperBurst.x, temperBurst.y, temperBurst.z, temperBurst.color, 0xffd27a);
        const forgeInf = this.resolveWeaponInfusionKind(this.inv.held()?.k ?? '') ?? 'ember_edge';
        this.grantWeaponInfusionBuff(forgeInf, 16.0);
        this.triggerWorldWeaponInfusionBurst(forgeInf, temperBurst.x, temperBurst.y + 0.85, temperBurst.z, this.player.yaw, 1.35, 0.13, 1.35, 0.95, temperBurst.color > 0 ? temperBurst.color : undefined);
      } else if (this.batchHasLevelUp && !hasVictory && this.ready) {
        this.triggerMasteryBurst(this.player.x, this.player.y, this.player.z);
      }
      if (!hasVictory && bestDrop && this.ready && this.time - this.lastLegendDropAt >= 1.0) {
        this.lastLegendDropAt = this.time;
        const rar = bestDrop.rar;
        this.audio.play('legendary_drop', rar >= 5 ? 0.92 : 0.72, rar >= 6 ? 1.08 : rar === 5 ? 1.0 : 0.92, [bestDrop.x, bestDrop.y, bestDrop.z]);
      }
    });
    this.fx.connect(s);
    this.blocks = new BlockClient({
      vox: this.world.vox, session: s, inv: this.invc, bodies: this.ents, me: this.invc, body: this.player, autoTool: () => cfg.settings.autoTool, loose: (x, y, z) => this.rpg.isLoose(x, y, z),
      view: { burst: (x, y, z, id) => this.fx.burst(BURST.block, x, y, z, id, 0), play: (n, v, r) => this.audio.play(n, v, r), digTick: (x, y, z, id, nx, ny, nz) => this.digTick(x, y, z, id, nx, ny, nz) },
    });
    this.blocks.attach(s);
    this.combat = new Combat({
      player: this.player, interact: this.interact, ents: this.ents, audio: this.audio, win: this.win, toast: (t, c) => this.toast(t, c), swing: (attack = false) => this.onSwing(attack), states: () => this.rpg.ps,
      burst: (x, y, z, id) => { this.fx.burst(BURST.block, x, y, z, id, 0); this.audio.play('break_' + BLOCKS[id].sound, 0.9); },
      onHalo: (sec, color) => { this.haloView.activate(sec, color); },
      onSlash: (step, color, scale) => {
        this.slashArcs.spawnSlash(this.player.ex, this.player.ey - 0.15, this.player.ez, this.player.yaw, this.player.pitch, step, color, scale);
        if (step >= 3) {
          const d = this.player.dir(this.spiritArsenalDir);
          this.triggerPlayerArsenalVolley(d.x, d.y, d.z);
        }
      },
    }, s, this.invc, this.blocks, this.ents);

    // held-item dual-hand view model: both arms stay sculpted and share the held-item material and lighting
    const mat = makeItemMaterial(true); mat.side = THREE.DoubleSide;
    mat.uniforms.uLightDir = { value: this.gfx.handLightDir };   // the hand is drawn in view space
    this.armGeo = buildArm(); this.gripGeo = buildGripArm(); this.leftArmGeo = buildLeftArm();
    this.armMesh = new THREE.Mesh(this.armGeo, mat); this.armMesh.scale.setScalar(0.5); this.armMesh.frustumCulled = false;
    this.armMesh.onBeforeRender = (_r, _s, _c, _g, m) => { (m as THREE.ShaderMaterial).uniforms.uObj.value.set(this.handLight.x, this.handLight.y, this.handLight.z, 0); (m as THREE.ShaderMaterial).uniformsNeedUpdate = true; };
    this.leftArmMesh = new THREE.Mesh(this.leftArmGeo, mat); this.leftArmMesh.scale.setScalar(0.5); this.leftArmMesh.frustumCulled = false;
    this.leftArmMesh.onBeforeRender = (_r, _s, _c, _g, m) => { (m as THREE.ShaderMaterial).uniforms.uObj.value.set(this.handLight.x, this.handLight.y, this.handLight.z, 0); (m as THREE.ShaderMaterial).uniformsNeedUpdate = true; };
    this.itemMesh = new THREE.Mesh(this.armGeo, mat); this.itemMesh.visible = false; this.itemMesh.frustumCulled = false; this.itemMesh.onBeforeRender = (_r, _s, _c, _g, m) => { (m as THREE.ShaderMaterial).uniforms.uObj.value.copy(this.handLight); (m as THREE.ShaderMaterial).uniformsNeedUpdate = true; };
    this.gauntletMesh = new THREE.Mesh(buildSculptedGauntletGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }));
    this.gauntletMesh.position.set(0, 0, 0.08); this.gauntletMesh.visible = false; this.gauntletMesh.frustumCulled = false;
    this.gauntletTrimMesh = new THREE.Mesh(buildSculptedGauntletTrimGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false }));
    this.gauntletTrimMesh.position.set(0, 0, -0.015); this.gauntletTrimMesh.visible = false; this.gauntletTrimMesh.frustumCulled = false;
    this.handGroup.add(this.armMesh, this.gauntletMesh, this.gauntletTrimMesh, this.itemMesh, this.temperAura.group);
    this.leftHandGroup.add(this.leftArmMesh, this.offhandView.group);
    this.leftHandGroup.position.set(-0.44, -0.36, -0.58);
    this.leftHandGroup.rotation.set(0.28, -0.24, 0.18);
    this.leftHandGroup.visible = false;
    this.gfx.handScene.add(this.handGroup, this.leftHandGroup, this.fpOffhand.group);

    this.loading = loadingMenu();
    this.loading.show(this.loadMsg);

    this.input.onLockChange = (locked) => {
      if (locked) { this.audio.unlock(); if (this.paused && !this.menu.open) { this.paused = false; this.hud.setPrompt(null); } }
      else if (!this.input.uiMode && this.ready && !this.stats.dead) this.menu.pause();
    };
    // alt-tabbing away with a window or the chat line open would otherwise leave the world running
    window.addEventListener('blur', () => {
      if (!this.ready || this.stats.dead || this.menu.open) return;
      const con = this.hud.chat.isOpen || performance.now() - this.hud.chat.closedAt < 250;
      if (!this.win.open && !con) return;
      if (con) this.hud.chat.close();
      this.menu.pause(); this.win.close(true);
    });
    // a click on the world resumes after a refused re-lock (Input requests the lock on the same click)
    canvas.addEventListener('mousedown', () => { this.audio.unlock(); if (this.paused && this.ready && !this.menu.open && !this.stats.dead) { this.paused = false; this.hud.setPrompt(null); } });
    // three's own listener, added when the renderer was made, has already set up the new context when this runs
    canvas.addEventListener('webglcontextrestored', () => this.world.gpuRestored());
    window.addEventListener('resize', () => this.gfx.resize());
    window.addEventListener('beforeunload', (e) => {
      void this.save();
      // Ctrl is a sprint key and Ctrl+W closes the tab: ask before closing mid-play (not with a menu open), and whenever
      // something done since the last save would be lost (a server's saves are its own: nothing here says so); never in an
      // automated run
      if (!cfg.quick && ((this.ready && this.input.locked && !this.stats.dead) || (s.local && s.unsaved))) { e.preventDefault(); e.returnValue = ''; }
    });
    // hiding stands the world still at once, even in the middle of a script; the script's next frame starts it again
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.drivenAt = -Infinity; void this.save(); } this.syncPause(); });

    if (s.local) s.clock = this.ents.clock = () => (this.pausedAt || performance.now()) - this.heldMs;
    s.mover = () => this.moveState();
    s.on('welcome', (m) => this.onWelcome(m));
    s.on('tp', (m) => this.onTp(m));
    s.on('stats', (m) => {
      if (this.lastPlayerLevel > 0 && m.level > this.lastPlayerLevel && this.ready) {
        this.triggerMasteryBurst(this.player.x, this.player.y, this.player.z);
      }
      this.lastPlayerLevel = m.level;
    });
    s.on('hurt', (m) => this.onHurt(m));
    s.on('dead', (m) => this.onDead(m));
    s.on('flags', (m) => {
      for (const f of m.add) {
        const wasSet = this.flags.has(f);
        this.flags.add(f);
        const k = /^cx:site:(\w+)\.seen$/.exec(f);
        if (k) this.cameOn(k[1]);
        const domBoss = !wasSet ? DOMAIN_BOSS_BY_FLAG[f] : undefined;
        if (domBoss && this.ready) this.triggerBossVictory(domBoss, true);
      }
      for (const f of m.del) this.flags.delete(f);
      this.gfx.atlas.setBroken(this.flags.has(BROKEN_FLAG));
    });
    s.on('quest', (m) => { this.quest = m.index; });
    s.on('time', (m) => { this.clock = m.clock; });
    s.on('event', (m) => { this.event = { a: m.a, k: m.k, g: m.g }; });
    s.on('cmdr', (m) => { const f = this.cmds.get(m.id); if (f) { this.cmds.delete(m.id); f(m.text); } });
    s.on('saved', (m) => this.onSaved(m));
    s.on('error', (m) => { this.ready = false; this.showLoading(m.msg || tx('error:closed')); });
    this.invc.onOpen = (m, box) => {
      const n = m.mode === 'shop' ? (m.npc === 'fire' ? FIRE_SHOP : NPCS.find((q) => q.key === m.npc)) : undefined;
      if (m.mode === 'forge' && box?.kind === 'forge') { this.audio.play('click'); this.win.show('forge', { forge: box }); }
      else if (m.mode === 'chest' && box?.kind === 'chest') { this.audio.play('chest'); this.openChestAt = [box.x, box.y, box.z]; this.win.show('chest', { chest: box.s, at: [box.x, box.y, box.z] }); }
      else if (m.mode === 'bench' && box?.kind === 'bench') { this.audio.play('click'); this.win.show('bench', { bench: box }); }
      else if (n) { this.audio.play('click'); this.win.show('shop', { shop: n, said: m.said }); }
      // nothing to show for it: the host must not go on holding a window this client never opened
      else this.invc.send({ o: 'close' });
    };
    this.invc.onEnded = () => this.win.ended();
    this.invc.onFlight = (on) => { this.player.flying = on; };

    this.player.frozen = true;
    this.applySettings();
  }

  // ---- what the host tells this client of itself ----
  /** A new connection, or the same one bound again: every mirror starts over, the world is emptied and loaded afresh. */
  private onWelcome(m: S2COf<'welcome'>): void {
    const p = this.player, cfg = this.cfg;
    if (this.boot && this.boot !== m.boot) this.toast(tx('toast:restarted'));
    this.boot = m.boot; this.slot = m.you.slot;
    this.seed = m.world.seed; this.gen = m.world.gen; this.seedText = m.world.seedText; this.worldName = m.world.name;
    this.flags = new Set(m.flags); this.gfx.atlas.setBroken(this.flags.has(BROKEN_FLAG)); this.clock = m.clock; this.quest = m.quest; this.event = m.event; this.worldSpawn = m.spawn; this.dim = m.dim;
    this.pedestals.setAll(m.pedestals ?? [], m.dim);
    this.trophyGallery.setDim(m.dim); this.trophySyncT = 0; this.trophyInvRev = -1; this.trophyFlagsN = -1; this.trophyTownRev = -1; this.trophyProgressRev = -1; this.trophyPylonsRev = -1; this.reliquaryMask = -1; this.reliquaryEntries.length = 0; this.reliquaryGallery.clear(); this.reliquaryGallery.group.visible = false;
    this.ziplinePosts = (m.ziplines ?? []).map((q) => [...q] as ZiplinePost);
    this.ziplineView.setPosts(this.ziplinePosts, m.dim);
    this.zipRide = null;
    this.mswPhase = this.tmpPhase = this.solPhase = this.frsPhase = this.vdbPhase = 1; this.moonswordView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
    this.tempestView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
    this.solarView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
    this.frostView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
    this.voidView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
    this.awakening = null;
    this.resCharge = 0; p.mount = null;
    if (this.win.open) this.win.ended();
    this.climate = new Climate(m.world.seed);
    this.world.seed = m.world.seed; this.world.gen = m.world.gen;
    this.world.setDim(m.dim, DIMS[m.dim].hasSky); this.world.setView(cfg.settings.gfx.renderDist, DIMS[m.dim].fogScale);
    p.frozen = true; p.flying = false;
    p.teleport(m.pos[0], m.pos[1], m.pos[2]); p.yaw = m.pos[3]; p.pitch = m.pos[4];
    this.tpId = m.tp; this.readySent = -1; this.ready = false; this.joined = true;
    this.portalT = 0; this.portalArmed = false; this.portalA = 0; this.portalGold = false; this.hud.setPortal(0, false);
    this.cutscene.stop(); this.slash.clear(); this.beamView.clear(); this.trialView.clear(); this.eventSkyView.clear(); this.portalView.clear(); this.altarView.clear(); this.lootBeams.clear(); this.chestView.clear(); this.floraView.clear(); this.landmarkPropsView.clear(); this.liquidVfxView.clear(); this.oreVeinView.clear(); this.ambientWorldView.clear(); this.arenaPropsView.clear(); this.townAccentsView.clear(); this.dungeonPropsView.clear(); this.wayfarerStructures.clear(); this.wayfarerStructures.group.visible = false; this.resetWayfarerSync(m.dim === 2 ? m.pos[0] : 0, m.dim === 2 ? m.pos[2] : 0); this.portalGateways.clear(); this.portalGateways.group.visible = false; this.resetPortalGatewaySync(m.pos[0], m.pos[1], m.pos[2]); this.shrineMonuments.clear(); this.shrineMonuments.group.visible = false; this.resetShrineMonumentSync(m.dim === 2 ? m.pos[0] : 0, m.dim === 2 ? m.pos[2] : 0); this.ritualBanners.clear(); this.ritualBanners.group.visible = false; this.resetRitualBannerSync(m.pos[0], m.pos[1], m.pos[2]); this.guardianStatues.clear(); this.guardianStatues.group.visible = false; this.resetGuardianStatueSync(m.pos[0], m.pos[1], m.pos[2]); this.awakeningOrbs.clear(); this.awakeningOrbs.group.visible = false; this.awakeningOrbs.clearHeroPosition(); this.resetAwakeningOrbSync(m.pos[0], m.pos[1], m.pos[2]); this.townMarket.clear(); this.townMarket.group.visible = false; this.resetTownMarketSync(); this.biomeRuins.clear(); this.biomeRuins.group.visible = false; this.resetBiomeRuinSync(m.pos[0], m.pos[1], m.pos[2]); this.dungeonTraps.clear(); this.dungeonTraps.group.visible = false; this.resetDungeonTrapSync(m.pos[0], m.pos[1], m.pos[2]); this.treasureChestsView.clear(); this.treasureChestsView.group.visible = false; this.resetTreasureChestSync(m.pos[0], m.pos[1], m.pos[2]); this.campShrinesView.clear(); this.campShrinesView.group.visible = false; this.resetCampShrineSync(m.pos[0], m.pos[1], m.pos[2]); this.guildWorkshopsView.clear(); this.guildWorkshopsView.group.visible = false; this.resetGuildWorkshopSync(m.pos[0], m.pos[1], m.pos[2]); this.trophyMonumentsView.clear(); this.trophyMonumentsView.group.visible = false; this.resetTrophyMonumentSync(m.pos[0], m.pos[1], m.pos[2], true); this.waybeaconsView.clear(); this.waybeaconsView.group.visible = false; this.resetWaybeaconSync(m.pos[0], m.pos[1], m.pos[2], true); this.skyDocksView.clear(); this.skyDocksView.group.visible = false; this.resetSkyDockSync(m.pos[0], m.pos[1], m.pos[2]); this.citadelRelicsView.clear(); this.citadelRelicsView.group.visible = false; this.resetCitadelRelicSync(m.pos[0], m.pos[1], m.pos[2]); this.sanctuaryBridgesView.clear(); this.sanctuaryBridgesView.group.visible = false; this.resetSanctuaryBridgeSync(m.pos[0], m.pos[1], m.pos[2]); this.astralObservatoriesView.clear(); this.astralObservatoriesView.group.visible = false; this.resetAstralObservatorySync(m.pos[0], m.pos[1], m.pos[2]); this.citadelGatesView.clear(); this.citadelGatesView.group.visible = false; this.resetCitadelGateSync(m.pos[0], m.pos[1], m.pos[2]); this.sanctuaryFountainsView.clear(); this.sanctuaryFountainsView.group.visible = false; this.resetSanctuaryFountainSync(m.pos[0], m.pos[1], m.pos[2]); this.clockTowersView.clear(); this.clockTowersView.group.visible = false; this.resetClockTowerSync(m.pos[0], m.pos[1], m.pos[2]); this.warMonumentsView.clear(); this.warMonumentsView.group.visible = false; this.resetWarMonumentSync(m.pos[0], m.pos[1], m.pos[2]); this.sanctuaryPavilionsView.clear(); this.sanctuaryPavilionsView.group.visible = false; this.resetSanctuaryPavilionSync(m.pos[0], m.pos[1], m.pos[2]); this.weaponInfusions.clear(); this.handWeaponInfusion.clear(); this.resetWeaponInfusions(); this.echoResonance.clear(); this.resetEchoResonanceState(); this.impactCraters.clear(); this.resetImpactCraterState(); this.orbitalBeamVfx.clear(); this.orbitalBeamVfx.group.visible = false; this.resetOrbitalBeamState(); this.domainNovaVfx.clear(); this.domainNovaVfx.group.visible = false; this.resetDomainNovaState(); this.guardianShieldVfx.clear(); this.guardianShieldVfx.group.visible = false; this.resetGuardianShieldState(); this.arcTetherVfx.clear(); this.arcTetherVfx.group.visible = false; this.resetArcTetherState(); this.spiritArsenalVfx.clear(); this.spiritArsenalVfx.group.visible = false; this.resetSpiritArsenalState(); this.bladeWaveVfxView.clear(); this.bladeWaveVfxView.group.visible = false; this.resetBladeWaveState(); this.celestialSummonVfx.clear(); this.celestialSummonVfx.group.visible = false; this.resetCelestialSummonState(); this.sigilFieldVfx.clear(); this.sigilFieldVfx.group.visible = false; this.resetSigilFieldState(); this.meteorBarrageVfx.clear(); this.meteorBarrageVfx.group.visible = false; this.resetMeteorBarrageState(); this.riftTearVfx.clear(); this.riftTearVfx.group.visible = false; this.resetRiftTearState(); this.parryBurstVfx.clear(); this.parryBurstVfx.group.visible = false; this.resetParryBurstState(); this.astralChainVfx.clear(); this.astralChainVfx.group.visible = false; this.resetAstralChainState(); this.executionBurstVfx.clear(); this.executionBurstVfx.group.visible = false; this.resetExecutionBurstState(); this.resonancePulseVfx.clear(); this.resonancePulseVfx.group.visible = false; this.resetResonancePulseState(); this.phantomSlashVfx.clear(); this.phantomSlashVfx.group.visible = false; this.resetPhantomSlashState(); this.openChestAt = null; this.skyShrineView.clear(); this.monolithView.clear(); this.weatherView.clear(); this.celestialView.clear(); this.bossHazardView.clear(); this.bossAscensionVfx.clear(); this.combatFinishers.clear(); this.mobilityVfx.clear(); this.pendingWarpRibbon = false; this.lastMobilityVfxAt.air_dash_ring = this.lastMobilityVfxAt.wing_launch_burst = this.lastMobilityVfxAt.dive_slam_crater = this.lastMobilityVfxAt.warp_blink_ribbon = -1e9; this.spellCircles.clear(); this.lastReactionKind = ''; this.lastReactionAt = -1e9; this.lastSkillCastKey = ''; this.lastSkillCastAt = -1e9; this.lastStaggerTelemetryAt = -1e9; resetCombatTelemetryState(); this.staggeredMobIds.clear(); this.seenStaggeredIds.clear(); this.pinnedMobIds.clear(); this.seenPinnedIds.clear(); this.batchHadRiposte = false; this.lastFinisherAt.parry_clash = this.lastFinisherAt.crit_cleave = this.lastFinisherAt.riposte_break = this.lastFinisherAt.void_execute = -1e9; this.statusAuras.clear(); this.playerAegisT = 0; this.playerFrostWardT = 0; this.domainBossPos.clear(); this.lastPlayerLevel = 0; this.lastMasteryBurstAt = -1e9; this.fpOffhand.clear(); this.deflectK = 0; this.mswAtk = this.tmpAtk = this.solAtk = this.frsAtk = this.vdbAtk = 0; this.lastBossAtkKind = ''; this.lastBossAtkWind = 0; this.lastBossHazardAt = -1e9; this.deathFx.clear(); this.combatVfx.clear(); this.castAuraView.clear(); this.castChargeT = 0; this.lastHitAt = -1e9; this.lastSlamAt = -1e9; this.wasInUpdraft = false; this.updraftSfxCd = 0; this.lastLightningCount = 0; this.lastLightningFlash = 0; this.thunderSfxCd = 0; this.lastLegendDropAt = -1e9; this.lastVictoryFanfareAt = -1e9; this.lastWaystoneWarpAt = -1e9; this.wingFlapCd = 0; this.wasGliding = 0; this.mountGallopCd = 0; this.lastEchoKey = null; this.echoInitSynced = false; this.wasEchoStriking = false; this.lastEchoSummonAt = -1e9; this.bossStartAt.clear(); this.bossKillCount.clear(); this.lastBossVictoryAt.clear(); this.trialActive = false; this.trialWave = 0; this.lastTrialHornAt = -1e9; this.trialStartAt = -1; this.lastTrialVictoryAt = -1e9; this.worldEventPos = null; this.batchHasLevelUp = false; this.batchTrialGrade = null; this.batchTrialSub = ''; this.gfx.bossVfx.clear(); this.gfx.setBossAtmo(null, 0);
    this.seenDims.clear(); this.seenDims.add(m.dim); this.pendingRealmCine = 0;
    this.showLoading(tx('realm:raising'));
  }
  /** The host moved the player. A crossing swaps the world; `load` puts up the loading screen until the place is meshed. */
  private onTp(m: S2COf<'tp'>): void {
    const p = this.player, cfg = this.cfg;
    const prevDim = this.dim;
    const prevX = p.x, prevZ = p.z;
    const wasReady = this.everReady;
    this.tpId = m.id;
    if (m.dim !== this.dim) {
      this.win.close(); p.frozen = true; this.cutscene.stop(); this.slash.clear(); this.beamView.clear(); this.trialView.clear(); this.eventSkyView.clear(); this.portalView.clear(); this.altarView.clear(); this.lootBeams.clear(); this.chestView.clear(); this.floraView.clear(); this.landmarkPropsView.clear(); this.liquidVfxView.clear(); this.oreVeinView.clear(); this.ambientWorldView.clear(); this.arenaPropsView.clear(); this.townAccentsView.clear(); this.dungeonPropsView.clear(); this.wayfarerStructures.clear(); this.wayfarerStructures.group.visible = false; this.resetWayfarerSync(m.dim === 2 ? m.x : 0, m.dim === 2 ? m.z : 0); this.portalGateways.clear(); this.portalGateways.group.visible = false; this.resetPortalGatewaySync(m.x, m.y, m.z); this.shrineMonuments.clear(); this.shrineMonuments.group.visible = false; this.resetShrineMonumentSync(m.dim === 2 ? m.x : 0, m.dim === 2 ? m.z : 0); this.ritualBanners.clear(); this.ritualBanners.group.visible = false; this.resetRitualBannerSync(m.x, m.y, m.z); this.guardianStatues.clear(); this.guardianStatues.group.visible = false; this.resetGuardianStatueSync(m.x, m.y, m.z); this.awakeningOrbs.clear(); this.awakeningOrbs.group.visible = false; this.awakeningOrbs.clearHeroPosition(); this.resetAwakeningOrbSync(m.x, m.y, m.z); this.townMarket.clear(); this.townMarket.group.visible = false; this.resetTownMarketSync(); this.biomeRuins.clear(); this.biomeRuins.group.visible = false; this.resetBiomeRuinSync(m.x, m.y, m.z); this.dungeonTraps.clear(); this.dungeonTraps.group.visible = false; this.resetDungeonTrapSync(m.x, m.y, m.z); this.treasureChestsView.clear(); this.treasureChestsView.group.visible = false; this.resetTreasureChestSync(m.x, m.y, m.z); this.campShrinesView.clear(); this.campShrinesView.group.visible = false; this.resetCampShrineSync(m.x, m.y, m.z); this.guildWorkshopsView.clear(); this.guildWorkshopsView.group.visible = false; this.resetGuildWorkshopSync(m.x, m.y, m.z); this.trophyMonumentsView.clear(); this.trophyMonumentsView.group.visible = false; this.resetTrophyMonumentSync(m.x, m.y, m.z, false); this.waybeaconsView.clear(); this.waybeaconsView.group.visible = false; this.resetWaybeaconSync(m.x, m.y, m.z, false); this.skyDocksView.clear(); this.skyDocksView.group.visible = false; this.resetSkyDockSync(m.x, m.y, m.z); this.citadelRelicsView.clear(); this.citadelRelicsView.group.visible = false; this.resetCitadelRelicSync(m.x, m.y, m.z); this.sanctuaryBridgesView.clear(); this.sanctuaryBridgesView.group.visible = false; this.resetSanctuaryBridgeSync(m.x, m.y, m.z); this.astralObservatoriesView.clear(); this.astralObservatoriesView.group.visible = false; this.resetAstralObservatorySync(m.x, m.y, m.z); this.citadelGatesView.clear(); this.citadelGatesView.group.visible = false; this.resetCitadelGateSync(m.x, m.y, m.z); this.sanctuaryFountainsView.clear(); this.sanctuaryFountainsView.group.visible = false; this.resetSanctuaryFountainSync(m.x, m.y, m.z); this.clockTowersView.clear(); this.clockTowersView.group.visible = false; this.resetClockTowerSync(m.x, m.y, m.z); this.warMonumentsView.clear(); this.warMonumentsView.group.visible = false; this.resetWarMonumentSync(m.x, m.y, m.z); this.sanctuaryPavilionsView.clear(); this.sanctuaryPavilionsView.group.visible = false; this.resetSanctuaryPavilionSync(m.x, m.y, m.z); this.weaponInfusions.clear(); this.handWeaponInfusion.clear(); this.resetWeaponInfusions(); this.echoResonance.clear(); this.resetEchoResonanceState(); this.impactCraters.clear(); this.resetImpactCraterState(); this.orbitalBeamVfx.clear(); this.orbitalBeamVfx.group.visible = false; this.resetOrbitalBeamState(); this.domainNovaVfx.clear(); this.domainNovaVfx.group.visible = false; this.resetDomainNovaState(); this.guardianShieldVfx.clear(); this.guardianShieldVfx.group.visible = false; this.resetGuardianShieldState(); this.arcTetherVfx.clear(); this.arcTetherVfx.group.visible = false; this.resetArcTetherState(); this.spiritArsenalVfx.clear(); this.spiritArsenalVfx.group.visible = false; this.resetSpiritArsenalState(); this.bladeWaveVfxView.clear(); this.bladeWaveVfxView.group.visible = false; this.resetBladeWaveState(); this.celestialSummonVfx.clear(); this.celestialSummonVfx.group.visible = false; this.resetCelestialSummonState(); this.sigilFieldVfx.clear(); this.sigilFieldVfx.group.visible = false; this.resetSigilFieldState(); this.meteorBarrageVfx.clear(); this.meteorBarrageVfx.group.visible = false; this.resetMeteorBarrageState(); this.riftTearVfx.clear(); this.riftTearVfx.group.visible = false; this.resetRiftTearState(); this.parryBurstVfx.clear(); this.parryBurstVfx.group.visible = false; this.resetParryBurstState(); this.astralChainVfx.clear(); this.astralChainVfx.group.visible = false; this.resetAstralChainState(); this.executionBurstVfx.clear(); this.executionBurstVfx.group.visible = false; this.resetExecutionBurstState(); this.resonancePulseVfx.clear(); this.resonancePulseVfx.group.visible = false; this.resetResonancePulseState(); this.phantomSlashVfx.clear(); this.phantomSlashVfx.group.visible = false; this.resetPhantomSlashState(); this.openChestAt = null; this.skyShrineView.clear(); this.monolithView.clear(); this.weatherView.clear(); this.celestialView.clear(); this.bossHazardView.clear(); this.bossAscensionVfx.clear(); this.combatFinishers.clear(); this.mobilityVfx.clear(); this.pendingWarpRibbon = false; this.spellCircles.clear(); this.staggeredMobIds.clear(); this.seenStaggeredIds.clear(); this.pinnedMobIds.clear(); this.seenPinnedIds.clear(); this.batchHadRiposte = false; this.statusAuras.clear(); this.playerAegisT = 0; this.playerFrostWardT = 0; this.domainBossPos.clear(); this.fpOffhand.clear(); this.deflectK = 0; this.mswAtk = this.tmpAtk = this.solAtk = this.frsAtk = this.vdbAtk = 0; this.lastBossAtkKind = ''; this.lastBossAtkWind = 0; this.lastBossHazardAt = -1e9; this.deathFx.clear(); this.combatVfx.clear(); this.castAuraView.clear(); this.castChargeT = 0; this.lastHitAt = -1e9; this.lastSlamAt = -1e9; this.wasInUpdraft = false; this.updraftSfxCd = 0; this.lastLightningCount = 0; this.lastLightningFlash = 0; this.thunderSfxCd = 0; this.lastLegendDropAt = -1e9; this.wingFlapCd = 0; this.wasGliding = 0; this.mountGallopCd = 0; this.wasEchoStriking = false; this.bossStartAt.clear(); this.trialActive = false; this.trialWave = 0; this.lastTrialHornAt = -1e9; this.trialStartAt = -1; this.worldEventPos = null; this.batchHasLevelUp = false; this.batchTrialGrade = null; this.batchTrialSub = ''; this.gfx.bossVfx.clear(); this.gfx.setBossAtmo(null, 0);
      this.dim = m.dim;
      this.pedestals.setDim(m.dim);
      this.trophyGallery.setDim(m.dim); this.reliquaryEntries.length = 0; this.reliquaryGallery.clear(); this.reliquaryGallery.group.visible = false; this.reliquaryMask = -1; if (m.dim === 0) { this.trophySyncT = 0; this.trophyInvRev = -1; this.trophyFlagsN = -1; this.trophyTownRev = -1; this.trophyProgressRev = -1; this.trophyPylonsRev = -1; }
      this.ziplineView.setPosts(this.ziplinePosts, m.dim);
      this.zipRide = null;
      this.domainShift.endDomain();
      this.mswPhase = this.tmpPhase = this.solPhase = this.frsPhase = this.vdbPhase = 1; this.moonswordView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
      this.tempestView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
      this.solarView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
      this.frostView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
      this.voidView.sync(false, 0, 1, 0, 0, 0, 0, 0, 0, 0);
      this.resCharge = 0; p.mount = null;
      if (m.dim > 0 && !this.seenDims.has(m.dim) && !this.cfg.det && !this.cfg.quick) { this.seenDims.add(m.dim); this.pendingRealmCine = m.dim; }
      this.world.setDim(m.dim, DIMS[m.dim].hasSky); this.world.setView(cfg.settings.gfx.renderDist, DIMS[m.dim].fogScale);
      this.portalT = 0; this.portalArmed = false; this.portalA = 0; this.portalGold = false; this.hud.setPortal(0, false);
    }
    p.teleport(m.x, m.y, m.z);
    if (m.yaw !== undefined) p.yaw = m.yaw;
    if (m.pitch !== undefined) p.pitch = m.pitch;
    if (m.load) {
      this.domainNovaVfx.clear(); this.domainNovaVfx.group.visible = false; this.resetDomainNovaState();
      this.arcTetherVfx.clear(); this.arcTetherVfx.group.visible = false; this.resetArcTetherState();
      this.spiritArsenalVfx.clear(); this.spiritArsenalVfx.group.visible = false; this.resetSpiritArsenalState(); this.bladeWaveVfxView.clear(); this.bladeWaveVfxView.group.visible = false; this.resetBladeWaveState(); this.celestialSummonVfx.clear(); this.celestialSummonVfx.group.visible = false; this.resetCelestialSummonState(); this.sigilFieldVfx.clear(); this.sigilFieldVfx.group.visible = false; this.resetSigilFieldState(); this.meteorBarrageVfx.clear(); this.meteorBarrageVfx.group.visible = false; this.resetMeteorBarrageState(); this.riftTearVfx.clear(); this.riftTearVfx.group.visible = false; this.resetRiftTearState(); this.parryBurstVfx.clear(); this.parryBurstVfx.group.visible = false; this.resetParryBurstState(); this.astralChainVfx.clear(); this.astralChainVfx.group.visible = false; this.resetAstralChainState(); this.executionBurstVfx.clear(); this.executionBurstVfx.group.visible = false; this.resetExecutionBurstState(); this.resonancePulseVfx.clear(); this.resonancePulseVfx.group.visible = false; this.resetResonancePulseState(); this.phantomSlashVfx.clear(); this.phantomSlashVfx.group.visible = false; this.resetPhantomSlashState();
      if (this.everReady && this.time - this.lastWaystoneWarpAt >= 0.8) {
        this.lastWaystoneWarpAt = this.time;
        this.audio.play('waystone_warp', 0.88, 1.0);
      }
      if (wasReady && m.dim === prevDim) {
        const dx = m.x - prevX, dz = m.z - prevZ;
        this.pendingWarpRibbon = true;
        this.pendingWarpYaw = dx * dx + dz * dz > 0.25 ? Math.atan2(dx, dz) : p.yaw + Math.PI;
      }
      this.wingFlapCd = 0; this.wasGliding = 0; this.mountGallopCd = 0;
      if (this.win.open) this.win.close();
      this.ready = false; p.frozen = true; this.readySent = -1; this.showLoading(m.msg ?? this.loadMsg);
      return;
    }
    if (wasReady && m.dim === prevDim) {
      const dx = m.x - prevX, dz = m.z - prevZ;
      const d2 = dx * dx + dz * dz;
      if (this.pendingWarpRibbon || d2 >= 4.0) {
        const warpYaw = d2 > 0.25 ? Math.atan2(dx, dz) : (this.pendingWarpRibbon ? this.pendingWarpYaw : p.yaw + Math.PI);
        this.pendingWarpRibbon = false;
        this.triggerMobilityVfx('warp_blink_ribbon', m.x, m.y + 1.0, m.z, warpYaw, 1.55);
      }
    }
    if (this.ready) return;
    p.frozen = false; this.ready = true; this.everReady = true; this.moveT = MOVE_EVERY;
    if (cfg.canSave === false && !this.noSaveWarned) { this.noSaveWarned = true; this.hud.showBanner(tx('error:no_save'), noSaveText(cfg.noSave).banner, TONE.refused); }
    this.loading.hide();
    if (this.pendingRealmCine > 0) {
      const id = this.pendingRealmCine === 1 ? 'dim1' : 'dim2';
      this.pendingRealmCine = 0;
      this.cutscene.play(id, p.x, p.y, p.z, p.x, p.y + p.eye, p.z, this.gfx.camera);
    }
  }
  /** What the map is drawn from (docs/rpg/DESIGN.md 10.9). */
  mapInput(tab: 0 | 1 | 2 | string = this.dim as 0 | 1 | 2, scale: 8 | 4 | 2 = 4): MapModel {
    const p = this.player, so = this.hud.social;
    return mapModel({ seed: this.seed, gen: this.gen, climate: this.climate, rpg: this.rpg, members: so.list(), pings: so.pings, me: { dim: this.dim, x: p.x, z: p.z, yaw: p.yaw },
      bed: this.spawn, fall: this.deathAt, flags: this.flags, tab, scale, players: this.ents.players, inv: this.invc.inv, recallT: this.invc.recallT });
  }
  private onHurt(m: S2COf<'hurt'>): void {
    const p = this.player, st = this.stats;
    if (m.dodged) {
      this.audio.play('perfect_dodge', 0.9, 1.08);
      this.hud.combatCallout('dodge');
      return;
    }
    if (m.cause === 'fall') { this.hud.flashHurt(); this.audio.play('hurt'); p.shake(0.4); return; }
    if (m.cause === 'lava') { this.hud.flashHurt(); this.audio.play('fizz'); return; }
    if (m.cause === 'burning') { this.hud.flashHurt(); return; }
    if (m.cause === 'void') { this.hud.flashHurt(); this.audio.play('teleport'); return; }
    // where the blow came from, in view space: forward is (-sin yaw, -cos yaw), right is (cos yaw, -sin yaw)
    const sx = m.fx - p.x, sz = m.fz - p.z, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    if (this.playerShieldActive) {
      this.triggerPlayerShieldRipple(sx, 0.28, sz, clamp(0.5 + m.dmg / Math.max(1, st.maxHp), 0.5, 1.0), false);
      const blockParryKind = this.resolvePlayerParryBurstKind(this.inv.held()?.k ?? '');
      this.triggerParryBurst(
        blockParryKind,
        p.x,
        Math.max(p.y + 1.25, p.y + p.eye - 0.26),
        p.z,
        sx,
        0.1,
        sz,
        p.yaw + Math.PI,
        1.05,
        0.88,
        1.25,
        undefined,
        undefined,
        p.y,
        0.24,
      );
    }
    this.hud.flashHurt(Math.hypot(sx, sz) < 0.05 ? undefined : Math.atan2(cy * sx - sy * sz, -sy * sx - cy * sz));
    p.shake(Math.min(0.7, 0.25 + m.dmg / st.maxHp)); this.audio.play('hurt');
    knockBody(p, m.fx, m.fz, m.knock, st.d.knockRes, oldPlanted(st));
  }
  private onDead(m: S2COf<'dead'>): void {
    this.cutscene.stop();
    this.playerAegisT = 0; this.playerFrostWardT = 0;
    if (this.playerShieldActive) {
      this.playerShieldActive = false;
      this.guardianShieldVfx.shatterShield('player_ward');
    }
    this.spiritArsenalVfx.clear();
    this.spiritArsenalVfx.group.visible = false;
    this.resetSpiritArsenalState();
    const c = m.cause, st = this.stats;
    // the snapshot that says so too may be a few ticks behind this message
    st.dead = this.invc.dead = true; st.hp = 0;
    if (c === '') { this.menu.death(tx('fall:cause.none'), 0); this.win.close(true); return; }
    this.audio.play('death');
    const line = c === 'fall' ? tx('fall:cause.fall') : c === 'lava' ? tx('fall:cause.lava') : c === 'void' ? tx('fall:cause.void') : c === 'hunger' ? tx('fall:cause.hunger') : c === 'burning' || c === 'arm' ? tx('fall:cause.' + c) : c === SHOT ? tx('fall:cause.shot') : tx('fall:cause.slain', { name: c });
    this.menu.death(line, m.lost, tx('fall:at', { x: m.at[1], y: m.at[2], z: m.at[3] }));
    this.win.close(true);
  }
  private onSaved(m: S2COf<'saved'>): void {
    if (m.ok) { this.lastSave = Date.now(); if (this.cfg.canSave !== false) this.hud.saved(); }
    else if (performance.now() - this.saveFailT > 60000) { this.saveFailT = performance.now(); this.toast(tx('error:save_failed'), TONE.refused); }
    const w = this.saveWaiters;
    this.saveWaiters = [];
    for (const f of w) f();
  }
  /** Where the body is now, as a movement message reports it. `jumped`: the body has jumped since the last one sent. */
  private moveState(): MoveState {
    const p = this.player, s = this.session, m = this.mv;
    if (s.lastMove !== this.moveMark) { this.moveMark = s.lastMove; this.jumpsSent = this.jumpsSeen; }
    this.jumpsSeen = p.jumps;
    m.tp = this.tpId; m.x = p.x; m.y = p.y; m.z = p.z; m.vx = p.vx; m.vy = p.vy; m.vz = p.vz; m.yaw = p.yaw; m.pitch = p.pitch;
    m.flags = moveFlags(p, p.jumps !== this.jumpsSent, this.combat.useCd > 0, this.win.open);
    return m;
  }

  applySettings(): void {
    const s = this.cfg.settings;
    this.gfx.applySettings(s.gfx);
    this.world.setView(s.gfx.renderDist, DIMS[this.dim].fogScale);
    this.audio.setVolumes(s.sfx, s.music);
    this.input.raw = s.rawMouse;
  }
  start(): void { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  stop(): void { cancelAnimationFrame(this.raf); }
  dispose(): void {
    this.stop();
    this.celestialView.dispose();
    this.bossHazardView.dispose();
    this.bossAscensionVfx.dispose();
    this.combatFinishers.dispose();
    this.mobilityVfx.dispose();
    this.spellCircles.dispose();
    this.weaponInfusions.dispose();
    this.handWeaponInfusion.dispose();
    this.echoResonance.dispose();
    this.impactCraters.dispose();
    this.orbitalBeamVfx.dispose();
    this.domainNovaVfx.dispose();
    this.guardianShieldVfx.dispose();
    this.arcTetherVfx.dispose();
    this.spiritArsenalVfx.dispose();
    this.bladeWaveVfxView.dispose();
    this.celestialSummonVfx.dispose();
    this.sigilFieldVfx.dispose();
    this.meteorBarrageVfx.dispose();
    this.riftTearVfx.dispose();
    this.parryBurstVfx.dispose();
    this.astralChainVfx.dispose();
    this.executionBurstVfx.dispose();
    this.resonancePulseVfx.dispose();
    this.phantomSlashVfx.dispose();
    this.statusAuras.dispose();
    this.fpOffhand.dispose();
    this.weatherView.dispose();
    this.monolithView.dispose();
    this.skyShrineView.dispose();
    this.portalView.dispose();
    this.eventSkyView.dispose();
    this.trialView.dispose();
    this.stationView.dispose();
    this.altarView.dispose();
    this.lootBeams.dispose(); this.chestView.dispose(); this.floraView.dispose(); this.landmarkPropsView.dispose(); this.liquidVfxView.dispose(); this.oreVeinView.dispose(); this.ambientWorldView.dispose(); this.arenaPropsView.dispose(); this.townAccentsView.dispose(); this.dungeonPropsView.dispose(); this.wayfarerStructures.dispose(); this.portalGateways.dispose(); this.shrineMonuments.dispose(); this.ritualBanners.dispose(); this.guardianStatues.dispose(); this.awakeningOrbs.dispose(); this.townMarket.dispose(); this.biomeRuins.dispose(); this.dungeonTraps.dispose(); this.treasureChestsView.dispose(); this.campShrinesView.dispose(); this.guildWorkshopsView.dispose(); this.trophyMonumentsView.dispose(); this.waybeaconsView.dispose(); this.skyDocksView.dispose(); this.citadelRelicsView.dispose(); this.sanctuaryBridgesView.dispose(); this.astralObservatoriesView.dispose(); this.citadelGatesView.dispose(); this.sanctuaryFountainsView.dispose(); this.clockTowersView.dispose(); this.warMonumentsView.dispose(); this.sanctuaryPavilionsView.dispose();
    this.trophyGallery.dispose();
    this.reliquaryGallery.dispose();
    this.deathFx.dispose();
    this.npcEmotes.dispose();
    this.beamView.dispose();
    this.temperAura.dispose();
    this.offhandView.dispose();
    this.combatJuice.dispose();
    this.combatVfx.dispose();
    this.castAuraView.dispose();
    this.ambientFx.dispose();
    this.voidView.dispose();
    this.frostView.dispose();
    this.solarView.dispose();
    this.tempestView.dispose();
    this.moonswordView.dispose();
    this.domainShift.dispose();
  }

  // ---- small services the windows, the menus and the HUD call ----------------------------------------------
  toast(text: string, color?: string): void { if (text) this.hud.toast(text, color); }
  /** The crew has come on a site of `key`: its line goes under the compass for a player who stands at one. The host's
   *  test is run again here, with room for the steps between its check and this message. */
  private cameOn(key: string): void {
    const p = this.player, line = siteSight(key);
    if (line && standsAt(key, this.dim, p.x, p.y, p.z, this.seed, this.climate, this.gen, 8, (x, y, z) => this.world.getBlock(x, y, z))) { this.hud.sight(line); this.audio.play('landmark_discover', 0.85, 1); }
  }
  respawn(): void { this.session.send({ t: 'respawn' }); }
  /** A solo host on its own clock stands still while the game is paused or the tab is hidden, as a world stepped by this
   *  page's frames does; the clock the entity store reads stands still with it. A hidden tab whose frames a script runs is
   *  driven as a world this page steps would be, and goes on. */
  private syncPause(): void {
    if (this.cfg.step || !this.session.local) return;
    const on = this.paused || (document.hidden && performance.now() - this.drivenAt > DRIVEN_MS);
    if (on === this.hostPaused) return;
    const now = performance.now();
    this.hostPaused = on;
    if (on) this.pausedAt = now; else { this.heldMs += now - this.pausedAt; this.pausedAt = 0; }
    this.session.send({ t: 'pause', on });
  }
  /** A command line for the host (the chat line, and the test harness). Settles with the host's reply. */
  cmd(text: string): Promise<string> {
    const p = this.player, d = p.dir(this.v), live = this.ents.boss();
    const local = this.cutscene.handleCommand(text, p.x, p.y + p.eye, p.z, d.x, d.z, this.gfx.camera, live ? { x: live.x, y: live.y, z: live.z, key: live.def.key } : null);
    if (local !== null) return Promise.resolve(local);
    const wLocal = this.weatherView.handleCommand(text);
    if (wLocal !== null) return Promise.resolve(wLocal);
    const id = ++this.cmdId;
    return new Promise((res) => { this.cmds.set(id, res); this.session.send({ t: 'cmd', id, text }); });
  }
  /** Ask the host to save now. Settles when it says how that went, or after 5 s without a word from it. A server saves
   *  on its own and takes no `save` from a socket (4.3): settled at once. */
  save(quit = false): Promise<void> {
    if (!this.everReady || !this.session.local) return Promise.resolve();
    return new Promise((res) => { this.saveWaiters.push(res); setTimeout(res, 5000); this.session.send(quit ? { t: 'save', quit } : { t: 'save' }); });
  }
  /** Back to the title. Solo saves first; on a server `bye` parks the player at once and has the server save (4.3), and
   *  the transport, which the host closes, does not dial again. Then the page is loaded afresh. */
  async quit(): Promise<void> {
    const s = this.session;
    if (s.local) await this.save(true);
    else {
      const t = s.transport, end = performance.now() + 2000;
      s.send({ t: 'bye' });
      // the host closes the socket once it has parked the player: a close from this side first would reach it before its
      // next step had read the `bye`, and what a closed connection had queued is discarded
      await new Promise<void>((ok) => { const look = (): void => { if (t.state !== 'open' || performance.now() > end) ok(); else setTimeout(look, 20); }; look(); });
      t.close();
    }
    location.reload();
  }
  /** Trigger dual-hand swing choreography, 3D slash ribbons, and camera combat kick. */
  private onSwing(attack: boolean): void {
    const h = this.inv.held(), key = h ? h.k : '', d = key ? item(key) : null, cube = key ? this.models.isCube(key) : false;
    const imp = this.handAnim.trigger(d, cube, attack);
    this.player.impulse(imp.pitchKick, imp.yawKick, imp.rollKick, imp.fovKick);
    if (imp.spawnSlash) {
      const p = this.player;
      this.slash.spawnSlash(p.x, p.y + p.eye, p.z, p.yaw, p.pitch, imp.beat, imp.colorA, imp.colorB, d?.weapon?.reach ? Math.min(1.4, d.weapon.reach / 3.4) : 1);
      this.weaponInfusionSwingK = 1.0;
      const swingInf = this.resolveActivePlayerInfusionKind(key);
      const dir = p.dir(this.v);
      if (swingInf) {
        this.triggerWorldWeaponInfusionBurst(
          swingInf,
          p.x + dir.x * 1.35,
          p.y + p.eye - 0.35 + dir.y * 0.9,
          p.z + dir.z * 1.35,
          p.yaw + Math.PI,
          1.12,
          0.1,
          0.55,
          1.0,
        );
      }
      if (attack && d?.weapon && d.weapon.style === 'melee') {
        const isComboFinisher = imp.beat === 2;
        const isMoonlightOrElementalBlade = swingInf !== null
          || MOONLIGHT_WAVE_RE.test(key)
          || ((d.tier ?? 0) >= 4 && WAVE_SLASH_WEAPON_RE.test(key));
        if (isComboFinisher || isMoonlightOrElementalBlade) {
          const waveKind = this.resolvePlayerBladeWaveKind(key, swingInf);
          const originY = Math.max(p.y + 1.18, p.y + p.eye - 0.32);
          const comboRoll = isComboFinisher
            ? this.nextHeroBladeWaveRoll(this.bladeWaveComboIdx % 2 === 0 ? 3 : 2)
            : this.nextHeroBladeWaveRoll(imp.beat);
          this.triggerHeroBladeWave(waveKind, p.x, originY, p.z, dir.x, dir.y, dir.z, {
            scale: isComboFinisher ? 1.14 : 0.94,
            speed: isComboFinisher ? 14.4 : 13.0,
            duration: isComboFinisher ? 1.5 : 1.35,
            roll: comboRoll,
            groundY: p.y,
            cooldown: isComboFinisher ? 0.14 : 0.22,
          });
        }
      }
    } else if (attack) {
      this.weaponInfusionSwingK = Math.max(this.weaponInfusionSwingK, 0.75);
    }
    if (attack && d?.weapon && d.weapon.style !== 'melee') {
      const dir = this.player.dir(this.spiritArsenalDir);
      this.triggerPlayerArsenalVolley(dir.x, dir.y, dir.z);
    }
  }
  /** Micro-hitstop & crit shockwave when a strike lands (FxHost callback). */
  onHit(crit: boolean): void {
    this.handAnim.hitstop(crit ? 0.055 : 0.032);
    const p = this.player, dir = p.dir(this.v);
    const hasMobHit = this.time - this.lastHitAt < 0.08;
    const hx = hasMobHit ? this.lastHitPos.x : p.x + dir.x * 2.2;
    const hy = hasMobHit ? this.lastHitPos.y : p.y + p.eye + dir.y * 2.2;
    const hz = hasMobHit ? this.lastHitPos.z : p.z + dir.z * 2.2;
    if (hasMobHit) this.vfxDir.set(hx - p.x, hy - (p.y + p.eye), hz - p.z);
    else this.vfxDir.copy(dir);
    this.combatVfx.spawnHitImpact(this.vfxPos.set(hx, hy, hz), this.vfxDir, this.inferHitStyle(crit));
    if (crit) {
      this.player.impulse(-0.025, 0, 0.028, 2.4);
      this.slash.spawnRing(hx, hy, hz, 0xffe27a, 0xffffff, 0.25, 1.8, 0.28, p.pitch + Math.PI / 2, p.yaw);
      this.combatJuice.spawnCritBurst(hx, hy, hz, 0xffd268);
      this.combatJuice.triggerHitStop(36);
      this.combatJuice.triggerCamPunch(0.36, 0, -0.32, -2.0);
      this.audio.play('hitstop_crit', 0.65, 1.0);
      const heldKey = this.inv.held()?.k ?? '';
      this.weaponInfusionSwingK = 1.0;
      if (this.isVoidWeapon(heldKey)) {
        this.triggerCombatFinisher('void_execute', hx, hy, hz, undefined, 1.55);
      } else {
        this.triggerCombatFinisher('crit_cleave', hx, hy, hz, undefined, 1.65, 0xff8c2b);
      }
      const critInf = this.resolveActivePlayerInfusionKind(heldKey);
      if (critInf) {
        this.triggerWorldWeaponInfusionBurst(critInf, hx, hy - 0.35, hz, p.yaw + Math.PI, 1.3, 0.12, 0.72, 1.0);
      }
      const isParryCounter = this.deflectK > 0.05 || p.parryT > 0.01 || this.batchHadRiposte;
      const critParryKind = this.resolvePlayerParryBurstKind(heldKey, critInf);
      this.triggerParryBurst(
        critParryKind,
        hx,
        Math.max(hy, p.y + 1.2),
        hz,
        p.x - hx,
        0.1,
        p.z - hz,
        p.yaw + Math.PI,
        0.0,
        isParryCounter ? 1.16 : 0.92,
        isParryCounter ? 1.55 : 1.35,
        undefined,
        undefined,
        undefined,
        isParryCounter ? 0.14 : 0.45,
      );
      if (isParryCounter) {
        const critExecKind = this.resolvePlayerExecutionBurstKind(heldKey, critInf);
        this.triggerExecutionBurst(
          critExecKind,
          hx,
          p.y,
          hz,
          Math.atan2(p.x - hx, p.z - hz),
          1.16,
          2.95,
          undefined,
          undefined,
          undefined,
          0.45,
        );
        const critSlashKind = this.resolvePlayerPhantomSlashKind(heldKey, critInf);
        this.triggerPhantomSlash(
          critSlashKind,
          hx,
          p.y,
          hz,
          Math.atan2(p.x - hx, p.z - hz),
          1.12,
          7.4,
          2.65,
          undefined,
          undefined,
          undefined,
          0.4,
        );
      }
      if (this.time - this.lastHeroBladeWaveAt >= 0.32) {
        const critWave = this.resolvePlayerBladeWaveKind(heldKey, critInf);
        this.triggerHeroBladeWave(
          critWave,
          p.x,
          Math.max(p.y + 1.18, p.y + p.eye - 0.32),
          p.z,
          dir.x,
          dir.y,
          dir.z,
          {
            scale: 1.08,
            speed: 14.0,
            duration: 1.4,
            roll: BLADE_WAVE_COMBO_ROLLS[3],
            groundY: p.y,
            cooldown: 0.18,
          },
        );
      }
    } else {
      this.combatJuice.triggerCamPunch(0.14, 0, -0.12, -0.6);
    }
    this.triggerBossShieldHitFeedback(hx, hy, hz, crit);
    this.triggerHeroHitArcTether(hx, hy, hz, crit, hasMobHit);
  }
  private isVoidWeapon(key: string): boolean {
    if (!key) return false;
    if (elementOfWeapon(key) === 'rift') return true;
    return VOID_KEY_RE.test(key);
  }
  private triggerCombatFinisher(
    kind: CombatFinisherKind,
    x: number,
    y: number,
    z: number,
    yaw?: number,
    radius?: number,
    colorHex?: number,
  ): void {
    const cd = kind === 'riposte_break' || kind === 'void_execute' ? 0.22 : 0.08;
    if (this.time - this.lastFinisherAt[kind] < cd) return;
    this.lastFinisherAt[kind] = this.time;
    const p = this.player;
    const dx = p.x - x, dz = p.z - z;
    const finalYaw = yaw !== undefined ? yaw : (dx * dx + dz * dz > 0.04 ? Math.atan2(dx, dz) : p.yaw);
    this.combatFinishers.trigger(kind, x, y, z, finalYaw, radius, colorHex);
  }
  private triggerMobilityVfx(
    kind: MobilityVfxKind,
    x: number,
    y: number,
    z: number,
    yaw?: number,
    radius?: number,
    colorHex?: number,
  ): void {
    const cd = kind === 'wing_launch_burst' ? 0.24
      : kind === 'dive_slam_crater' ? 0.22
        : kind === 'warp_blink_ribbon' ? 0.18
          : 0.14;
    if (this.time - this.lastMobilityVfxAt[kind] < cd) return;
    this.lastMobilityVfxAt[kind] = this.time;
    const finalYaw = yaw !== undefined && Number.isFinite(yaw) ? yaw : this.player.yaw + Math.PI;
    this.mobilityVfx.trigger(kind, x, y, z, finalYaw, radius, colorHex);
  }
  private spawnSpellCircle(
    kind: SpellCircleKind,
    x: number,
    y: number,
    z: number,
    radius: number,
    duration: number,
    yaw = 0,
    intensity = 1,
    grounded = false,
  ): void {
    const gy = grounded ? y : floorNear(this.world, x, z, y);
    const opts = this.spellCircleOpts;
    opts.yaw = yaw;
    opts.colorHex = undefined;
    opts.intensity = intensity;
    this.spellCircles.spawn(kind, x, gy, z, radius, duration, opts);
  }
  private resolveSkillSpellCircle(skillKey: string): SpellCircleKind | null {
    if (!skillKey) return null;
    if (
      skillKey === 'solar_aegis' || skillKey === 'mirror_aegis' || skillKey === 'stone_bulwark'
      || skillKey === 'solar_pillar' || skillKey === 'crimson_blossom' || SOLAR_CIRCLE_RE.test(skillKey)
    ) return 'solar_sanctum';
    if (
      skillKey === 'frost_ring' || skillKey === 'aurora_shroud' || skillKey === 'glacial_lance'
      || FROST_CIRCLE_RE.test(skillKey)
    ) return 'frost_domain';
    if (
      skillKey === 'storm_dash' || skillKey === 'thunder_step' || skillKey === 'tempest_spear'
      || STORM_CIRCLE_RE.test(skillKey)
    ) return 'storm_conduit';
    if (
      skillKey === 'eclipse_domain' || skillKey === 'lunar_rift' || skillKey === 'void_rift_cut'
      || skillKey === 'abyssal_crown' || skillKey === 'gravity_well' || skillKey === 'astral_well'
      || ECLIPSE_CIRCLE_RE.test(skillKey)
    ) return 'eclipse_rift_seal';
    const el = elementOfSkill(skillKey);
    if (el === 'ember') return 'solar_sanctum';
    if (el === 'frost') return 'frost_domain';
    if (el === 'storm') return 'storm_conduit';
    if (el === 'rift') return 'eclipse_rift_seal';
    return null;
  }
  private resolveUltSpellCircle(kind: UltKind, castEl: CastAuraElement): SpellCircleKind {
    if (kind === 2 || castEl === 'void') return 'eclipse_rift_seal';
    if (castEl === 'frost') return 'frost_domain';
    if (castEl === 'lightning') return 'storm_conduit';
    return 'solar_sanctum';
  }
  private resolveBossSpellCircle(bossKey?: string): SpellCircleKind | null {
    switch (bossKey) {
      case 'b_ignis': case 'b_luminarch': case 'b_arbiter': case 'b_sovereign': return 'solar_sanctum';
      case 'b_glacies': case 'b_warden': return 'frost_domain';
      case 'b_tempest': case 'b_regent': case 'b_seraph': return 'storm_conduit';
      case 'b_void': case 'b_eclipse': case 'b_abyssal': case 'b_hart': return 'eclipse_rift_seal';
      default: return null;
    }
  }
  private inferTelemetryChannel(reactionKind?: string, skillKey?: string): DamageChannel {
    const rx = reactionKind || (this.time - this.lastReactionAt < 0.15 ? this.lastReactionKind : '');
    if (rx) {
      if (rx === 'overload_nova') return 'ember';
      if (rx === 'gravity_arc' || rx === 'superconduct') return 'storm';
      if (rx === 'eclipse_detonation' || rx === 'crystal_collapse' || rx === 'thermal_shatter') return 'frost_rift';
    }
    const sk = skillKey || (this.time - this.lastSkillCastAt < 0.25 ? this.lastSkillCastKey : '');
    if (sk) {
      const skEl = elementOfSkill(sk);
      if (skEl === 'ember') return 'ember';
      if (skEl === 'storm') return 'storm';
      if (skEl === 'frost' || skEl === 'rift') return 'frost_rift';
    }
    const heldKey = this.inv.held()?.k ?? '';
    const el = elementOfWeapon(heldKey);
    if (el === 'ember') return 'ember';
    if (el === 'storm') return 'storm';
    if (el === 'frost' || el === 'rift') return 'frost_rift';
    const wpn = heldKey ? ITEMS.get(heldKey)?.weapon : undefined;
    if (wpn?.proj === 'lightning') return 'storm';
    return 'physical';
  }
  private fillTelemetryWeapon(): void {
    const heldKey = this.inv.held()?.k ?? '';
    const def = heldKey ? ITEMS.get(heldKey) : undefined;
    if (heldKey && def?.weapon) {
      this.telemetryEv.weaponKey = heldKey;
      this.telemetryEv.masteryLabel = def.name;
    } else {
      this.telemetryEv.weaponKey = undefined;
      this.telemetryEv.masteryLabel = undefined;
    }
  }
  private recordTelemetryHit(amount: number, reactionKind?: string, skillKey?: string): void {
    const ev = this.telemetryEv;
    ev.kind = 'hit';
    ev.timeSec = this.time;
    ev.amount = amount;
    ev.channel = this.inferTelemetryChannel(reactionKind, skillKey);
    this.fillTelemetryWeapon();
    pushCombatTelemetry(ev);
  }
  private recordTelemetryEvent(kind: 'parry' | 'stagger'): void {
    if (kind === 'stagger') {
      if (this.time - this.lastStaggerTelemetryAt < 0.25) return;
      this.lastStaggerTelemetryAt = this.time;
    }
    const ev = this.telemetryEv;
    ev.kind = kind;
    ev.timeSec = this.time;
    ev.amount = undefined;
    ev.channel = undefined;
    this.fillTelemetryWeapon();
    pushCombatTelemetry(ev);
  }
  private inferHitStyle(crit: boolean, reactionKind?: string): CombatHitStyle {
    if (reactionKind) {
      if (reactionKind === 'eclipse_detonation' || reactionKind === 'crystal_collapse') return 'void';
      if (reactionKind === 'gravity_arc' || reactionKind === 'superconduct') return 'lightning';
      if (reactionKind === 'overload_nova') return 'solar';
      if (reactionKind === 'thermal_shatter') return 'frost';
      return 'crit';
    }
    if (crit) return 'crit';
    const heldKey = this.inv.held()?.k ?? '';
    const el = elementOfWeapon(heldKey);
    if (el === 'ember') return 'solar';
    if (el === 'storm') return 'lightning';
    if (el === 'rift') return 'void';
    if (el === 'frost') return 'frost';
    const heldDef = heldKey ? item(heldKey) : null;
    if (heldDef?.weapon?.proj === 'lightning') return 'lightning';
    return 'melee';
  }
  private castElementOfKey(key: string, el: string | null): CastAuraElement {
    if (key.startsWith('spore_') || key.startsWith('thorn_') || key.startsWith('woodland_') || key.startsWith('vine_')
      || key.startsWith('briar_') || key.startsWith('root_') || key.startsWith('bog_') || key.startsWith('bloom_')
      || key.startsWith('jade_') || key === 'pack_execute') return 'verdant';
    if (key.startsWith('aether_') || key.startsWith('astral_') || key.startsWith('starfall_') || key.startsWith('halo_')
      || key === 'constellation' || key === 'star_chorus' || key === 'mirror_aegis' || key === 'arcane_pulse') return 'aether';
    if (el === 'ember') return 'solar';
    if (el === 'frost') return 'frost';
    if (el === 'rift') return 'void';
    if (el === 'storm') return 'lightning';
    if (key.startsWith('ember_') || key.startsWith('solar_') || key.startsWith('cinder_') || key.startsWith('meteor_')
      || key.startsWith('nova_') || key.startsWith('tectonic_') || key.startsWith('shrapnel_')) return 'solar';
    if (key.startsWith('dim_') || key.startsWith('abyssal_') || key.startsWith('mirror_') || key.startsWith('crescent_')) return 'void';
    if (key.startsWith('prism_') || key.startsWith('soul_') || key.startsWith('comet_')) return 'frost';
    if (key.startsWith('tailwind_') || key.startsWith('arrow_')) return 'lightning';
    return 'aether';
  }
  private resolveWeaponCastElement(heldKey: string): CastAuraElement {
    const el = elementOfWeapon(heldKey);
    const mapped = this.castElementOfKey(heldKey, el);
    if (mapped !== 'aether' || el) return mapped;
    const wpn = heldKey ? item(heldKey).weapon : undefined;
    if (wpn?.proj === 'lightning') return 'lightning';
    if (wpn?.style === 'summon') return 'verdant';
    return 'aether';
  }
  private resolveHeavyCastElement(kind: string): CastAuraElement {
    if (kind === 'guard_lunge' || kind === 'pierce_shot' || kind === 'arcane_pulse') {
      return this.resolveWeaponCastElement(this.inv.held()?.k ?? '');
    }
    return this.castElementOfKey(kind, null);
  }
  private resolveUltCastElement(kind: UltKind, isLocal: boolean): CastAuraElement {
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const wEl = this.resolveWeaponCastElement(heldKey);
      if (wEl !== 'aether' || elementOfWeapon(heldKey)) return wEl;
    }
    if (kind === 1) return 'solar';
    if (kind === 2) return 'void';
    if (kind === 3) return 'verdant';
    return 'aether';
  }
  private resolveReactionCastElement(kind: string): CastAuraElement {
    if (kind === 'eclipse_detonation' || kind === 'crystal_collapse') return 'void';
    if (kind === 'gravity_arc' || kind === 'superconduct') return 'lightning';
    if (kind === 'overload_nova') return 'solar';
    if (kind === 'thermal_shatter') return 'frost';
    return 'aether';
  }
  private updateCastAuraCharge(vdt: number): void {
    if (this.castAuraView.releasing) { this.castChargeT = 0; return; }
    const p = this.player, inp = this.input;
    const heldKey = this.inv.held()?.k ?? '';
    const wpn = heldKey ? item(heldKey).weapon : undefined;
    const active = this.ready && inp.locked && !this.stats.dead && !this.win.open && !this.menu.open && !!wpn
      && (inp.buttons[2] || ((wpn.style === 'ranged' || wpn.style === 'magic' || wpn.style === 'summon') && inp.buttons[0]));
    if (active) {
      this.castChargeT = Math.min(1, this.castChargeT + vdt * 2.2);
      if (this.castChargeT > 0.05) {
        this.castAuraPos.set(p.ex, p.ey - p.eye, p.ez);
        this.castAuraView.setCharge(this.castAuraPos, this.castChargeT, this.resolveWeaponCastElement(heldKey));
      }
    } else if (this.castChargeT > 0) {
      this.castChargeT = 0;
      this.castAuraPos.set(p.ex, p.ey - p.eye, p.ez);
      this.castAuraView.setCharge(this.castAuraPos, 0, this.resolveWeaponCastElement(heldKey));
    }
  }
  private resolveSlamColor(colorHex: number): number {
    if (colorHex > 0) return colorHex;
    if (this.voidView.active) return 0xb658ff;
    if (this.frostView.active) return 0x58dcff;
    if (this.solarView.active) return 0xffb230;
    if (this.tempestView.active) return 0x68c4ff;
    if (this.moonswordView.active) return 0xdd55cc;
    return this.ents.boss()?.def.parts[0]?.c ?? 0xff8438;
  }
  private spawnGroundSlamVfx(x: number, y: number, z: number, radius: number, colorHex: number, playSfx = true): void {
    const dx = x - this.lastSlamPos.x, dy = y - this.lastSlamPos.y, dz = z - this.lastSlamPos.z;
    if (this.time - this.lastSlamAt < 0.12 && dx * dx + dy * dy + dz * dz < 4.0) return;
    this.lastSlamPos.set(x, y, z);
    this.lastSlamAt = this.time;
    if (playSfx) this.audio.play('ground_slam', 0.9, 0.96, [x, y, z]);
    this.combatVfx.spawnGroundSlam(this.vfxPos.set(x, y, z), radius > 0 ? radius : 4.0, this.resolveSlamColor(colorHex));
  }
  private hasNearbyHostile(radius: number): boolean {
    const p = this.player, r2 = radius * radius, mobs = this.ents.mobs;
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m.active || !m.def.hostile) continue;
      const dx = m.x - p.x, dy = m.y - p.y, dz = m.z - p.z;
      if (dx * dx + dy * dy + dz * dz <= r2) return true;
    }
    return false;
  }
  private recordBossStart(bossKey?: string): void {
    if (!bossKey) return;
    const key = resolveBossTrophy(bossKey)?.mobKey ?? bossKey;
    if (!this.bossStartAt.has(key)) this.bossStartAt.set(key, this.time);
  }
  private triggerMasteryBurst(x: number, y: number, z: number, colorHex?: number, accentHex?: number): void {
    if (this.time - this.lastMasteryBurstAt < 0.65) return;
    this.lastMasteryBurstAt = this.time;
    const gy = floorNear(this.world, x, z, y);
    this.bossAscensionVfx.trigger('mastery_burst', x, gy, z, {
      scale: 1.05,
      colorHex,
      accentHex,
    });
    const fwdYaw = this.player.yaw + Math.PI;
    this.spawnBonusAwakeningOrb('stamina_gale_orb', x + Math.sin(fwdYaw) * 2.2, gy, z + Math.cos(fwdYaw) * 2.2, 1.05);
  }
  private onDomainBossSync(
    bossKey: string,
    wasActive: boolean,
    mobId: number,
    prevPhase: number,
    phase: number,
    x: number,
    y: number,
    z: number,
    colorHex?: number,
    accentHex?: number,
  ): void {
    if (mobId > 0) {
      this.domainBossPos.set(bossKey, [x, y, z]);
      this.recordBossStart(bossKey);
      if (wasActive && phase > prevPhase) {
        const gy = floorNear(this.world, x, z, y);
        this.bossAscensionVfx.trigger('phase_awaken', x, gy, z, {
          scale: 1.4,
          colorHex,
          accentHex,
        });
        const scKind = this.resolveBossSpellCircle(bossKey);
        if (scKind) this.spawnSpellCircle(scKind, x, gy, z, 4.4, 4.6, 0, 1.0, true);
        const bossEcho = this.resolveBossEchoResonanceKind(bossKey);
        const bossYaw = Math.atan2(this.player.x - x, this.player.z - z);
        this.triggerEchoResonance(bossEcho, x, gy, z, bossYaw, 1.6, 3.2, colorHex, true, 0.75);
        this.triggerImpactCrater(this.resolveBossCraterKind(bossKey), x, gy, z, 3.5, bossYaw, 3.8, colorHex, true, 0.35);
        this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(bossKey), x, gy, z, 2.6, 10.0, 3.6, bossYaw, colorHex, true, 0.25);
        this.triggerDomainNova(this.resolveBossDomainNovaKind(bossKey), x, gy, z, 4.6, 4.6, bossYaw, colorHex, true, 0.8);
        this.triggerCelestialSummon(this.resolveBossCelestialSummonKind(bossKey), x, gy, z, this.player.x - x, this.player.z - z, bossYaw, 1.35, 4.4, colorHex, true, 1.2);
        this.grantBossWard(mobId, 4.5);
        this.triggerBossPhaseArcTethers(mobId, bossKey, x, gy, z, colorHex);
        this.triggerAstralChain(
          this.resolveBossAstralChainKind(bossKey),
          x,
          gy,
          z,
          bossYaw,
          3.15,
          1.32,
          5.2,
          undefined,
          gy,
          1.0,
        );
        this.triggerResonancePulse(
          this.resolveBossResonancePulseKind(bossKey),
          x,
          gy,
          z,
          bossYaw,
          1.46,
          11.4,
          3.2,
          undefined,
          gy,
          0.85,
        );
        this.triggerBossArsenalVolley(mobId, bossKey, x, gy, z, bossYaw, 10.0, this.player.ex, this.player.ey - 0.35, this.player.ez, 1.55);
      } else if (!wasActive) {
        const gy = floorNear(this.world, x, z, y);
        const bossYaw = Math.atan2(this.player.x - x, this.player.z - z);
        this.triggerDomainNova(this.resolveBossDomainNovaKind(bossKey), x, gy, z, 4.2, 4.4, bossYaw, colorHex, true, 1.0);
      }
    } else if (wasActive) {
      const lastPos = this.domainBossPos.get(bossKey);
      this.domainBossPos.delete(bossKey);
      const prevMobId = bossKey === 'b_eclipse' ? this.moonswordView.mobId
        : bossKey === 'b_tempest' ? this.tempestView.mobId
          : bossKey === 'b_ignis' ? this.solarView.mobId
            : bossKey === 'b_glacies' ? this.frostView.mobId
              : bossKey === 'b_void' ? this.voidView.mobId : 0;
      if (prevMobId > 0) {
        this.clearBossWard(prevMobId);
        this.guardianShieldVfx.shatterShield(prevMobId);
        this.severBossArcTethers(prevMobId);
        this.dissolveBossSpiritArsenal(prevMobId);
      }
      if (this.batchHasLevelUp) {
        const domFlag = DOMAIN_FLAG_BY_BOSS[bossKey];
        this.triggerBossVictory(bossKey, domFlag ? !this.flags.has(domFlag) : false);
        const sx = lastPos ? lastPos[0] : this.player.x;
        const sy = lastPos ? lastPos[1] : this.player.y;
        const sz = lastPos ? lastPos[2] : this.player.z;
        const gy = floorNear(this.world, sx, sz, sy);
        this.bossAscensionVfx.trigger('boss_shatter', sx, gy, sz, {
          scale: 1.6,
          colorHex,
          accentHex,
        });
        this.triggerImpactCrater(
          this.resolveBossCraterKind(bossKey),
          sx,
          gy,
          sz,
          4.0,
          Math.atan2(this.player.x - sx, this.player.z - sz),
          4.4,
          colorHex,
          true,
          0.25,
        );
        if (VOID_BOSS_KEYS.has(bossKey) || this.isVoidWeapon(this.inv.held()?.k ?? '')) {
          this.triggerCombatFinisher('void_execute', sx, gy + 1.4, sz, undefined, 2.6, colorHex);
        }
        this.triggerExecutionBurst(
          this.resolveBossExecutionBurstKind(bossKey),
          sx,
          gy,
          sz,
          Math.atan2(this.player.x - sx, this.player.z - sz),
          1.65,
          3.35,
          undefined,
          undefined,
          gy,
          0.35,
        );
        this.spawnBossDefeatAwakeningOrbs(bossKey, sx, gy, sz);
      } else {
        this.bossStartAt.delete(bossKey);
      }
    }
  }
  private playVictoryFanfare(): void {
    this.lastLegendDropAt = this.time;
    if (this.time - this.lastVictoryFanfareAt < 1.5) return;
    this.lastVictoryFanfareAt = this.time;
    this.audio.play('victory_fanfare', 0.92, 1.0);
  }
  private triggerBossVictory(bossKey: string, firstClear: boolean): void {
    const trophy = resolveBossTrophy(bossKey);
    if (!trophy) return;
    const key = trophy.mobKey;
    const lastAt = this.lastBossVictoryAt.get(key) ?? -1e9;
    if (this.time - lastAt < 3.0) return;
    this.lastBossVictoryAt.set(key, this.time);
    const started = this.bossStartAt.get(key);
    const durationSec = started !== undefined ? Math.max(1, Math.round(this.time - started)) : 0;
    this.bossStartAt.delete(key);
    const kills = (this.bossKillCount.get(key) ?? (firstClear ? 0 : 1)) + 1;
    this.bossKillCount.set(key, kills);
    this.claimTrophyMonumentForBoss(key);
    this.igniteWaybeaconsForBoss(key);
    this.hud.showBossVictory({ bossKey: key, kills, durationSec, firstClear });
    this.playVictoryFanfare();
  }
  private matchTrialGrade(title: string, color: string): TrialGrade | null {
    const low = color.toLowerCase();
    for (const g of Object.keys(TRIAL_GRADE_COLORS) as TrialGrade[]) {
      if (low && TRIAL_GRADE_COLORS[g].toLowerCase() === low) return g;
    }
    if (title) {
      for (const g of Object.keys(TRIAL_GRADE_COLORS) as TrialGrade[]) {
        if (title === tx('banner:trial.clear', { grade: tx('trial.grade:' + g) })) return g;
      }
    }
    return null;
  }
  private triggerTrialVictory(
    tierIdx: number,
    wave: number,
    modMask: number,
    x?: number,
    y?: number,
    z?: number,
    colorHex?: number,
  ): void {
    if (this.time - this.lastTrialVictoryAt < 2.0) return;
    this.lastTrialVictoryAt = this.time;
    const tier = TRIAL_TIERS[tierIdx] ?? TRIAL_TIERS[0];
    const modCount = trialModsFromMask(modMask).length;
    const subSecMatch = /(\d+)s\b/.exec(this.batchTrialSub);
    const durationSec = this.trialStartAt >= 0
      ? Math.max(1, Math.round(this.time - this.trialStartAt))
      : subSecMatch
        ? Math.max(1, Number(subSecMatch[1]))
        : tier.timePar;
    const grade = this.batchTrialGrade ?? computeTrialGrade(durationSec, tier.timePar, 0, modCount);
    const rw = rollTrialRewards(tier.key, grade, modCount, () => 0.5);
    this.hud.showTrialVictory({
      tierKey: tier.key,
      grade,
      durationSec,
      wavesCleared: wave > 0 ? wave : tier.waves.length,
      coins: rw.coins,
      xp: rw.xp,
      itemCount: rw.items.length,
    });
    const txPos = x !== undefined && Number.isFinite(x) ? x + 0.5 : this.player.x;
    const tzPos = z !== undefined && Number.isFinite(z) ? z + 0.5 : this.player.z;
    const tyRef = y !== undefined && Number.isFinite(y) ? y : this.player.y;
    const gy = floorNear(this.world, txPos, tzPos, tyRef);
    this.bossAscensionVfx.trigger('trial_triumph', txPos, gy, tzPos, {
      scale: 1.35,
      accentHex: colorHex && colorHex > 0 ? colorHex : undefined,
    });
    this.spawnBonusAwakeningOrb('posture_gold_orb', txPos + 1.5, gy, tzPos, 1.15);
    this.spawnBonusAwakeningOrb('vitality_ember_orb', txPos - 1.5, gy, tzPos, 1.1);
    this.playVictoryFanfare();
    this.trialStartAt = -1;
  }
  /** Boss awakening cutscene (FxHost callback). */
  onBossSummon(mobIdx: number, x: number, y: number, z: number): void {
    this.recordBossStart(MOB_LIST[mobIdx]?.key);
    const gy = floorNear(this.world, x, z, y);
    const summonDef = MOB_LIST[mobIdx];
    this.spawnSpellCircle('eclipse_rift_seal', x, gy, z, 4.2, 4.5, 0, 1.0, true);
    this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(summonDef?.key), x, gy, z, 2.2, 9.2, 3.4, 0, summonDef?.parts[0]?.c, true, 0.25);
    const summonNovaYaw = Math.atan2(this.player.x - x, this.player.z - z);
    this.triggerDomainNova(this.resolveBossDomainNovaKind(summonDef?.key), x, gy, z, 4.0, 4.3, summonNovaYaw, summonDef?.parts[0]?.c, true, 0.9);
    const summonBoss = this.findNearestBossMob(x, z, summonDef?.key);
    if (summonBoss) {
      this.grantBossWard(summonBoss.id, 3.2);
      const summonYaw = Math.atan2(this.player.x - summonBoss.x, this.player.z - summonBoss.z);
      this.triggerBossArsenalVolley(
        summonBoss.id,
        summonDef?.key,
        summonBoss.x,
        summonBoss.y,
        summonBoss.z,
        summonYaw,
        6.5,
        this.player.ex,
        this.player.ey - 0.35,
        this.player.ez,
      );
    }
    this.triggerBossSummonArcTethers(summonBoss?.id ?? 0, summonDef?.key, x, gy, z, summonDef?.parts[0]?.c);
    if (this.cfg.det || this.cfg.quick || this.stats.dead) return;
    const p = this.player;
    this.cutscene.playBossByIndex(mobIdx, x, y, z, p.x, p.y + p.eye, p.z, this.gfx.camera);
  }
  /** Boss shatter finale pulse & The Turning fracture cutscene on boss:3 defeat (FxHost callback). */
  onBossDeath(mobIdx: number, x: number, y: number, z: number): void {
    const def = MOB_LIST[mobIdx];
    const deadBoss = this.findNearestBossMob(x, z, def?.key);
    if (deadBoss) {
      this.clearBossWard(deadBoss.id);
      this.guardianShieldVfx.shatterShield(deadBoss.id);
      this.severBossArcTethers(deadBoss.id);
      this.dissolveBossSpiritArsenal(deadBoss.id);
    } else {
      this.severBossArcTethers();
      this.dissolveBossSpiritArsenal();
    }
    if (def) {
      this.claimTrophyMonumentForBoss(def.key);
      this.igniteWaybeaconsForBoss(def.key);
      this.triggerBossVictory(def.key, def.boss ? !this.flags.has('boss:' + def.boss.n) : false);
    }
    const gy = floorNear(this.world, x, z, y);
    const col = def?.parts[0]?.c;
    const acc = def?.parts.find((pt) => pt.e && pt.e > 0.3)?.c;
    this.bossAscensionVfx.trigger('boss_shatter', x, gy, z, {
      scale: 1.55,
      colorHex: col,
      accentHex: acc,
    });
    this.triggerImpactCrater(
      this.resolveBossCraterKind(def?.key),
      x,
      gy,
      z,
      3.85,
      Math.atan2(this.player.x - x, this.player.z - z),
      4.4,
      col,
      true,
      0.25,
    );
    if ((def && VOID_BOSS_KEYS.has(def.key)) || this.isVoidWeapon(this.inv.held()?.k ?? '')) {
      this.triggerCombatFinisher('void_execute', x, gy + 1.4, z, undefined, 2.6, col);
    }
    this.triggerExecutionBurst(
      this.resolveBossExecutionBurstKind(def?.key),
      x,
      gy,
      z,
      Math.atan2(this.player.x - x, this.player.z - z),
      1.58,
      3.3,
      undefined,
      undefined,
      gy,
      0.35,
    );
    this.spawnBossDefeatAwakeningOrbs(def?.key ?? '', x, gy, z);
    if (this.cfg.det || this.cfg.quick) return;
    this.cutscene.pulseFinale(x, y, z, mobIdx);
    if (def?.key === 'b_warden' && !this.flags.has('boss:3') && !this.stats.dead) {
      const p = this.player;
      this.cutscene.play('fracture', x, y, z, p.x, p.y + p.eye, p.z, this.gfx.camera);
    }
  }
  /** Boss phase transition shockwave ring (FxHost callback). */
  onBossPhase(mobIdx: number, x: number, y: number, z: number): void {
    const bossDef = MOB_LIST[mobIdx];
    const phaseBoss = this.findNearestBossMob(x, z, bossDef?.key);
    if (phaseBoss) this.grantBossWard(phaseBoss.id, 4.5);
    const col = bossDef?.parts[0]?.c ?? 0xffe27a;
    const acc = bossDef?.parts.find((pt) => pt.e && pt.e > 0.3)?.c;
    this.audio.play('boss_phase_shift', 0.92, 1.0);
    this.hud.combatCallout('stagger');
    this.slash.spawnRing(x, y + 1.4, z, col, 0xffffff, 1.0, 14, 0.65);
    this.spawnGroundSlamVfx(x, y, z, 6.5, col, false);
    const gy = floorNear(this.world, x, z, y);
    this.bossHazardView.spawn(this.resolveBossHazardKind(bossDef?.key), x, gy, z, {
      radius: 4.2,
      duration: 2.2,
      color: col,
    });
    this.bossAscensionVfx.trigger('phase_awaken', x, gy, z, {
      scale: 1.35,
      colorHex: col,
      accentHex: acc,
    });
    const scKind = this.resolveBossSpellCircle(bossDef?.key);
    if (scKind) this.spawnSpellCircle(scKind, x, gy, z, 4.4, 4.6, 0, 1.0, true);
    const phaseEcho = this.resolveBossEchoResonanceKind(bossDef?.key);
    const phaseYaw = Math.atan2(this.player.x - x, this.player.z - z);
    this.triggerEchoResonance(phaseEcho, x, gy, z, phaseYaw, 1.55, 3.2, col, true, 0.75);
    this.triggerImpactCrater(this.resolveBossCraterKind(bossDef?.key), x, gy, z, 3.4, phaseYaw, 3.8, col, true, 0.35);
    this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(bossDef?.key), x, gy, z, 2.5, 9.8, 3.5, phaseYaw, col, true, 0.25);
    this.triggerDomainNova(this.resolveBossDomainNovaKind(bossDef?.key), x, gy, z, 4.4, 4.5, phaseYaw, col, true, 0.8);
    this.triggerCelestialSummon(this.resolveBossCelestialSummonKind(bossDef?.key), x, gy, z, this.player.x - x, this.player.z - z, phaseYaw, 1.32, 4.3, col, true, 1.2);
    this.triggerBossPhaseArcTethers(phaseBoss?.id ?? 0, bossDef?.key, x, gy, z, col);
    if (phaseBoss) {
      this.triggerBossArsenalVolley(
        phaseBoss.id,
        bossDef?.key,
        phaseBoss.x,
        phaseBoss.y,
        phaseBoss.z,
        phaseYaw,
        10.0,
        this.player.ex,
        this.player.ey - 0.35,
        this.player.ez,
      );
      this.triggerBossBladeWave(
        bossDef?.key,
        phaseBoss.x,
        phaseBoss.y,
        phaseBoss.z,
        phaseBoss.h,
        phaseYaw,
        this.player.ex,
        this.player.ey - 0.35,
        this.player.ez,
        {
          scale: 1.5,
          speed: 14.5,
          duration: 1.65,
          roll: -0.26,
          colorHex: col,
          cooldown: 0,
        },
      );
    }
    this.triggerCombatFinisher('riposte_break', x, gy, z, undefined, 2.2, col);
    this.triggerParryBurst(
      this.resolveBossParryBurstKind(bossDef?.key),
      x,
      Math.max(y + 1.4, gy + 1.55),
      z,
      this.player.x - x,
      0.1,
      this.player.z - z,
      phaseYaw,
      0.65,
      1.48,
      1.75,
      undefined,
      col,
      gy,
      0.25,
    );
    this.triggerAstralChain(
      this.resolveBossAstralChainKind(bossDef?.key),
      x,
      gy,
      z,
      phaseYaw,
      3.1,
      1.3,
      5.2,
      undefined,
      gy,
      1.0,
    );
    this.triggerResonancePulse(
      this.resolveBossResonancePulseKind(bossDef?.key),
      x,
      gy,
      z,
      phaseYaw,
      1.44,
      11.0,
      3.15,
      undefined,
      gy,
      0.85,
    );
    this.triggerPhantomSlash(
      this.resolveBossPhantomSlashKind(bossDef?.key),
      x,
      gy,
      z,
      phaseYaw,
      1.42,
      10.2,
      3.05,
      undefined,
      col,
      gy,
      0.75,
    );
    this.recordTelemetryEvent('stagger');
    this.player.shake(0.32);
  }
  private resolveBossHazardKind(bossKey?: string): HazardKind {
    if (bossKey === 'b_abyssal' || bossKey === 'b_hart' || bossKey === 'b_void' || bossKey === 'b_eclipse' || bossKey === 'b_sporemother') return 'void_rift';
    if (bossKey === 'b_seraph' || bossKey === 'b_luminarch' || bossKey === 'b_warden' || bossKey === 'b_tempest' || bossKey === 'b_glacies') return 'lance_grid';
    if (bossKey === 'b_arbiter' || bossKey === 'b_sovereign' || bossKey === 'b_ignis') return 'judgement_pillar';
    return 'seismic_slam';
  }
  private onDomainBossAttack(
    kind: HazardKind,
    prevAtk: number,
    mobId: number,
    atkState: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    color: number,
    bossKey?: string,
  ): number {
    if (mobId <= 0) return 0;
    if (atkState >= 2 && atkState <= 5 && atkState !== prevAtk) {
      const p = this.player;
      const dist = Math.hypot(p.x - x, p.z - z);
      const hx = dist < 24 ? p.x : x + Math.sin(yaw) * 4;
      const hz = dist < 24 ? p.z : z + Math.cos(yaw) * 4;
      const hy = floorNear(this.world, hx, hz, dist < 24 ? p.y : y);
      this.bossHazardView.spawn(kind, hx, hy, hz, { radius: 2.6, yaw, duration: 2.1, color });
      this.triggerImpactCrater(this.resolveBossCraterKind(bossKey), hx, hy, hz, 2.55, yaw, 3.0, color, true, 0.55);
      this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(bossKey), hx, hy, hz, 1.85, 8.2, 2.6, yaw, color, true, 0.75);
      this.triggerSigilField(this.resolveBossSigilFieldKind(bossKey), hx, hy, hz, 2.8, 5.2, yaw, 1.02, color, true, 2.0);
      this.triggerMeteorBarrage(this.resolveBossMeteorBarrageKind(bossKey), hx, hy, hz, yaw, atkState >= 4 ? 1.24 : 1.08, 2.25, color, true, 0.85);
      this.triggerBossAttackArcTether(mobId, bossKey, x, y, z, hx, hy, hz, dist < 24, color);
      const aimAtPlayer = dist < 24 && !this.stats.dead;
      this.triggerBossArsenalVolley(
        mobId,
        bossKey,
        x,
        y,
        z,
        yaw,
        7.5,
        aimAtPlayer ? p.ex : hx,
        aimAtPlayer ? p.ey - 0.35 : hy + 1.1,
        aimAtPlayer ? p.ez : hz,
        1.45,
      );
      const bossMob = this.ents.mob(mobId);
      const bossH = bossMob && bossMob.active ? bossMob.h : 2.9;
      const bossRoll = atkState === 2 ? -0.30 : atkState === 3 ? 0.28 : atkState === 4 ? 0.0 : 1.24;
      this.triggerBossBladeWave(
        bossKey,
        x,
        y,
        z,
        bossH,
        yaw,
        aimAtPlayer ? p.ex : hx,
        aimAtPlayer ? p.ey - 0.35 : hy + 1.25,
        aimAtPlayer ? p.ez : hz,
        {
          scale: atkState >= 4 ? 1.48 : 1.28,
          speed: atkState >= 4 ? 14.8 : 13.4,
          duration: 1.6,
          roll: bossRoll,
          colorHex: color,
          cooldown: 0.24,
        },
      );
      const bossRiftTargetX = aimAtPlayer ? p.ex : hx;
      const bossRiftTargetZ = aimAtPlayer ? p.ez : hz;
      this.triggerRiftTear(
        this.resolveBossRiftTearKind(bossKey),
        x,
        Math.max(y + clamp(bossH * 0.56, 1.45, 2.85), hy + 1.45),
        z,
        bossRiftTargetX - x,
        0,
        bossRiftTargetZ - z,
        yaw,
        2.3,
        atkState >= 4 ? 1.34 : 1.14,
        2.75,
        bossRoll,
        color,
        hy,
        0.55,
      );
      this.triggerResonancePulse(
        this.resolveBossResonancePulseKind(bossKey),
        atkState >= 4 ? x : hx,
        atkState >= 4 ? y : hy,
        atkState >= 4 ? z : hz,
        yaw,
        atkState >= 4 ? 1.32 : 1.08,
        atkState >= 4 ? 10.2 : 8.2,
        2.9,
        undefined,
        atkState >= 4 ? undefined : hy,
        1.45,
      );
      const bossSlashTargetX = aimAtPlayer ? p.x : hx;
      const bossSlashTargetZ = aimAtPlayer ? p.z : hz;
      const bossSlashYaw = Math.atan2(bossSlashTargetX - x, bossSlashTargetZ - z);
      this.triggerPhantomSlash(
        this.resolveBossPhantomSlashKind(bossKey),
        atkState >= 4 ? bossSlashTargetX : hx,
        hy,
        atkState >= 4 ? bossSlashTargetZ : hz,
        Number.isFinite(bossSlashYaw) ? bossSlashYaw : yaw,
        atkState >= 4 ? 1.34 : 1.14,
        atkState >= 4 ? 9.4 : 8.0,
        2.85,
        bossRoll,
        color,
        hy,
        0.95,
      );
      if (atkState === 4 || atkState === 5) {
        this.triggerAstralChain(
          this.resolveBossAstralChainKind(bossKey),
          hx,
          hy,
          hz,
          Math.atan2(x - hx, z - hz),
          2.65,
          1.14,
          4.6,
          undefined,
          hy,
          1.8,
        );
        this.triggerBossBladeWave(
          bossKey,
          x,
          y + 0.18,
          z,
          bossH,
          yaw,
          aimAtPlayer ? p.ex : hx,
          aimAtPlayer ? p.ey - 0.35 : hy + 1.25,
          aimAtPlayer ? p.ez : hz,
          {
            scale: 1.24,
            speed: 13.0,
            duration: 1.45,
            roll: atkState === 4 ? -0.44 : 0.34,
            colorHex: color,
            cooldown: 0,
          },
        );
      }
    }
    return atkState;
  }
  private syncBossHazards(boss: MobView | null): void {
    const b = boss?.boss;
    if (!boss || !b || !b.kind || b.pose <= 0.2) {
      this.lastBossAtkKind = '';
      this.lastBossAtkWind = 0;
      return;
    }
    const needsWind = b.kind !== 'vortex' && b.kind !== 'judgementPillars' && b.kind !== 'solarOrbital';
    if (needsWind && b.wind <= 0.02) {
      this.lastBossAtkKind = '';
      this.lastBossAtkWind = 0;
      return;
    }
    const rising = b.kind !== this.lastBossAtkKind || b.wind < this.lastBossAtkWind - 0.25;
    this.lastBossAtkKind = b.kind;
    this.lastBossAtkWind = b.wind;
    if (!rising || this.time - this.lastBossHazardAt < 0.75) return;

    const p = this.player, w = this.world, key = boss.def.key;
    const col = boss.def.parts[0]?.c;
    if (b.kind === 'slam') {
      const lx = boss.x + b.ax * 24, lz = boss.z + b.az * 24;
      const gy = floorNear(w, lx, lz, p.y);
      const rad = clamp(b.ay > 0.05 ? b.ay * 16 : Math.max(3.5, boss.hw * 3.5), 1.8, 10);
      this.bossHazardView.spawn('seismic_slam', lx, gy, lz, { radius: rad, duration: 2.0, color: col });
      this.triggerImpactCrater(this.resolveBossCraterKind(key), lx, gy, lz, clamp(rad * 0.72, 2.0, 4.2), boss.yaw, 3.2, col, true, 0.65);
      this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(key), lx, gy, lz, clamp(rad * 0.48, 1.4, 2.8), 8.4, 2.5, boss.yaw, col, true, 0.7);
      this.triggerSigilField(this.resolveBossSigilFieldKind(key), lx, gy, lz, clamp(rad * 0.68, 2.2, 4.2), 5.2, boss.yaw, 1.0, col, true, 1.8);
      this.triggerMeteorBarrage(this.resolveBossMeteorBarrageKind(key), lx, gy, lz, boss.yaw, clamp(rad * 0.28, 0.95, 1.45), 2.15, col, true, 0.85);
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, boss.yaw, p.ex, p.ey - 0.35, p.ez, { scale: 1.36, speed: 13.8, roll: 0.0, colorHex: col });
      this.triggerResonancePulse(this.resolveBossResonancePulseKind(key), lx, gy, lz, boss.yaw, clamp(rad * 0.26, 0.95, 1.44), clamp(rad * 1.85, 6.5, 12.0), 2.85, undefined, gy, 1.25);
      this.lastBossHazardAt = this.time;
    } else if (b.kind === 'vortex') {
      const gy = floorNear(w, boss.x, boss.z, p.y);
      const rad = clamp(Math.max(4.0, b.ay * 14), 2.5, 10);
      this.bossHazardView.spawn('seismic_slam', boss.x, gy, boss.z, { radius: rad, duration: 2.3, color: col });
      this.triggerImpactCrater(this.resolveBossCraterKind(key), boss.x, gy, boss.z, clamp(rad * 0.65, 2.2, 4.2), boss.yaw, 3.4, col, true, 0.65);
      this.triggerSigilField(this.resolveBossSigilFieldKind(key), boss.x, gy, boss.z, clamp(rad * 0.65, 2.4, 4.2), 5.4, boss.yaw, 1.04, col, true, 1.8);
      this.triggerMeteorBarrage(this.resolveBossMeteorBarrageKind(key), boss.x, gy, boss.z, boss.yaw, clamp(rad * 0.26, 1.0, 1.45), 2.3, col, true, 0.9);
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, boss.yaw, p.ex, p.ey - 0.35, p.ez, { scale: 1.42, speed: 13.5, roll: -0.26, colorHex: col });
      this.triggerResonancePulse(this.resolveBossResonancePulseKind(key), boss.x, gy, boss.z, boss.yaw, clamp(rad * 0.28, 1.05, 1.48), clamp(rad * 1.9, 7.2, 12.5), 3.0, undefined, gy, 1.25);
      this.lastBossHazardAt = this.time;
    } else if (b.kind === 'judgementPillars' || b.kind === 'solarOrbital') {
      const gy = floorNear(w, p.x, p.z, p.y);
      const jCol = key === 'b_sovereign' ? 0xffd27a : 0xffe478;
      this.bossHazardView.spawn('judgement_pillar', p.x, gy, p.z, {
        radius: 2.6,
        duration: 2.2,
        color: jCol,
      });
      this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(key), p.x, gy, p.z, 1.9, 8.8, 2.6, boss.yaw, jCol, true, 0.45);
      this.triggerSigilField(this.resolveBossSigilFieldKind(key), p.x, gy, p.z, 2.75, 5.2, boss.yaw, 1.0, jCol, true, 1.6);
      this.triggerMeteorBarrage(this.resolveBossMeteorBarrageKind(key), p.x, gy, p.z, boss.yaw, 1.18, 2.2, jCol, true, 0.65);
      this.triggerBossArsenalVolley(boss.id, key, boss.x, boss.y, boss.z, boss.yaw, 6.5, p.ex, p.ey - 0.35, p.ez);
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, boss.yaw, p.ex, p.ey - 0.35, p.ez, { scale: 1.44, speed: 14.2, roll: 0.0, colorHex: jCol });
      this.triggerRiftTear(this.resolveBossRiftTearKind(key), p.x, gy + 1.5, p.z, p.x - boss.x, 0, p.z - boss.z, boss.yaw, 0.0, 1.24, 2.65, undefined, jCol, gy, 0.65);
      this.triggerAstralChain(this.resolveBossAstralChainKind(key), p.x, gy, p.z, Math.atan2(boss.x - p.x, boss.z - p.z), 2.45, 1.06, 4.4, undefined, gy, 1.8);
      this.triggerResonancePulse(this.resolveBossResonancePulseKind(key), p.x, gy, p.z, boss.yaw, 1.14, 8.6, 2.8, undefined, gy, 1.35);
      this.lastBossHazardAt = this.time;
    } else if (b.kind === 'voidRifts') {
      const yaw = Math.atan2(b.ax, b.az);
      const gy = floorNear(w, p.x, p.z, p.y);
      const vrCol = key === 'b_hart' ? 0xc864f8 : 0xd82a7a;
      this.bossHazardView.spawn('void_rift', p.x, gy, p.z, {
        radius: 3.0,
        yaw,
        duration: 2.2,
        color: vrCol,
      });
      this.triggerOrbitalBeam('nightlord_eclipse_beam', p.x, gy, p.z, 2.0, 8.0, 2.7, yaw, vrCol, true, 0.55);
      this.triggerSigilField('nightlord_eclipse_mire', p.x, gy, p.z, 3.0, 5.6, yaw, 1.05, vrCol, true, 1.6);
      this.triggerMeteorBarrage('nightlord_eclipse_star', p.x, gy, p.z, yaw, 1.18, 2.35, vrCol, true, 0.7);
      this.triggerBossArsenalVolley(boss.id, key, boss.x, boss.y, boss.z, boss.yaw, 6.5, p.ex, p.ey - 0.35, p.ez);
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, yaw, p.ex, p.ey - 0.35, p.ez, { kind: 'nightlord_destined_cleave', scale: 1.46, speed: 14.4, roll: 1.3, colorHex: vrCol });
      this.triggerRiftTear('nightlord_destined_fissure', p.x, gy + 1.55, p.z, b.ax, 0, b.az, yaw, 0.0, 1.36, 2.85, 1.22, vrCol, gy, 0.55);
      this.triggerAstralChain('nightlord_destined_chains', p.x, gy, p.z, Math.atan2(boss.x - p.x, boss.z - p.z), 2.55, 1.1, 4.6, undefined, gy, 1.8);
      this.triggerResonancePulse('nightlord_abyssal_toll', p.x, gy, p.z, yaw, 1.18, 9.0, 3.0, undefined, gy, 1.35);
      this.triggerPhantomSlash('nightlord_void_sever', p.x, gy, p.z, yaw, 1.24, 9.0, 2.95, 0.32, vrCol, gy, 1.05);
      this.lastBossHazardAt = this.time;
    } else if (b.kind === 'gravityWell') {
      const gy = floorNear(w, boss.x, boss.z, p.y);
      const gwCol = key === 'b_sporemother' ? 0x4ae6b8 : 0xd82a7a;
      this.bossHazardView.spawn('void_rift', boss.x, gy, boss.z, {
        radius: 3.4,
        duration: 2.4,
        color: gwCol,
      });
      this.triggerSigilField(key === 'b_sporemother' ? 'glacial_permafrost_field' : 'nightlord_eclipse_mire', boss.x, gy, boss.z, 3.3, 5.8, boss.yaw, 1.08, gwCol, true, 1.8);
      this.triggerMeteorBarrage(key === 'b_sporemother' ? 'glacial_comet_hail' : 'nightlord_eclipse_star', boss.x, gy, boss.z, boss.yaw, 1.22, 2.4, gwCol, true, 0.85);
      this.triggerAstralChain(key === 'b_sporemother' ? 'glacial_rime_fetters' : 'nightlord_destined_chains', boss.x, gy, boss.z, Math.atan2(p.x - boss.x, p.z - boss.z), 2.95, 1.2, 4.8, undefined, gy, 1.8);
      this.triggerResonancePulse(key === 'b_sporemother' ? 'glacial_frost_nova' : 'nightlord_abyssal_toll', boss.x, gy, boss.z, boss.yaw, 1.26, 9.6, 3.05, undefined, gy, 1.35);
      this.lastBossHazardAt = this.time;
    } else if (b.kind === 'lanceWall') {
      const yaw = Math.atan2(boss.x - p.x, boss.z - p.z);
      const gy = floorNear(w, p.x, p.z, p.y);
      this.bossHazardView.spawn('lance_grid', p.x, gy, p.z, { radius: 3.2, yaw, duration: 2.0, color: col });
      this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(key), p.x, gy, p.z, 1.9, 8.2, 2.5, yaw, col, true, 0.65);
      this.triggerSigilField(this.resolveBossSigilFieldKind(key), p.x, gy, p.z, 3.0, 5.2, yaw, 1.02, col, true, 1.6);
      this.triggerBossArsenalVolley(boss.id, key, boss.x, boss.y, boss.z, boss.yaw, 6.5, p.ex, p.ey - 0.35, p.ez);
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, yaw, p.ex, p.ey - 0.35, p.ez, { scale: 1.4, speed: 14.6, roll: 0.32, colorHex: col });
      this.triggerRiftTear(this.resolveBossRiftTearKind(key), p.x, gy + 1.48, p.z, p.x - boss.x, 0, p.z - boss.z, yaw, 0.0, 1.26, 2.65, 0.34, col, gy, 0.6);
      this.triggerAstralChain(this.resolveBossAstralChainKind(key), p.x, gy, p.z, yaw, 2.5, 1.08, 4.4, undefined, gy, 1.8);
      this.lastBossHazardAt = this.time;
    } else if (b.kind === 'crossGrid') {
      const gy = floorNear(w, boss.x, boss.z, p.y);
      this.bossHazardView.spawn('lance_grid', boss.x, gy, boss.z, { radius: 3.6, yaw: boss.yaw, duration: 2.1, color: col });
      this.triggerOrbitalBeam(this.resolveBossOrbitalBeamKind(key), boss.x, gy, boss.z, 2.0, 8.4, 2.6, boss.yaw, col, true, 0.65);
      this.triggerSigilField(this.resolveBossSigilFieldKind(key), boss.x, gy, boss.z, 3.4, 5.4, boss.yaw, 1.08, col, true, 1.6);
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, boss.yaw, p.ex, p.ey - 0.35, p.ez, { scale: 1.38, speed: 14.0, roll: -0.34, colorHex: col });
      this.triggerRiftTear(this.resolveBossRiftTearKind(key), boss.x, Math.max(gy + 1.52, boss.y + 1.55), boss.z, p.x - boss.x, 0, p.z - boss.z, boss.yaw, 2.2, 1.3, 2.7, -0.36, col, gy, 0.6);
      this.lastBossHazardAt = this.time;
    } else if (
      b.kind === 'charge' || b.kind === 'volley' || b.kind === 'ring' || b.kind === 'spiral' || b.kind === 'beam'
    ) {
      const atkRoll = b.kind === 'charge' ? 0.0 : b.kind === 'beam' ? 1.24 : b.kind === 'volley' ? 0.36 : -0.28;
      this.triggerBossBladeWave(key, boss.x, boss.y, boss.z, boss.h, boss.yaw, p.ex, p.ey - 0.35, p.ez, {
        scale: b.kind === 'beam' ? 1.46 : 1.3,
        speed: b.kind === 'volley' || b.kind === 'charge' ? 14.8 : 13.6,
        roll: atkRoll,
        colorHex: col,
      });
      if (b.kind === 'ring' || b.kind === 'spiral') {
        const gy = floorNear(w, boss.x, boss.z, p.y);
        this.triggerResonancePulse(this.resolveBossResonancePulseKind(key), boss.x, gy, boss.z, boss.yaw, 1.22, 9.4, 2.9, undefined, gy, 1.35);
      } else if (b.kind === 'charge') {
        const gy = floorNear(w, p.x, p.z, p.y);
        this.triggerPhantomSlash(this.resolveBossPhantomSlashKind(key), p.x, gy, p.z, boss.yaw, 1.2, 8.4, 2.75, atkRoll, col, gy, 1.15);
      }
      this.lastBossHazardAt = this.time;
    }
  }
  /** One tick of mining: the swing, the dig sound, three chips off the face. */
  private digTick(x: number, y: number, z: number, id: number, nx: number, ny: number, nz: number): void {
    const b = BLOCKS[id], l = this.world.getLight(x + nx, y + ny, z + nz), h = this.inv.held();
    this.handAnim.trigger(h ? item(h.k) : null, false, false);
    this.audio.play('dig_' + b.sound, 0.7);
    for (let i = 0; i < 3; i++) this.particles.spawn(x + 0.5 + nx * 0.55 + (Math.random() - 0.5) * 0.5, y + 0.5 + ny * 0.55 + (Math.random() - 0.5) * 0.5, z + 0.5 + nz * 0.55 + (Math.random() - 0.5) * 0.5,
      nx * 1.5 + (Math.random() - 0.5) * 2, ny * 1.5 + Math.random() * 2, nz * 1.5 + (Math.random() - 0.5) * 2, 0.5, 0.12, tintOf(id), 0, 14, T_LAYER[id * 6], true, (l >> 4) / 15, (l & 15) / 15);
  }

  // ---- loading ---------------------------------------------------------------------
  private showLoading(msg: string): void {
    this.loadMsg = msg;
    this.loading.show(msg);
  }
  // ---- the fixed step ----------------------------------------------------------------------------------
  /** The client's half of a tick: keys, the body, what the hands do, and the movement message that tells the host of it. */
  private tick(dt: number): void {
    const p = this.player, inp = this.input, invc = this.invc, inv = invc.inv, st = invc.stats, w = this.world, s = this.session;
    if (!this.ready) return;
    if (this.cutscene.active && (inp.hit('Space') || inp.hit('Escape'))) this.cutscene.skip();
    let sel = inv.sel;
    for (let i = 0; i < 9; i++) if (inp.hit(DIGITS[i])) sel = i;
    if (inp.wheel) sel = (((sel + inp.wheel) % 9) + 9) % 9;
    if (sel !== inv.sel) invc.setSel(sel);
    if (inp.hit('KeyH') && inp.locked) this.combat.quickHeal();
    if (inp.hit('KeyR') && inp.locked && !st.dead && (this.resCharge >= 100 || invc.modes.creative)) {
      const d = p.dir(this.v);
      s.send({ t: 'ult', d: [d.x, d.y, d.z] });
    }
    if (this.activeSkillCd > 0) this.activeSkillCd = Math.max(0, this.activeSkillCd - dt);
    if (inp.hit('KeyB') && inp.locked && !st.dead && this.activeSkill) {
      const d = p.dir(this.v);
      s.send({ t: 'art', d: [d.x, d.y, d.z] });
    }
    if (inp.hit('KeyN') && inp.locked && !st.dead && this.activeSkillCount > 1) {
      s.send({ t: 'artCycle', dir: 1 });
    }
    if (inp.hit('KeyZ') && inp.locked && !st.dead) {
      if (p.mount) {
        p.mount = null;
        s.send({ t: 'mount', on: false });
      } else {
        const keys: string[] = [];
        for (const sl of inv.acc) if (sl) keys.push(sl.k);
        for (const sl of inv.slots) if (sl) keys.push(sl.k);
        const best = bestMountIn(keys);
        if (best) {
          p.mount = best;
          s.send({ t: 'mount', on: true });
          this.audio.play('mount_summon', 0.85, 1);
        }
      }
    }
    if (st.dead && p.mount) p.mount = null;
    if (inp.hit('KeyQ')) invc.send({ o: 'dropHeld', all: inp.down('ControlLeft') || inp.down('ControlRight') });
    // the body and the hand read derived stats below: fold in what the keys above and the host's last word changed
    st.sync(inv);
    const gait = oldGait(st);
    p.moveMult = (1 + st.d.speed) * (p.inWater ? 1 + st.d.swim : 1) * gait.mul; p.canSprint = gait.sprint; p.jumpMult = Math.sqrt(1 + st.d.jump); p.extraJumps = st.d.extraJump;
    p.wing = st.wing; p.dash = st.dash; p.grapple = st.grapple;
    p.autoJump = this.cfg.settings.autoJump; p.canFly = invc.modes.creative && this.cfg.settings.flyToggle;
    p.frozen = st.dead;
    if (this.zipRide && !st.dead) {
      if (inp.hit('Space')) {
        // Space mid-zipline launches cleanly skyward into wing flight!
        this.zipRide = null;
        p.vy = 11.5; p.onGround = false; p.fallPeak = p.y;
        this.audio.play('grapple_release', 0.7, 1.2);
        this.triggerMobilityVfx('wing_launch_burst', p.x, p.y, p.z, p.yaw + Math.PI, 1.6, p.wing ? p.wing.color : UPDRAFT_COLOR);
      } else {
        const res = stepZiplineRide(this.zipRide, dt);
        p.px = p.x; p.py = p.y; p.pz = p.z;
        p.x = res.x; p.y = res.y; p.z = res.z;
        p.vx = 0; p.vy = 0; p.vz = 0; p.fallPeak = res.y;
        if (Math.random() < 0.45) this.particles.spawn(p.x, p.y + 1.1, p.z, (Math.random() - 0.5) * 1.6, 0.8, (Math.random() - 0.5) * 1.6, 0.28, 0.1, UPDRAFT_COLOR, 0.95, 2);
        if (res.done) { this.zipRide = null; p.vy = 4.2; }
      }
    } else {
      if (st.dead) this.zipRide = null;
      p.tick(dt, inp, w, this.time);
    }
    // on landing, liquid edge, dash burst, dive-slam, updraft launch, parry, or grapple latch/release the host hears at once; otherwise every MOVE_EVERY ticks
    const edge = p.landed > 0 || p.inWater !== this.wasWet || p.inLava !== this.wasLava || p.dashed || p.hooked || p.hookReleased || p.slammed > 0 || p.launched || p.parried;
    // Active mobility audio & particle wakes
    if (this.wingFlapCd > 0) this.wingFlapCd = Math.max(0, this.wingFlapCd - dt);
    const flapTriggered = p.flapN !== this.flapN;
    if (flapTriggered) this.flapN = p.flapN;
    const glideBurstStarted = !p.onGround && !!p.wing && p.gliding > 0 && this.wasGliding === 0;
    this.wasGliding = p.gliding;
    if ((flapTriggered || glideBurstStarted) && !p.onGround && p.wing && this.wingFlapCd <= 0) {
      this.wingFlapCd = 0.28;
      this.audio.play('wing_flap', glideBurstStarted ? 0.72 : 0.6, 0.92 + p.wing.tier * 0.05);
      this.triggerMobilityVfx('wing_launch_burst', p.x, p.y, p.z, p.yaw + Math.PI, glideBurstStarted ? 1.75 : 1.45, p.wing.color);
    }
    if (p.gliding > 0 && p.wing) {
      this.wakeT += dt;
      if (this.wakeT >= (p.gliding === 2 ? 0.045 : 0.1)) {
        this.wakeT = 0;
        const wc = p.wing.wakeColor, gw = p.wing.glow > 0.2 ? 0.9 : 0.2;
        for (let k = -1; k <= 1; k += 2) {
          const sx = Math.cos(p.yaw) * k * 0.75, sz = -Math.sin(p.yaw) * k * 0.75;
          this.particles.spawn(p.x + sx, p.y + 1.05, p.z + sz, (Math.random() - 0.5) * 1.4, -0.8 - Math.random() * 1.4, (Math.random() - 0.5) * 1.4, 0.45, 0.13, wc, gw, 2);
        }
      }
    } else this.wakeT = 0;
    if (p.dashed && p.dash) {
      this.audio.play('perfect_dodge', 0.85, 0.95 + p.dash.tier * 0.12);
      if (!p.onGround || this.hasNearbyHostile(10)) this.hud.combatCallout('dodge');
      p.shake(0.14);
      const dashYaw = p.dashDx * p.dashDx + p.dashDz * p.dashDz > 1e-4 ? Math.atan2(p.dashDx, p.dashDz) : p.yaw + Math.PI;
      this.triggerMobilityVfx('air_dash_ring', p.x, p.y + 0.95, p.z, dashYaw, p.onGround ? 1.3 : 1.45, p.dash.color);
      if (p.dash.key === 'prism_blink') {
        this.triggerMobilityVfx('warp_blink_ribbon', p.x, p.y + 1.0, p.z, dashYaw, 1.45, p.dash.color);
      }
      this.afterimages.spawn(p.x, p.y, p.z, p.yaw, p.dash.color, !!p.wing, -p.dashDx * 1.2, 0.2, -p.dashDz * 1.2, 0.3);
      this.combatVfx.spawnDodgeVortex(
        this.vfxPos.set(p.x, p.y + 0.95, p.z),
        this.vfxDir.set(p.dashDx, p.onGround ? 0.08 : clamp(p.vy * 0.06, -0.35, 0.35), p.dashDz),
        p.dash.color,
      );
      for (let i = 0; i < 14; i++) {
        this.particles.spawn(p.x + (Math.random() - 0.5) * 0.7, p.y + 0.3 + Math.random() * 1.3, p.z + (Math.random() - 0.5) * 0.7,
          -p.dashDx * (3 + Math.random() * 4), (Math.random() - 0.3) * 1.5, -p.dashDz * (3 + Math.random() * 4), 0.38, 0.14, p.dash.color, 0.85, 1);
      }
    }
    if ((p.dashT > 0 && p.dash) || (p.diving && p.wing)) {
      this.ghostT += dt;
      if (this.ghostT >= 0.045) {
        this.ghostT = 0;
        const col = p.diving && p.wing ? p.wing.color : p.dash!.color;
        this.afterimages.spawn(p.x, p.y, p.z, p.yaw, col, !!p.wing, 0, p.diving ? 1.5 : 0.15, 0, 0.24);
        if (p.diving && p.wing) {
          for (let i = 0; i < 4; i++) {
            this.particles.spawn(p.x + (Math.random() - 0.5) * 0.8, p.y + 0.6 + Math.random() * 0.9, p.z + (Math.random() - 0.5) * 0.8,
              (Math.random() - 0.5) * 2.2, 3.5 + Math.random() * 3, (Math.random() - 0.5) * 2.2, 0.32, 0.14, p.wing.wakeColor, 0.95, 2);
          }
        }
      }
    } else this.ghostT = 0;
    if (p.slammed > 0 && p.wing) {
      p.shake(0.36);
      const rad = 2.6 + p.wing.tier * 0.35;
      const slamYaw = p.yaw + Math.PI;
      const gy = floorNear(this.world, p.x, p.z, p.y);
      this.spawnGroundSlamVfx(p.x, gy, p.z, rad, p.wing.color);
      this.triggerMobilityVfx('dive_slam_crater', p.x, gy, p.z, slamYaw, clamp(rad * 0.72, 1.85, 3.2), p.wing.color);
      this.triggerImpactCrater(this.resolvePlayerCraterKind('molten_caldera_slam'), p.x, gy, p.z, clamp(rad * 0.74, 1.85, 3.4), slamYaw, 3.1, p.wing.color, true, 0.35);
      this.triggerResonancePulse(
        this.resolvePlayerResonancePulseKind(this.inv.held()?.k ?? ''),
        p.x,
        gy,
        p.z,
        slamYaw,
        clamp(rad * 0.3, 0.95, 1.42),
        clamp(rad * 2.1, 6.5, 11.5),
        2.75,
        undefined,
        gy,
        0.55,
      );
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        this.particles.spawn(p.x + Math.cos(ang) * 0.6, p.y + 0.22, p.z + Math.sin(ang) * 0.6,
          Math.cos(ang) * (rad * 2.2), 1.4 + Math.random() * 2.4, Math.sin(ang) * (rad * 2.2), 0.55, 0.16, p.wing.color, 0.9, 6);
      }
    }
    if (this.updraftSfxCd > 0) this.updraftSfxCd = Math.max(0, this.updraftSfxCd - dt);
    if (p.inUpdraft && !this.wasInUpdraft && this.updraftSfxCd <= 0) {
      this.audio.play('updraft_rush', 0.82, 1.0);
      this.updraftSfxCd = 1.5;
    }
    this.wasInUpdraft = p.inUpdraft;
    if (p.launched) {
      if (this.wingFlapCd <= 0) {
        this.wingFlapCd = 0.28;
        this.audio.play('wing_flap', 0.85, 1.35);
      }
      this.triggerMobilityVfx('wing_launch_burst', p.x, p.y, p.z, p.yaw + Math.PI, 1.85, p.wing ? p.wing.color : UPDRAFT_COLOR);
      p.shake(0.12);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        this.particles.spawn(p.x + Math.cos(ang) * 0.55, p.y + 0.2, p.z + Math.sin(ang) * 0.55,
          Math.cos(ang) * 1.4, 5.5 + Math.random() * 3.5, Math.sin(ang) * 1.4, 0.45, 0.14, UPDRAFT_COLOR, 0.9, 1);
      }
    }
    if (p.parried) {
      this.audio.play('swing', 0.65, 1.45);
      this.onSwing(false);
      this.slashArcs.spawnParryRing(p.x, p.y + 1.05, p.z);
      this.offhandView.triggerParryWard(false);
      const pDir = p.dir(this.v);
      const stanceParryKind = this.resolvePlayerParryBurstKind(this.inv.held()?.k ?? '');
      this.triggerParryBurst(
        stanceParryKind,
        p.x,
        Math.max(p.y + 1.25, p.y + p.eye - 0.24),
        p.z,
        pDir.x,
        pDir.y * 0.25,
        pDir.z,
        p.yaw,
        1.25,
        0.78,
        1.05,
        undefined,
        undefined,
        p.y,
        0.28,
      );
    }
    if (p.mantled) {
      this.audio.play('step_stone', 0.75, 1.25);
      p.shake(0.06);
    }
    if (p.slid) {
      this.audio.play('dash', 0.5, 0.72);
      this.combatVfx.spawnDodgeVortex(this.vfxPos.set(p.x, p.y + 0.55, p.z), this.vfxDir.set(p.slideDx, 0.05, p.slideDz), UPDRAFT_COLOR);
      for (let i = 0; i < 8; i++) {
        this.particles.spawn(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.12, p.z + (Math.random() - 0.5) * 0.5,
          -p.slideDx * (2 + Math.random() * 2), 0.7 + Math.random() * 1.2, -p.slideDz * (2 + Math.random() * 2), 0.35, 0.11, UPDRAFT_COLOR, 0.2, 8);
      }
    }
    if (p.hooked && p.hook && p.grapple) {
      this.audio.play('grapple_fire', 0.8, 0.95 + p.grapple.tier * 0.15);
      for (let i = 0; i < 10; i++) {
        this.particles.spawn(p.hook[0], p.hook[1], p.hook[2], (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.35, 0.11, p.grapple.color, 0.9, 8);
      }
    } else if (p.hookReleased) {
      this.audio.play('grapple_release', 0.55);
    }
    this.wasLava = p.inLava;
    // water entry: a splash scaled by how hard we hit it, and a softer one as the head crosses the surface
    if (this.splashCd > 0) this.splashCd -= dt;
    if (p.inWater !== this.wasWet) {
      this.wasWet = p.inWater;
      const fall = (p.py - p.y) * 60;
      if (p.inWater && fall > 3 && this.splashCd <= 0) {
        this.splashCd = 0.6;
        const hard = Math.min(1, 0.25 + fall * 0.05), sy = Math.floor(p.y + 0.4) + 0.9, l = w.getLight(Math.floor(p.x), Math.floor(sy) + 1, Math.floor(p.z)), n = 6 + Math.round(hard * 10);
        this.audio.play('splash', hard);
        for (let i = 0; i < n; i++) this.particles.spawn(p.x + (Math.random() - 0.5) * 0.6, sy, p.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2.5, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 2.5, 0.5, 0.09, 0xbfe4ff, 0, 14, -1, false, (l >> 4) / 15, (l & 15) / 15);
        if (fall > 12) p.shake(0.12);
      }
    }
    if (p.headInWater !== this.wasUnder) { this.wasUnder = p.headInWater; if (this.splashCd <= 0) { this.splashCd = 0.4; this.audio.play('splash', 0.3, p.headInWater ? 0.6 : 1.2); } }
    this.combat.tick(dt); this.fx.tick(dt); invc.tick(dt);

    // landing, mount gallop cadence, and footsteps
    if (p.landed > 1.2) { const below = w.getBlock(Math.floor(p.x), Math.floor(p.y - 0.2), Math.floor(p.z)); this.audio.play('step_' + (BLOCKS[below]?.sound ?? 'stone'), Math.min(1, p.landed * 0.25)); }
    if (this.mountGallopCd > 0) this.mountGallopCd = Math.max(0, this.mountGallopCd - dt);
    if (p.mount && p.onGround && !p.inWater && !p.flying && p.hspeed > 3.5) {
      if (this.mountGallopCd <= 0) {
        if (p.mount.key !== 'astral_hoverboard') {
          const speedFactor = clamp((p.hspeed - 3.5) / 8, 0, 1);
          this.mountGallopCd = Math.max(0.28, 0.36 - speedFactor * 0.06);
          this.audio.play('mount_gallop', 0.56, (p.mount.key === 'cloud_strider_bridle' ? 1.06 : 0.95) + speedFactor * 0.08);
        } else {
          this.mountGallopCd = 0.36;
        }
      }
    } else if (!p.mount) {
      this.mountGallopCd = 0;
    }
    // a footfall each time the stride phase passes the bottom of the view bob
    const sn = Math.floor(p.walkDist / STRIDE + 0.5);
    if (sn !== this.stepN) { this.stepN = sn; if (p.onGround && !p.mount) { const below = w.getBlock(Math.floor(p.x), Math.floor(p.y - 0.2), Math.floor(p.z)); if (below) this.audio.play('step_' + BLOCKS[below].sound, p.sneaking ? 0.25 : 0.6); } }

    if (++this.moveT >= MOVE_EVERY || edge) { this.moveT = 0; s.move(); }
    s.probe();
    this.interact.tick(dt, inp, this.blocks, this.combat, inp.locked && !st.dead);
    if (inp.clicks[1] && this.interact.hit.hit && invc.send({ o: 'pick', id: this.interact.hit.id }).ok) this.audio.play('click', 0.4);

    this.clock += dt / DAY_LENGTH;
    this.quests.tick(dt);
    this.portalHud(dt);

    // prompts
    const h = this.interact.hit;
    let prompt: string | null = null;
    // townsfolk first, as secondary() tries them before blocks; the ray is cheap but only needs checking a few times a second
    if (--this.npcPromptT <= 0) {
      this.npcPromptT = 6;
      const d = p.dir(this.v), r = rayHitMobs(this.ents.mobs, p.x, p.y + p.eye, p.z, d.x, d.y, d.z, h.hit ? Math.min(4, h.dist) : 4, 0.15, IS_NPC);
      this.npcPrompt = null; this.npcMob = null;
      if (r && (npcOf(r.m.def.key) || r.m.def.key === 'n_walker')) {
        this.npcMob = r.m;
        let t = TRADE_PROMPT.get(r.m.def.key);
        // a householder on the road does not trade: it is spoken to
        if (!t) { t = npcOf(r.m.def.key) ? tx('prompt:trade', { name: r.m.def.name }) : tx('prompt:talk', { name: r.m.def.name }); TRADE_PROMPT.set(r.m.def.key, t); }
        this.npcPrompt = t;
      }
    }
    if (this.npcPrompt) prompt = this.npcPrompt;
    this.hud.setTarget(this.npcMob ? { mob: this.npcMob } : h.hit && h.dist < this.blocks.reach() ? { block: h.id } : null);
    if (this.npcPrompt) { /* the townsperson's prompt stands */ }
    else if (h.hit && h.dist < this.blocks.reach()) {
      const u = BLOCKS[h.id].use;
      if (u && u.startsWith('altar')) { const n = +u.slice(5), held = inv.held(); prompt = this.ents.boss() ? null : held && item(held.k).use === SUMMON_USE[n] ? (n === 7 && !isNight(this.clock) ? tx('prompt:night_only') : ALTAR_OFFER[n]) : ALTAR_NEED[n]; }
      else if (u) prompt = u === 'bed' ? tx('prompt:bed') : u === 'guestbed' ? tx('prompt:room') : u === 'berries' ? tx('prompt:berries') : u === 'nest' || u === 'burn' || u === 'fitted' ? null : tx('prompt:open');
      else if (!this.blocks.harvests(h.id) && BLOCKS[h.id].hard >= 0) { const tier = TIERS[Math.max(0, BLOCKS[h.id].power - 1)].name; prompt = tx('prompt:needs_pick', { a: article(tier), tier }); }
    }
    this.hud.setPrompt(this.win.open || this.menu.open ? null : !inp.locked && !inp.uiMode ? tx('prompt:take_control') : prompt);
  }

  /** The portal overlay. The crossing is the host's to time; the same test on this client's own position draws the veil. */
  private portalHud(dt: number): void {
    const p = this.player, id = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z));
    const kind = id === B.hollow_portal ? 1 : id === B.rift_portal ? 2 : 0, open = this.win.open;
    if (!kind) { this.portalArmed = true; if (this.portalT > 0) this.portalT = Math.max(0, this.portalT - dt * 2); }
    else if (this.portalArmed && !open) this.portalT = Math.min(1.6, this.portalT + dt);
    let a = this.portalA, gold = this.portalGold;
    if (!kind) { a = this.portalT / 1.6; gold = false; } else if (this.portalArmed && !open) { a = Math.min(1, this.portalT / 1.6); gold = kind === 2; }
    if (a !== this.portalA || gold !== this.portalGold) { this.portalA = a; this.portalGold = gold; this.hud.setPortal(a, gold); }
  }

  // ---- frame ----------------------------------------------------------------------------------------
  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const gap = now - this.last, dt = Math.min(0.1, gap / 1000);
    // a hidden tab draws no frames: what a frame does not count did not pass for a host this page steps either
    if (gap > 100 && this.cfg.step) this.heldMs += gap - 100;
    this.last = now;
    // &det: time passes only in the frames a script runs (T.frame, T.step, T.run); the display's frames only draw
    void this.runFrame(this.cfg.det ? 0 : dt);
  };
  /** The pause menu stops this client's ticks only where the host stands still with it: a server never does. */
  private get still(): boolean { return this.paused && this.session.local; }
  /** Drive the game without requestAnimationFrame (automated tests, background tabs). */
  async pump(seconds: number): Promise<void> {
    const ch = new MessageChannel();
    const yieldNow = (): Promise<void> => new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
    for (let t = 0; t < seconds; t += STEP) { await this.scriptFrame(STEP); this.last = performance.now(); await yieldNow(); }
  }
  /** A frame a script runs (`T.frame`, `T.run`, `T.loaded`). It waits out a display frame still awaiting its step instead
   *  of standing in for it, so its own `dt` is always counted. */
  async scriptFrame(dt: number): Promise<void> {
    this.drivenAt = performance.now();
    if (!this.driveT) this.driveT = setTimeout(this.driveEnd, DRIVEN_MS + 1);
    while (this.busy) await this.busy;
    await this.runFrame(dt);
  }
  private driveEnd = (): void => {
    const left = DRIVEN_MS - (performance.now() - this.drivenAt);
    this.driveT = left >= 0 ? setTimeout(this.driveEnd, left + 1) : null;
    if (!this.driveT) this.syncPause();
  };
  /** One frame. Where this client drives the host's clock and a step has to wait (for storage, or for another thread), the
   *  frame ends when the step has: the promise returned says when, and a frame that starts meanwhile does nothing. */
  runFrame(dt: number): Promise<void> | void {
    if (this.busy) return this.busy;
    this.time += dt;
    const p = this.player, inp = this.input, sens = 0.0023 * this.cfg.settings.sens, w = this.world;
    if (inp.locked && !this.stats.dead) p.look(inp.dx, inp.dy, sens);
    const t0 = performance.now();
    this.session.pump();
    if (this.joined) {
      w.update(p.x, p.z, this.ready ? 1.5e6 : 8e6);
      // the subscription timers run in seconds: a look four times a second is plenty
      if ((this.frameN++ & 15) === 0) w.vox.tick(t0, p.x, p.z);
      w.vox.flush(t0);
    }
    if (!this.ready) this.checkReady();
    const t1 = performance.now();
    this.nTicks = 0; this.tickMs = 0;
    if (!this.cfg.step) this.syncPause();
    else if (this.paused) { if (!this.pausedAt) this.pausedAt = t1; }
    else if (this.pausedAt) { this.heldMs += t1 - this.pausedAt; this.pausedAt = 0; }
    // a host told to stand still hears nothing of ticks run meanwhile, and would take their moves all in one step. A server's
    // world goes on under the pause menu, and so do the moves that tell it this player is still there (4.2, 7.9)
    if (!this.still && !this.hostPaused) {
      this.acc += dt;
      const wait = this.runTicks();
      if (wait) return (this.busy = wait.then(() => { this.busy = null; this.endFrame(dt, t0, t1); }, (e) => { this.busy = null; console.error('a step failed', e); }));
    } else inp.endTick();   // no tick runs while paused, so presses made in the menu must not fire on resume
    this.endFrame(dt, t0, t1);
  }
  /** The whole steps this frame owes, at most five: each is the session pumped, the client's tick, one step of the host
   *  where this client drives it, and the session pumped again, so that what the step answered is in before the next tick.
   *  Null when all of them ran; else a promise for the rest. */
  private runTicks(): Promise<void> | null {
    const step = this.cfg.step, s = this.session;
    while (this.acc >= STEP && this.nTicks < 5) {
      const t0 = performance.now();
      if (this.nTicks) s.pump();
      this.tick(STEP); this.acc -= STEP;
      if (++this.nTicks === 1) this.input.endTick();
      const wait = step ? step() : null;
      if (wait) { this.tickMs += performance.now() - t0; return wait.then(() => { const t = performance.now(); this.afterStep(); this.tickMs += performance.now() - t; const more = this.runTicks(); if (more) return more; }); }
      this.afterStep();
      this.tickMs += performance.now() - t0;
    }
    if (this.nTicks === 5) this.acc = 0;
    return null;
  }
  private afterStep(): void {
    this.session.pump();
    this.ents.netTick(STEP);
  }
  private endFrame(dt: number, t0: number, t1: number): void {
    const p = this.player, inp = this.input;
    const t2 = performance.now();
    const pm = this.syncStudioState();
    const freeze = this.still || pm.pausedFrame;
    const activeFov = this.photoFovActive ? pm.fov : this.cfg.settings.gfx.fov;
    if (!this.still) this.world.pumpEdits();
    const a = freeze ? 1 : this.acc / STEP;
    p.applyCamera(this.gfx.camera, a, freeze ? 0 : dt, activeFov, this.time, this.cfg.settings.bob, this.cfg.settings.shake);
    const activeBoss = this.ents.boss();
    if (activeBoss?.def.boss) this.recordBossStart(activeBoss.def.key);
    if (!freeze) {
      const vdt = this.combatJuice.scaleDt(dt);
      this.domainShift.update(vdt, this.time, { x: p.ex, y: p.ey, z: p.ez }, activeBoss ? { id: activeBoss.id, key: activeBoss.def.key, hp: activeBoss.hp, maxHp: activeBoss.maxHp, x: activeBoss.x, y: activeBoss.y, z: activeBoss.z } : null, this.domAudio());
      const msMob = this.moonswordView.active ? this.ents.mob(this.moonswordView.mobId) : null;
      this.moonswordView.update(vdt, this.time, msMob ? { x: msMob.x, y: msMob.y, z: msMob.z, yaw: msMob.yaw } : null);
      const tmpMob = this.tempestView.active ? this.ents.mob(this.tempestView.mobId) : null;
      this.tempestView.update(vdt, this.time, tmpMob ? { x: tmpMob.x, y: tmpMob.y, z: tmpMob.z, yaw: tmpMob.yaw } : null);
      const solMob = this.solarView.active ? this.ents.mob(this.solarView.mobId) : null;
      this.solarView.update(vdt, this.time, solMob ? { x: solMob.x, y: solMob.y, z: solMob.z, yaw: solMob.yaw } : null);
      const frsMob = this.frostView.active ? this.ents.mob(this.frostView.mobId) : null;
      this.frostView.update(vdt, this.time, frsMob ? { x: frsMob.x, y: frsMob.y, z: frsMob.z, yaw: frsMob.yaw } : null);
      const vdbMob = this.voidView.active ? this.ents.mob(this.voidView.mobId) : null;
      this.voidView.update(vdt, this.time, vdbMob ? { x: vdbMob.x, y: vdbMob.y, z: vdbMob.z, yaw: vdbMob.yaw } : null);
      this.combatJuice.update(dt);
      this.combatVfx.update(vdt);
      this.combatFinishers.update(vdt);
      this.mobilityVfx.update(vdt);
      this.spellCircles.update(vdt, this.time);
      this.echoResonance.update(vdt, this.time);
      this.impactCraters.update(vdt, this.time);
      if (this.orbitalBeamVfx.activeCount() > 0) {
        this.orbitalBeamVfx.update(vdt, this.time);
        this.orbitalBeamVfx.group.visible = this.orbitalBeamVfx.activeCount() > 0;
      } else {
        this.orbitalBeamVfx.group.visible = false;
      }
      if (this.domainNovaVfx.activeCount() > 0) {
        this.domainNovaVfx.update(vdt, this.time);
        this.domainNovaVfx.group.visible = this.domainNovaVfx.activeCount() > 0;
      } else {
        this.domainNovaVfx.group.visible = false;
      }
      if (this.bladeWaveVfxView.activeCount() > 0) {
        this.bladeWaveVfxView.update(vdt, this.time);
        this.bladeWaveVfxView.group.visible = this.bladeWaveVfxView.activeCount() > 0;
      } else {
        this.bladeWaveVfxView.group.visible = false;
      }
      if (this.celestialSummonVfx.getActiveCount() > 0) {
        this.celestialSummonVfx.update(vdt, this.time);
        this.celestialSummonVfx.group.visible = this.celestialSummonVfx.getActiveCount() > 0;
      } else {
        this.celestialSummonVfx.group.visible = false;
      }
      if (this.sigilFieldVfx.getActiveCount() > 0) {
        this.sigilFieldVfx.update(vdt, this.time);
        this.sigilFieldVfx.group.visible = this.sigilFieldVfx.getActiveCount() > 0;
      } else {
        this.sigilFieldVfx.group.visible = false;
      }
      if (this.meteorBarrageVfx.getActiveCount() > 0) {
        this.meteorBarrageVfx.update(vdt, this.time);
        this.meteorBarrageVfx.group.visible = this.meteorBarrageVfx.getActiveCount() > 0;
      } else {
        this.meteorBarrageVfx.group.visible = false;
      }
      if (this.riftTearVfx.getActiveCount() > 0) {
        this.riftTearVfx.update(vdt, this.time);
        this.riftTearVfx.group.visible = this.riftTearVfx.getActiveCount() > 0;
      } else {
        this.riftTearVfx.group.visible = false;
      }
      if (this.parryBurstVfx.getActiveCount() > 0) {
        this.parryBurstVfx.update(vdt, this.time);
        this.parryBurstVfx.group.visible = this.parryBurstVfx.getActiveCount() > 0;
      } else {
        this.parryBurstVfx.group.visible = false;
      }
      if (this.astralChainVfx.getActiveCount() > 0) {
        this.astralChainVfx.update(vdt, this.time);
        this.astralChainVfx.group.visible = this.astralChainVfx.getActiveCount() > 0;
      } else {
        this.astralChainVfx.group.visible = false;
      }
      if (this.executionBurstVfx.getActiveCount() > 0) {
        this.executionBurstVfx.update(vdt, this.time);
        this.executionBurstVfx.group.visible = this.executionBurstVfx.getActiveCount() > 0;
      } else {
        this.executionBurstVfx.group.visible = false;
      }
      if (this.resonancePulseVfx.getActiveCount() > 0) {
        this.resonancePulseVfx.update(vdt, this.time);
        this.resonancePulseVfx.group.visible = this.resonancePulseVfx.getActiveCount() > 0;
      } else {
        this.resonancePulseVfx.group.visible = false;
      }
      if (this.phantomSlashVfx.getActiveCount() > 0) {
        this.phantomSlashVfx.update(vdt, this.time);
        this.phantomSlashVfx.group.visible = this.phantomSlashVfx.getActiveCount() > 0;
      } else {
        this.phantomSlashVfx.group.visible = false;
      }
      this.updateWorldWeaponInfusions(vdt, p.x, p.y, p.z);
      this.syncBossHazards(activeBoss);
      this.bossHazardView.update(vdt, this.time);
      this.bossAscensionVfx.update(vdt, this.time);
      this.syncStatusAuras(vdt);
      this.syncGuardianShields(vdt);
      this.updateArcTethers(vdt);
      this.syncSpiritArsenals(vdt);
      this.updateCastAuraCharge(vdt);
      this.castAuraView.update(vdt, this.time);
      const activeDomId = (this.domainShift.phase === 'cutscene' || this.domainShift.phase === 'active') ? this.domainShift.domainId : 0;
      this.ambientFx.update(vdt, this.time, p.ex, p.ey, p.ez, this.dim, this.world.biomeAt(Math.floor(p.x), Math.floor(p.z)), isNight(this.clock), activeDomId, this.flags.has(BROKEN_FLAG));
      this.ultView.update(dt, this.time);
      this.starfallView.update(dt, this.time, { x: p.ex, y: p.ey, z: p.ez });
      this.mountView.update(dt, this.time, p.mount?.key ?? null, p.ex, p.ey - p.eye, p.ez, p.yaw, p.vx, p.vy, p.vz, p.onGround, true);
      const echoKeys: string[] = [];
      for (const sl of this.inv.acc) if (sl) echoKeys.push(sl.k);
      let activeEcho = bestEchoIn(echoKeys);
      if (!activeEcho) {
        const hotKeys: string[] = [];
        for (let i = 0; i < 9; i++) if (this.inv.slots[i]) hotKeys.push(this.inv.slots[i]!.k);
        activeEcho = bestEchoIn(hotKeys);
      }
      const nextEchoKey = activeEcho?.key ?? null;
      if (this.ready) {
        if (!this.echoInitSynced) {
          this.echoInitSynced = true;
          this.lastEchoKey = nextEchoKey;
        } else if (nextEchoKey !== this.lastEchoKey) {
          this.lastEchoKey = nextEchoKey;
          if (nextEchoKey) {
            this.echoView.pulse();
            if (this.time - this.lastEchoSummonAt >= 0.9) {
              this.lastEchoSummonAt = this.time;
              this.audio.play('echo_summon', 0.72, 1.0);
            }
            const fwdYaw = p.yaw + Math.PI;
            this.triggerEchoResonance(
              this.resolveEchoCompanionResonanceKind(nextEchoKey),
              p.x + Math.sin(fwdYaw) * 1.85,
              p.y,
              p.z + Math.cos(fwdYaw) * 1.85,
              fwdYaw,
              0.96,
              2.6,
              undefined,
              false,
              0.85,
            );
          }
        }
      }
      this.echoView.update(dt, this.time, nextEchoKey, p.ex, p.ey - p.eye, p.ez, p.yaw);
      const echoStriking = this.echoView.isStriking;
      if (echoStriking && !this.wasEchoStriking && this.ready && this.time - this.lastEchoSummonAt >= 0.9) {
        this.lastEchoSummonAt = this.time;
        this.audio.play('echo_summon', 0.68, 1.04);
        const fwdYaw = p.yaw + Math.PI;
        this.triggerEchoResonance(
          this.resolveEchoCompanionResonanceKind(nextEchoKey),
          p.x + Math.sin(fwdYaw) * 2.1,
          p.y,
          p.z + Math.cos(fwdYaw) * 2.1,
          fwdYaw,
          1.0,
          2.3,
          undefined,
          false,
          1.4,
        );
      }
      this.wasEchoStriking = echoStriking;
      this.ziplineView.update(this.time);
      if (p.mount && p.hspeed > 4.5 && Math.random() < dt * 20) {
        this.particles.spawn(p.x + (Math.random() - 0.5) * 0.5, p.y + 0.18, p.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 1.1, (Math.random() - 0.5) * 1.2, 0.32, 0.11, p.mount.wakeColor, 0.9, 2);
      }
      this.slashArcs.update(dt);
      this.artView.update(dt);
      this.beamView.update(dt, this.time);
      this.trialView.update(dt, this.time, this.world, this.player.x, this.player.y, this.player.z, this.dim);
      this.portalView.update(dt, this.time, this.world, this.player.x, this.player.y, this.player.z, this.dim);
      this.skyShrineView.update(dt, this.time, this.seed, this.player.x, this.player.y, this.player.z, this.dim, this.gen);
      this.monolithView.update(dt, this.time, this.seed, this.player.x, this.player.y, this.player.z, this.dim, this.gen);
      this.weatherView.update(dt, this.time, this.seed, this.clock, p.ex, p.ey, p.ez, this.dim, this.world.biomeAt(Math.floor(p.x), Math.floor(p.z)), this.syncWeatherAnchors(), p.y);
      if (this.thunderSfxCd > 0) this.thunderSfxCd = Math.max(0, this.thunderSfxCd - dt);
      const boltCount = this.weatherView.activeLightningCount;
      const boltFlash = this.weatherView.lightningFlash;
      if (this.thunderSfxCd <= 0 && (boltCount > this.lastLightningCount || (boltFlash > 0.12 && this.lastLightningFlash <= 0.05))) {
        this.audio.play('thunder_crack', 0.82, 0.92 + Math.random() * 0.16);
        this.thunderSfxCd = 0.8;
      }
      this.lastLightningCount = boltCount;
      this.lastLightningFlash = boltFlash;
      this.eventSkyView.update(dt, this.time, { x: p.ex, y: p.ey, z: p.ez }, this.dim);
      this.pedestals.update(this.time);
      this.stationView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim);
      this.altarView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim, this.flags);
      if (!this.win.open) this.openChestAt = null;
      this.lootBeams.update(vdt, this.time, this.ents.drops, p.x, p.y, p.z);
      this.chestView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim, this.openChestAt);
      this.floraView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim, this.weatherView.state);
      this.landmarkPropsView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim, this.weatherView.state);
      this.liquidVfxView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim);
      this.oreVeinView.update(vdt, this.time, this.world, p.x, p.y, p.z, this.dim);
      this.ambientWorldView.updateFrame(vdt, this.time, this.world, p.x, p.y, p.z, this.dim, this.clock, isNight(this.clock), this.world.biomeAt(Math.floor(p.x), Math.floor(p.z)), this.weatherView.state);
      this.arenaPropsView.updateFrame(vdt, this.time, this.world, p.x, p.y, p.z, this.dim, this.weatherView.state);
      this.townAccentsView.update(vdt, this.time, p.x, p.y, p.z, this.dim, this.world, this.effectiveClockFrac());
      this.dungeonPropsView.update(vdt, this.time, p.x, p.y, p.z, this.dim, this.dungeonPropWorld);
      this.updateWayfarerStructures(vdt, p.x, p.z);
      this.updatePortalGateways(vdt, p.x, p.z);
      this.updateShrineMonuments(vdt, p.x, p.y, p.z);
      this.updateRitualBanners(vdt, p.x, p.z);
      this.updateGuardianStatues(vdt, p.x, p.y, p.z);
      this.updateAwakeningOrbs(vdt, p.x, p.y, p.z);
      this.updateTownMarket(vdt, p.x, p.y, p.z);
      this.updateBiomeRuins(vdt, p.x, p.y, p.z);
      this.updateDungeonTraps(vdt, p.x, p.y, p.z);
      this.updateTreasureChests(vdt, p.x, p.y, p.z);
      this.updateCampShrines(vdt, p.x, p.y, p.z);
      this.updateGuildWorkshops(vdt, p.x, p.y, p.z);
      this.updateTrophyMonuments(vdt, p.x, p.y, p.z);
      this.updateWaybeacons(vdt, p.x, p.y, p.z);
      this.updateSkyDocks(vdt, p.x, p.y, p.z);
      this.updateCitadelRelics(vdt, p.x, p.y, p.z);
      this.updateSanctuaryBridges(vdt, p.x, p.y, p.z);
      this.updateAstralObservatories(vdt, p.x, p.y, p.z);
      this.updateCitadelGates(vdt, p.x, p.y, p.z);
      this.updateSanctuaryFountains(vdt, p.x, p.y, p.z);
      this.updateClockTowers(vdt, p.x, p.y, p.z);
      this.updateWarMonuments(vdt, p.x, p.y, p.z);
      this.updateSanctuaryPavilions(vdt, p.x, p.y, p.z);
      const reliquaryVis = this.dim === 0 && this.isWorldPropPoolVisible(this.reliquaryEntries);
      this.reliquaryGallery.group.visible = reliquaryVis;
      if (reliquaryVis) this.reliquaryGallery.update(vdt, this.time, p.x, p.y, p.z);
    }
    const domainCine = this.domainShift.applyCamera(this.gfx.camera, { x: p.ex, y: p.ey, z: p.ez }, p.yaw, p.pitch, activeFov);
    if (!domainCine) this.cutscene.update(dt, this.gfx.camera, this.time, activeFov);
    const cine = domainCine || this.cutscene.active;
    const hideHud = cine || pm.cleanFrame;
    if (hideHud && !this.hudHiddenByCine) {
      this.hudHiddenByCine = true;
      this.hud.setVisible(false);
    } else if (!hideHud && this.hudHiddenByCine) {
      this.hudHiddenByCine = false;
      this.hud.setVisible(this.hudOn);
    }
    const ultFx = !cine ? this.ultView.applyCamera(this.gfx.camera, activeFov) : null;
    if (!cine && !freeze) {
      const punch = this.combatJuice.sampleCameraOffset(dt);
      if (punch.x || punch.y || punch.z || punch.pitch || punch.yaw || punch.roll || punch.fov) {
        this.gfx.camera.position.x += punch.x;
        this.gfx.camera.position.y += punch.y;
        this.gfx.camera.position.z += punch.z;
        this.gfx.camera.rotation.x += punch.pitch;
        this.gfx.camera.rotation.y += punch.yaw;
        this.gfx.camera.rotation.z += punch.roll;
        if (punch.fov) {
          this.gfx.camera.fov = Math.max(45, Math.min(115, this.gfx.camera.fov + punch.fov));
          this.gfx.camera.updateProjectionMatrix();
        }
      }
    }
    if (pm.freeOrbit && !cine) {
      if (!freeze) this.photoOrbitAngle += dt * 0.45;
      const ang = p.yaw + this.photoOrbitAngle;
      const dist = 4.6;
      this.gfx.camera.position.set(p.ex + Math.sin(ang) * dist, p.ey + 1.15, p.ez + Math.cos(ang) * dist);
      this.gfx.camera.lookAt(p.ex, p.ey - 0.35, p.ez);
    }
    this.interact.aim(this.blocks.reach(), inp.locked && !this.stats.dead && !cine && !pm.freeOrbit);
    this.audio.lx = p.x; this.audio.ly = p.y + p.eye; this.audio.lz = p.z;
    this.updateEnv(dt);
    if (this.world.uploadsThisFrame > 0) this.gfx.shadowDirty = true;
    this.gfx.update(this.time, this.env, this.gfx.camera.position);
    this.celestialView.update(
      freeze ? 0 : dt,
      this.time,
      this.gfx.camera.position,
      this.dim,
      this.effectiveClockFrac(),
      this.weatherView.state.kind === 'clear' ? 0 : this.weatherView.state.intensity,
    );
    this.gfx.flash = 0;
    const domAtmo = this.domainShift.getAtmosphere();
    if (domAtmo.intensity > 0.001) this.gfx.applyDomainOverride(domAtmo);
    else this.gfx.applyDomainOverride(this.eventSkyView.getAtmosphere());
    if (this.dmFlashT > 0) {
      this.gfx.setFlash(Math.max(this.gfx.flash, this.dmFlashT), this.dmFlashCol);
      if (!freeze) this.dmFlashT = Math.max(0, this.dmFlashT - dt * 1.1);
    }
    if (this.weatherView.lightningFlash > this.gfx.flash) {
      this.gfx.setFlash(this.weatherView.lightningFlash, 0x99d8ff);
    }
    if (ultFx) {
      if (ultFx.letterbox > this.gfx.letterbox) this.gfx.letterbox = ultFx.letterbox;
      if (ultFx.flash > this.gfx.flash) this.gfx.flash = ultFx.flash;
    }
    this.world.setCull(this.gfx.camera.position.x, this.gfx.camera.position.z);
    if (!freeze) { this.particles.update(dt, this.world); this.slash.update(dt); }
    this.gfx.bossVfx.update(this.paused || pm.pausedFrame ? 0 : dt, this.time);
    this.grappleView.update(freeze ? 0 : dt, p.ex, p.ey - p.eye, p.ez, p.yaw, p.hook, p.grapple);
    if (!freeze) { this.afterimages.update(dt); this.beacons.update(dt, this.time, p.x, p.y, p.z, this.world); this.haloView.update(dt, this.time, p.ex, p.ey - p.eye, p.ez); }
    this.hiddenBossIds.clear();
    if (this.moonswordView.active && this.moonswordView.mobId > 0) this.hiddenBossIds.add(this.moonswordView.mobId);
    if (this.tempestView.active && this.tempestView.mobId > 0) this.hiddenBossIds.add(this.tempestView.mobId);
    if (this.solarView.active && this.solarView.mobId > 0) this.hiddenBossIds.add(this.solarView.mobId);
    if (this.frostView.active && this.frostView.mobId > 0) this.hiddenBossIds.add(this.frostView.mobId);
    if (this.voidView.active && this.voidView.mobId > 0) this.hiddenBossIds.add(this.voidView.mobId);
    this.boxes.begin(); this.ents.render(this.boxes, a, this.time, this.hiddenBossIds); this.boxes.end();
    this.deathFx.update(freeze ? 0 : dt, this.time);
    this.npcEmotes.update(freeze ? 0 : dt, this.time, this.ents.mobs, a, p.ex, p.ey - p.eye, p.ez, this.npcMob?.id ?? 0);
    if (this.ready && this.dim === 0 && ((this.trophySyncT -= freeze ? 0 : dt) <= 0 || this.invc.inv.rev !== this.trophyInvRev || this.flags.size !== this.trophyFlagsN || this.rpg.rev.town !== this.trophyTownRev || this.rpg.rev.progress !== this.trophyProgressRev || this.rpg.rev.pylons !== this.trophyPylonsRev)) {
      this.trophySyncT = 0.5; this.trophyInvRev = this.invc.inv.rev; this.trophyFlagsN = this.flags.size;
      this.trophyTownRev = this.rpg.rev.town; this.trophyProgressRev = this.rpg.rev.progress; this.trophyPylonsRev = this.rpg.rev.pylons;
      this.trophyGallery.sync(buildSanctuaryTrophyPlacements(collectOwnedTrophyIds(this.invc.inv.slots, this.flags), this.worldSpawn[0], this.worldSpawn[1], (x, z) => { const ty = this.world.topY(Math.floor(x), Math.floor(z)); return ty >= 0 ? ty + 1 : Math.floor(p.y); }, 0), 0);
      this.syncReliquaryGallery(p.x, p.y, p.z);
    }
    this.trophyGallery.setPlayerPos(p.ex, p.ey - p.eye, p.ez);
    this.trophyGallery.update(freeze ? 0 : dt);
    this.ents.renderDrops(a);
    const showHand = this.ready && !this.stats.dead && !cine && !pm.cleanFrame && !pm.freeOrbit;
    this.updateHand(freeze ? 0 : dt, showHand);
    this.gfx.render(showHand && this.hudOn);
    this.hud.update(dt);
    this.host.frame();
    this.audio.update();
    const t3 = performance.now(), pr = this.prof;
    if (this.ready && !this.still && !document.hidden && this.world.uploadsThisFrame === 0) this.gfx.tune(dt * 1000, t3 - t0);
    // a step that had to wait is not time this thread worked: `tick` counts the ticks themselves
    pr.world = Math.max(pr.world, t1 - t0); pr.tick = Math.max(pr.tick, this.tickMs); pr.render = Math.max(pr.render, t3 - t2);
    if (this.debug.frame(dt)) { this.debug.set(this.debugLines()); pr.world = pr.tick = pr.render = 0; }
    inp.endFrame();
  }

  /** Behind the loading screen: when the place is meshed, tell the host; it lands the player and answers with the `tp` that puts it in play. */
  private checkReady(): void {
    const p = this.player, w = this.world, c = w.counts();
    // three stages, so that a long stall reads as one slow stage: the host's answer, the ground meshed, the landing
    this.loading.progress(c.meshed / 49, this.loadMsg, [!this.joined ? 1 : this.readySent === this.tpId ? 3 : 2, 3]);
    if (!this.joined || this.readySent === this.tpId || !w.areaMeshed(p.x, p.z, 3) || (this.cfg.det && c.waiting > 0)) return;
    this.readySent = this.tpId;
    this.session.send({ t: 'ready', tp: this.tpId });
  }

  private updateEnv(dt: number): void {
    const p = this.player, e = this.env, w = this.world;
    const x = Math.floor(p.x), y = Math.floor(p.y + p.eye), z = Math.floor(p.z);
    const bio = BIOMES[w.biomeAt(x, z)] ?? BIOMES[0], k = Math.min(1, dt * 0.8);
    for (let i = 0; i < 3; i++) e.fogTint[i] += (bio.fog[i] - e.fogTint[i]) * k;
    e.haze += (bio.haze - e.haze) * k;
    const sky = w.getLight(x, y, z) >> 4;
    if (this.ready) this.gfx.setEye(dt, w.getLight(x, y, z), bio.water);
    const caveT = DIMS[this.dim].hasSky && sky < 5 && y < w.topY(x, z) - 4 ? 1 : 0;
    e.cave += (caveT - e.cave) * Math.min(1, dt * 1.2);
    e.underwater = p.headInWater; e.time = this.effectiveClockFrac(); e.dim = this.dim;
    e.moonPhase = moonPhase(this.clock); e.moonTint = moonTint(this.event);
    const boss = this.ents.boss();
    this.gfx.setBossAtmo(boss ? boss.def.key : null, boss?.boss?.rage ?? 0);
    this.audio.setMood(this.computeMood(boss, e.cave));
  }

  /** Mount the held item inside handGroup so its local grip point lands dead-centre inside the fist's grip channel. */
  private mountHeldItem(gx: number, gy: number, gz: number, rx: number, ry: number, rz: number, scale: number): void {
    const it = this.itemMesh;
    it.rotation.set(rx, ry, rz);
    it.scale.setScalar(scale);
    this.v.set(gx * scale, gy * scale, gz * scale).applyEuler(it.rotation);
    it.position.set(GRIP_POINT[0] * 0.5 - this.v.x, GRIP_POINT[1] * 0.5 - this.v.y, GRIP_POINT[2] * 0.5 - this.v.z);
  }

  private updateHand(dt: number, firstPerson: boolean): void {
    const inv = this.inv, h = inv.held(), key = h ? h.k : '', p = this.player;
    const cube = key ? this.models.isCube(key) : false, d = key ? item(key) : null;
    const sculpted = key ? this.models.isSculpted(key) : false;
    const isGrimoire = key === 'spore_grimoire' || key === 'astral_codex';
    const isLance = key === 'prism_raillance' || key === 'solstice_lance' || key === 'void_harpoon' || key === 'long_pike';
    const bow = !isLance && d?.weapon?.style === 'ranged', totem = d?.weapon?.style === 'summon';
    const tool = !!d && !bow && !totem && !isGrimoire && (!!d.tool || !!d.weapon);
    const upright = !cube && !bow && !tool && !isGrimoire && (totem || (d?.block !== undefined));
    // First-person sculpted armored gauntlet & HDR trim band reflecting equipped chest armor
    const chestKey = inv.armor[1]?.k ?? '';
    if (chestKey !== this.gauntletKey) {
      this.gauntletKey = chestKey;
      const gc = chestKey ? gauntletColorsOf(chestKey) : null;
      this.gauntletMesh.visible = !!gc;
      this.gauntletTrimMesh.visible = !!gc;
      if (gc) {
        (this.gauntletMesh.material as THREE.MeshBasicMaterial).color.setHex(gc.main);
        const tm = this.gauntletTrimMesh.material as THREE.MeshBasicMaterial;
        tm.color.setHex(gc.em > 0.4 ? gc.glow : gc.trim);
        if (gc.em > 0.4) tm.color.multiplyScalar(1 + gc.em * 0.55);
      }
    }
    if (key !== this.handKey) {
      this.handKey = key;
      if (!key) {
        this.armMesh.geometry = this.armGeo;
        this.itemMesh.visible = false;
      } else {
        this.armMesh.geometry = isGrimoire ? this.armGeo : this.gripGeo;
        this.itemMesh.geometry = this.models.get(key);
        this.itemMesh.visible = true;
        if (cube) {
          this.itemMesh.position.set(-0.055, 0.035, -0.195);
          this.itemMesh.rotation.set(0.18, 0.55, 0.14);
          this.itemMesh.scale.setScalar(0.21);
        } else if (isGrimoire) {
          // Open illuminated 3D grimoire levitating cleanly upright above the palm facing forward-inward
          this.itemMesh.rotation.order = 'XYZ';
          this.itemMesh.rotation.set(-0.32, -0.42, -Math.PI / 4);
          this.itemMesh.scale.setScalar(0.42);
          this.itemMesh.position.set(-0.04, 0.14, -0.22);
        } else if (isLance) {
          // Jousting / crystal rail-lance aimed cleanly forward along the right side toward the crosshair
          this.itemMesh.rotation.order = 'YXZ';
          const gx = key === 'void_harpoon' ? 0.16 : -0.22, gy = key === 'void_harpoon' ? 0.14 : -0.22;
          this.mountHeldItem(gx, gy, 0, -1.08, -Math.PI / 2 + 0.14, Math.PI / 4, 0.48);
        } else if (bow) {
          this.itemMesh.rotation.order = 'XYZ';
          this.mountHeldItem(0.16, 0.14, 0, -Math.PI / 2 - 0.25, 0.12, 0.92, 0.52);
        } else if (tool && sculpted) {
          // Natural upright RPG first-person stance: blade/scythe/staff stands tall & tilted slightly forward-inward
          this.itemMesh.rotation.order = 'YXZ';
          const isScythe = key === 'hollow_scythe' || key === 'seam_reaper';
          const isFangs = key === 'thorn_fangs' || key === 'eclipse_fangs';
          this.mountHeldItem(-0.22, -0.22, 0, isFangs ? -0.48 : isScythe ? -0.24 : -0.34, -Math.PI / 2 + (isScythe ? 0.42 : 0.24), Math.PI / 4, isFangs ? 0.42 : 0.46);
        } else if (tool) {
          this.itemMesh.rotation.order = 'XYZ';
          const shovel = d?.tool?.kind === 'shovel', blade = !!d?.weapon && !d?.tool;
          this.mountHeldItem(shovel ? 0 : -0.22, -0.22, 0, Math.PI / 2 - (blade ? 0.34 : 0.12), 0.06, shovel ? 2.15 : 2.84, blade ? 0.42 : 0.38);
        } else if (upright) {
          this.itemMesh.rotation.order = 'XYZ';
          this.mountHeldItem(0, -0.26, 0, Math.PI / 2, 0.06, 1.72, 0.34);
        } else {
          this.itemMesh.rotation.order = 'XYZ';
          this.mountHeldItem(0, -0.18, 0, Math.PI / 2 - 0.45, 0.12, 1.66, 0.28);
        }
      }
    }
    this.offhandView.setElement(this.activeSkill ? (elementOfSkill(this.activeSkill) ?? '') : '');
    this.offhandView.setConcertoReady(this.concerto >= 100);
    this.offhandView.update(dt, this.time);
    if (!this.still && this.deflectK > 0) this.deflectK = Math.max(0, this.deflectK - dt * 2.6);
    let armorTier = 0;
    for (let i = 0; i < inv.armor.length; i++) {
      const sl = inv.armor[i];
      if (!sl) continue;
      const t = ITEMS.get(sl.k)?.tier;
      if (t !== undefined && t > armorTier) armorTier = t;
    }
    let relicId: string | undefined;
    for (let i = 0; i < inv.acc.length; i++) {
      const sl = inv.acc[i];
      if (!sl) continue;
      const k = sl.k;
      if (k.endsWith('_wings') || k.endsWith('_echo') || k.endsWith('_tether') || k.endsWith('_sash') || k.endsWith('_veil') || k.endsWith('_blink')) continue;
      if (k === 'leaf_glider' || k === 'ash_hound_whistle' || k === 'cloud_strider_bridle' || k === 'astral_hoverboard') continue;
      if (OFFHAND_RELIC_RE.test(k)) { relicId = k; break; }
    }
    const fpo = this.fpOffhandState;
    fpo.firstPerson = firstPerson;
    fpo.heldId = key;
    fpo.armorTier = armorTier;
    fpo.relicId = relicId;
    fpo.isBow = bow;
    fpo.guardK = clamp(p.parryT / 0.35, 0, 1);
    fpo.deflectK = this.deflectK;
    fpo.channelK = clamp(this.castChargeT, 0, 1);
    fpo.moveSpeed = p.hspeed;
    fpo.grounded = p.onGround;
    this.fpOffhand.update(this.still ? 0 : dt, this.time, fpo);
    this.handAnim.update({
      dt, time: this.time, key, def: d, isCube: cube,
      yaw: p.yaw, pitch: p.pitch, vy: p.vy, onGround: p.onGround, flying: p.flying, inWater: p.inWater,
      sprinting: p.sprinting, sneaking: p.sneaking, stride: p.stride, bobPhase: p.bobPhase, dip: p.dip,
      forceLeft: this.offhandView.isActive,
    }, this.handGroup, this.leftHandGroup, this.itemMesh);
    // Keep sculpted 3D weapons, grimoires, and lances in their upright RPG stance (HandAnimator rolls
    // handGroup sideways by ~-1.12..-1.52 rad for flat 2D extruded icons and rewrites itemMesh.rotation.z on staff casts).
    if (isGrimoire) {
      this.handGroup.position.x -= 0.05;
      this.handGroup.position.y += Math.sin(this.time * 3.1) * 0.014;
      this.handGroup.position.z -= 0.03;
      this.handGroup.rotation.x -= 0.04;
      this.handGroup.rotation.y -= 0.04;
      this.handGroup.rotation.z += 1.06;
      this.itemMesh.rotation.z = -Math.PI / 4;
    } else if (isLance) {
      if (d?.weapon?.style === 'ranged') {
        this.handGroup.position.x += 0.09;
        this.handGroup.position.y -= 0.1;
        this.handGroup.position.z += 0.04;
        this.handGroup.rotation.x -= 0.04;
        this.handGroup.rotation.y -= 0.16;
        this.handGroup.rotation.z += 1.4;
      } else {
        this.handGroup.position.x -= 0.02;
        this.handGroup.position.y += 0.01;
        this.handGroup.rotation.x -= 0.08;
        this.handGroup.rotation.y -= 0.12;
        this.handGroup.rotation.z += 1.0;
      }
    } else if (tool && sculpted) {
      const style = d?.weapon?.style;
      if (style === 'magic') {
        this.handGroup.rotation.x -= 0.02;
        this.handGroup.rotation.y -= 0.06;
        this.handGroup.rotation.z += 0.98;
        this.itemMesh.rotation.z = Math.PI / 4;
      } else {
        const isMelee = style === 'melee';
        this.handGroup.rotation.x -= isMelee ? 0.02 : 0.06;
        this.handGroup.rotation.y -= isMelee ? 0.08 : 0.1;
        this.handGroup.rotation.z += isMelee ? 0.94 : 0.98;
      }
    }
    this.temperAura.setLevel(h?.t ?? 0);
    this.temperAura.update(dt, this.time);
    this.updateHandWeaponInfusion(dt, firstPerson, key, d, cube, isGrimoire, isLance, bow);
    const l = this.world.getLight(Math.floor(p.x), Math.floor(p.y + p.eye), Math.floor(p.z));
    const glow = key ? this.models.glowColor(key) : null;
    const em = glow ? Math.min(0.85, glow.strength * 0.48) : d?.block !== undefined && BLOCKS[d.block].emissive > 100 ? 0.5 : 0;
    this.handLight.set((l >> 4) / 15, Math.max((l & 15) / 15, glow ? 0.85 : d?.block !== undefined && BLOCKS[d.block].light ? 0.9 : 0), 0, em);
  }

  private debugLines(): string[] {
    const p = this.player, w = this.world, c = w.counts(), info = this.gfx.renderer.info;
    const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z), l = w.getLight(x, y + 1, z);
    const facing = ['north (-z)', 'west (-x)', 'south (+z)', 'east (+x)'][((Math.round(p.yaw / (Math.PI / 2)) % 4) + 4) % 4];
    const tod = ((this.clock % 1) * 24 + 6) % 24;
    return [
      `chunks  ${c.meshed} meshed / ${c.loaded} loaded / ${c.waiting} waiting   workers ${this.pool.busy}/${this.pool.size}   mesh ${w.meshMs.toFixed(1)} ms`,
      `draw    ${info.render.calls} calls   ${(info.render.triangles / 1000).toFixed(0)}k tris   ${info.memory.geometries} geometries   scale ${Math.round(this.gfx.renderScale * 100)}%`,
      `cpu     chunks ${this.prof.world.toFixed(1)} ms   sim ${this.prof.tick.toFixed(1)} ms   draw ${this.prof.render.toFixed(1)} ms (worst)`,
      `pos     ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}   chunk ${x >> 4} ${z >> 4}   facing ${facing}`,
      `world   ${DIMS[this.dim].name}   ${BIOMES[w.biomeAt(x, z)]?.name ?? '?'}   light sky ${l >> 4} block ${l & 15}   day ${Math.floor(this.clock)} ${Math.floor(tod)}:${String(Math.floor((tod % 1) * 60)).padStart(2, '0')}`,
      `ents    ${this.ents.mobCount} creatures   ${this.ents.projCount} projectiles   ${this.ents.dropCount} drops   ${this.particles.alive} particles   boxes ${this.boxes.count}`,
      `view    ${w.renderDist} chunks   seed ${this.seedText}   ${p.onGround ? 'ground' : p.inWater ? 'water' : 'air'}${p.flying ? ' fly' : ''}${this.event.a ? '   event ' + this.event.a : ''}`,
    ];
  }

  private syncWeatherAnchors(): readonly WaystoneAnchor[] {
    const out = this.weatherAnchors;
    const pool = this.weatherAnchorPool;
    const max = pool.length;
    const p = this.player;
    let n = 0;
    if (this.dim === 0) {
      const sx = this.worldSpawn[0], sz = this.worldSpawn[1];
      const sy = this.world.topY(Math.floor(sx), Math.floor(sz));
      const a = pool[n]; a.x = sx; a.y = sy > 1 ? sy : Math.max(64, p.y); a.z = sz; a.kind = 'hearth'; out[n++] = a;
      if (this.spawn && n < max) {
        const bx = this.spawn[0], by = this.spawn[1], bz = this.spawn[2];
        if (Math.hypot(bx - sx, bz - sz) > 6) {
          const b = pool[n]; b.x = bx; b.y = by; b.z = bz; b.kind = 'hearth'; out[n++] = b;
        }
      }
    }
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length && n < max; i++) {
      const g = gates[i];
      if (g[1] !== this.dim) continue;
      const a = pool[n]; a.x = g[2]; a.y = g[3]; a.z = g[4]; a.kind = this.dim === 2 || g[0] === 2 ? 'astral' : 'waystone'; out[n++] = a;
    }
    const marks = this.rpg.marks;
    for (let i = 0; i < marks.length && n < max; i++) {
      const mk = marks[i];
      if (mk[1] !== this.dim || (mk[4] !== 4 && mk[4] !== 5)) continue;
      const my = this.world.topY(Math.floor(mk[2]), Math.floor(mk[3]));
      const a = pool[n]; a.x = mk[2]; a.y = my > 1 ? my : Math.max(64, p.y); a.z = mk[3]; a.kind = mk[4] === 5 ? 'astral' : 'waystone'; out[n++] = a;
    }
    out.length = n;
    return out;
  }

  private syncReliquaryGallery(px: number, py: number, pz: number): void {
    let mask = 0;
    const flags = this.flags;
    for (let i = 0; i < RELIQUARY_DOMAIN_FLAGS.length; i++) {
      if (flags.has(RELIQUARY_DOMAIN_FLAGS[i][0])) mask |= 1 << RELIQUARY_DOMAIN_FLAGS[i][1];
    }
    const inv = this.invc.inv;
    const slots = inv.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s || s.n <= 0) continue;
      const k = s.k;
      const tBit = RELIQUARY_TROPHY_BIT[k];
      if (tBit !== undefined) mask |= 1 << tBit;
      if (RELIQUARY_PARRY_ITEMS.has(k)) mask |= 1 << 5;
      if (RELIQUARY_SKY_ITEMS.has(k)) mask |= 1 << 6;
      if (RELIQUARY_BLOOD_ITEMS.has(k)) mask |= 1 << 7;
      if (RELIQUARY_ASTRAL_ITEMS.has(k)) mask |= 1 << 8;
    }
    const acc = inv.acc;
    for (let i = 0; i < acc.length; i++) {
      const s = acc[i];
      if (!s || s.n <= 0) continue;
      const k = s.k;
      const tBit = RELIQUARY_TROPHY_BIT[k];
      if (tBit !== undefined) mask |= 1 << tBit;
      if (RELIQUARY_PARRY_ITEMS.has(k)) mask |= 1 << 5;
      if (RELIQUARY_SKY_ITEMS.has(k)) mask |= 1 << 6;
      if (RELIQUARY_BLOOD_ITEMS.has(k)) mask |= 1 << 7;
      if (RELIQUARY_ASTRAL_ITEMS.has(k)) mask |= 1 << 8;
    }
    const prog = this.rpg.progress;
    if ((mask & (1 << 5)) === 0) {
      if (flags.has('boss:3') || prog.done.includes('act2_the_turn') || prog.skills.includes('mirror_aegis') || prog.skills.includes('solar_aegis')) {
        mask |= 1 << 5;
      }
    }
    if ((mask & (1 << 6)) === 0) {
      if (flags.has('dim:2') || prog.done.includes('act3_islands')) mask |= 1 << 6;
    }
    if ((mask & (1 << 7)) === 0) {
      if (flags.has('event:moon') || flags.has('event:ashen')) mask |= 1 << 7;
    }
    if ((mask & (1 << 8)) === 0) {
      if (prog.done.includes('act3_starfall') || this.rpg.pylons.length > 0) mask |= 1 << 8;
    }

    const hub = this.rpg.town.hub;
    const hubX = hub ? hub[0] : this.worldSpawn[0];
    const hubZ = hub ? hub[2] : this.worldSpawn[1];
    const spawnTop = !hub ? this.world.topY(Math.floor(hubX), Math.floor(hubZ)) : -1;
    const hubY = hub ? hub[1] : (spawnTop >= 0 ? spawnTop + 1 : py);

    const out = this.reliquaryEntries;
    out.length = 0;
    if (mask === 0) {
      if (this.reliquaryMask !== 0) {
        this.reliquaryMask = 0;
        this.reliquaryHubX = hubX;
        this.reliquaryHubZ = hubZ;
        this.reliquaryGallery.setEntries(out);
      }
      this.reliquaryGallery.group.visible = false;
      return;
    }

    let count = 0;
    for (let bit = 0; bit < RELIQUARY_KEYS.length; bit++) {
      if ((mask & (1 << bit)) !== 0) count++;
    }
    const arcSpan = count === 1 ? 0 : Math.min(Math.PI * 0.92, (count - 1) * (Math.PI / 8.5));
    let changed = mask !== this.reliquaryMask || hubX !== this.reliquaryHubX || hubZ !== this.reliquaryHubZ;
    let idx = 0;
    for (let bit = 0; bit < RELIQUARY_KEYS.length; bit++) {
      if ((mask & (1 << bit)) === 0) continue;
      const offset = count === 1 ? 0 : -arcSpan * 0.5 + (idx / (count - 1)) * arcSpan;
      const x = hubX + Math.sin(offset) * RELIQUARY_ARC_RADIUS;
      const z = hubZ + Math.cos(offset) * RELIQUARY_ARC_RADIUS;
      const y = floorNear(this.world, x, z, hubY);
      const yaw = Math.atan2(hubX - x, hubZ - z);
      const entry = this.reliquaryEntryPool[bit];
      if (entry.x !== x || entry.y !== y || entry.z !== z || entry.yaw !== yaw) changed = true;
      entry.x = x;
      entry.y = y;
      entry.z = z;
      entry.yaw = yaw;
      entry.scale = 1;
      out.push(entry);
      idx++;
    }
    if (changed) {
      this.reliquaryMask = mask;
      this.reliquaryHubX = hubX;
      this.reliquaryHubZ = hubZ;
      this.reliquaryGallery.setEntries(out);
      const vis = this.isWorldPropPoolVisible(out);
      this.reliquaryGallery.group.visible = vis;
      if (vis) this.reliquaryGallery.update(0, this.time, px, py, pz);
    }
  }

  /**
   * Zero-allocation world reader adapter for `DungeonPropsView`:
   * enforces deterministic cell-grid spacing so uniform stone-brick / deepstone floors never cluster
   * overlapping props, preserves solid headroom checks, keeps Overworld starter Town and surface
   * boss arenas clear, and grounds subterranean mineshafts, crypts, trap pylons, and mana fonts.
   */
  private readDungeonPropBlock(x: number, y: number, z: number): number {
    const id = this.world.getBlock(x, y, z);
    if (!isDungeonAnchorBlock(id)) return id;

    const step = DUNGEON_RARE_ANCHORS.has(id) ? 4 : 6;
    const gx = Math.floor(x / step);
    const gz = Math.floor(z / step);
    const h = Math.imul(gx * 374761393 + gz * 668265263, 1274126177) ^ (gx << 7) ^ (gz << 13);
    const ox = (h >>> 0) % step;
    const oz = ((h >>> 8) >>> 0) % step;
    if (x - gx * step !== ox || z - gz * step !== oz) return B.stone;

    if (this.dim === 0) {
      const skyLight = this.world.getLight(x, y + 1, z) >> 4;
      const underground = skyLight <= 7 || y <= 52;
      if (!underground) {
        const sdx = x - this.worldSpawn[0];
        const sdz = z - this.worldSpawn[1];
        if (sdx * sdx + sdz * sdz < 24 * 24) return B.stone;
        if (!DUNGEON_SURFACE_ANCHORS.has(id)) return B.stone;
      }
    } else if (this.dim === 2) {
      if (x * x + z * z < 10 * 10) return B.stone;
    }
    return id;
  }

  private resetWayfarerSync(skyX: number, skyZ: number): void {
    this.wayfarerEntries.length = 0;
    this.wayfarerSyncT = 0;
    this.wayfarerLastX = NaN;
    this.wayfarerLastZ = NaN;
    this.wayfarerLastDim = -1;
    this.wayfarerSkyArrivalX = skyX;
    this.wayfarerSkyArrivalZ = skyZ;
  }

  /**
   * Resolves the top solid natural terrain block Y at `(wx, wz)`, skipping up to 3 layers of
   * non-solid ground cover (tall grass, flowers). Returns -1 if unloaded, liquid, leaf, log,
   * cloud, or lacks clear air headroom above.
   */
  private sampleWayfarerColumn(wx: number, wz: number): number {
    const w = this.world;
    const ty = w.topY(wx, wz);
    if (ty < 4 || ty >= 248) return -1;
    let sy = ty;
    for (let step = 0; step < 3 && sy > 2; step++) {
      const id = w.getBlock(wx, sy, wz);
      if (T_SOLID[id] || T_LIQUID[id]) break;
      sy--;
    }
    const surf = w.getBlock(wx, sy, wz);
    if (!T_SOLID[surf] || !T_OPAQUE[surf] || T_LIQUID[surf] || T_SWAY[surf] || WAYFARER_GROUND_SKIP.has(surf)) {
      return -1;
    }
    for (let dy = 1; dy <= 5; dy++) {
      const above = w.getBlock(wx, sy + dy, wz);
      if (T_SOLID[above] || T_LIQUID[above]) return -1;
    }
    return sy;
  }

  /**
   * Verifies 4 cardinal footprint neighbors at radius `r` sit on solid open-air ground within
   * `[sy - 1, sy]` so monumental structures never clip into cliff walls or overhang voids.
   * Returns max drop (`0` = flat, `1` = gentle rim slope) or `-1` if unsupported.
   */
  private sampleWayfarerFootprint(wx: number, sy: number, wz: number, r: number): number {
    let minY = sy;
    for (let k = 0; k < 4; k++) {
      const nx = k === 0 ? wx + r : k === 1 ? wx - r : wx;
      const nz = k === 2 ? wz + r : k === 3 ? wz - r : wz;
      const ny = this.sampleWayfarerColumn(nx, nz);
      if (ny < sy - 1 || ny > sy) return -1;
      if (ny < minY) minY = ny;
    }
    return sy - minY;
  }

  private pushWayfarerEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    windStrength: number,
  ): void {
    const slot = this.wayfarerEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = 1;
    slot.seed = hash01(wx, sy, wz, this.seed ^ (slotIdx * 9176));
    slot.windStrength = windStrength;
    this.wayfarerEntries.push(slot);
  }

  /**
   * Zero-allocation distance-culling & empty-pool guard for world-prop views.
   * Returns true iff at least one mounted entry lies within the camera's active render horizon.
   */
  private isWorldPropPoolVisible(entries: readonly { x: number; z: number }[], minRadius = 96): boolean {
    const n = entries.length;
    if (n === 0) return false;
    const cam = this.gfx.camera.position;
    const cx = cam.x;
    const cz = cam.z;
    const cullDist = Math.max(minRadius, this.cfg.settings.gfx.renderDist * 16 + 24);
    const maxSq = cullDist * cullDist;
    for (let i = 0; i < n; i++) {
      const dx = entries[i].x - cx;
      const dz = entries[i].z - cz;
      if (dx * dx + dz * dz <= maxSq) return true;
    }
    return false;
  }

  /**
   * Zero-allocation deterministic Wayfarer landmark placement & live update.
   * Resyncs every ~0.4s, on >= 4-block player movement, or on dimension change.
   */
  private updateWayfarerStructures(vdt: number, px: number, pz: number): void {
    if (this.dim === 1) {
      // Keep The Hollow subterranean hellscape uncluttered & atmospheric
      if (this.wayfarerLastDim !== 1 || this.wayfarerEntries.length > 0) {
        this.wayfarerEntries.length = 0;
        this.wayfarerLastDim = 1;
        this.wayfarerLastX = px;
        this.wayfarerLastZ = pz;
        this.wayfarerSyncT = WAYFARER_SYNC_INTERVAL;
        this.wayfarerStructures.syncStructures(this.wayfarerEntries, vdt, this.time);
      }
      this.wayfarerStructures.group.visible = false;
      return;
    }

    this.wayfarerSyncT -= vdt;
    const dx = px - this.wayfarerLastX;
    const dz = pz - this.wayfarerLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= WAYFARER_MOVE_SQ;
    const dimChanged = this.wayfarerLastDim !== this.dim;

    if (!dimChanged && !moved && this.wayfarerSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.wayfarerEntries);
      this.wayfarerStructures.group.visible = vis;
      if (vis) this.wayfarerStructures.update(vdt, this.time);
      return;
    }

    this.wayfarerSyncT = WAYFARER_SYNC_INTERVAL;
    this.wayfarerLastX = px;
    this.wayfarerLastZ = pz;
    this.wayfarerLastDim = this.dim;

    const ws = this.weatherView.state;
    const windStrength = clamp(
      (this.dim === 2 ? 1.25 : 0.82) + ws.windSpeed * 0.14 + ws.intensity * 0.45,
      0.55,
      2.2,
    );

    this.wayfarerEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldWayfarerEntries(windStrength);
    } else if (this.dim === 2) {
      this.rebuildSkyWayfarerEntries(px, pz, windStrength);
    }
    if (this.wayfarerEntries.length > 0 || this.wayfarerStructures.activeCount() > 0) {
      this.wayfarerStructures.syncStructures(this.wayfarerEntries, vdt, this.time);
    }
    this.wayfarerStructures.group.visible = this.isWorldPropPoolVisible(this.wayfarerEntries);
  }

  private rebuildOverworldWayfarerEntries(windStrength: number): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    const candX = this.wfCandX;
    const candY = this.wfCandY;
    const candZ = this.wfCandZ;
    const candSurf = this.wfCandSurf;
    const candSlope = this.wfCandSlope;
    const candWater = this.wfCandWater;
    const candWaterYaw = this.wfCandWaterYaw;
    const candFlat2 = this.wfCandFlat2;
    let nCand = 0;

    // Single deterministic scan ring outside Sanctuary core (dist >= 22 .. 54 from worldSpawn)
    for (let dz = -52; dz <= 52 && nCand < WAYFARER_MAX_CANDIDATES; dz += 4) {
      for (let dx = -52; dx <= 52 && nCand < WAYFARER_MAX_CANDIDATES; dx += 4) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 22 * 22 || d2 > 54 * 54) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        const sy = this.sampleWayfarerColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleWayfarerFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        let waterHits = 0;
        let waterSumX = 0;
        let waterSumZ = 0;
        for (let c = 0; c < 8; c++) {
          const cx = WAYFARER_COMPASS_X[c];
          const cz = WAYFARER_COMPASS_Z[c];
          for (let ring = 0; ring < 2; ring++) {
            const rad = ring === 0 ? 6 : 12;
            const rx = wx + cx * rad;
            const rz = wz + cz * rad;
            const rty = w.topY(rx, rz);
            if (rty > 2 && T_LIQUID[w.getBlock(rx, rty, rz)] === 1) {
              waterHits++;
              waterSumX += cx;
              waterSumZ += cz;
            }
          }
        }

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candWater[nCand] = waterHits;
        candWaterYaw[nCand] = waterHits > 0 ? Math.atan2(waterSumX, waterSumZ) : Math.atan2(dx, dz);
        candFlat2[nCand] = this.sampleWayfarerFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 16 * 16;
    let pick0 = -1;
    let pick1 = -1;
    let pick2 = -1;
    let pick3 = -1;

    // 1. Coastal Lighthouse Watchtower: solid terrain overlooking water/shoreline (or prominent vista)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - sx, wz - sz);
      const surf = candSurf[i];
      const wh = candWater[i];
      let score = wh > 0 ? 40 + wh * 14 : (sy - spawnY) * 2.2 + sy * 0.35;
      if (surf === B.sand || surf === B.gravel || surf === B.stone || surf === B.sandstone) score += 12;
      if (candSlope[i] === 0) score += 10;
      score += Math.min(12, Math.max(-6, sy - spawnY));
      score -= Math.abs(dist - 38) * 0.25;
      score += hash01(wx, sy, wz, this.seed ^ 101) * 1.5;
      if (score > bestScore) { bestScore = score; pick0 = i; }
    }
    if (pick0 >= 0) {
      this.pushWayfarerEntry(0, candX[pick0], candY[pick0], candZ[pick0], candWaterYaw[pick0], windStrength);
    }

    // 2. Wayfarer Camp Pavilion: approachable flat meadow clearing along outskirts (dist ~ 28..42)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dist = Math.hypot(wx - sx, wz - sz);
      const surf = candSurf[i];
      let score = dist >= 28 && dist <= 42 ? 28 - Math.abs(dist - 34) * 0.5 : -Math.abs(dist - 35) * 1.8;
      if (candSlope[i] === 0) score += 20;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.grass || surf === B.snowy_grass) score += 16;
      else if (surf === B.dirt || surf === B.sand) score += 6;
      if (candWater[i] === 0) score += 8;
      score -= Math.abs(sy - spawnY) * 1.4;
      score += hash01(wx, sy, wz, this.seed ^ 202) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      this.pushWayfarerEntry(1, wx, candY[pick1], wz, Math.atan2(sx - wx, sz - wz), windStrength);
    }

    // 3. Lantern Bridge Archway: scenic crossing or road approach framing walk-through vista
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dist = Math.hypot(wx - sx, wz - sz);
      const wh = candWater[i];
      let score = 14 - Math.abs(dist - 30) * 0.6;
      if (wh >= 1 && wh <= 9) score += 22 + Math.min(wh, 5) * 3;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 10;
      score -= Math.abs(sy - spawnY) * 1.1;
      score += hash01(wx, sy, wz, this.seed ^ 303) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      const yaw = candWater[pick2] > 0 ? candWaterYaw[pick2] : Math.atan2(wx - sx, wz - sz);
      this.pushWayfarerEntry(2, wx, candY[pick2], wz, yaw, windStrength);
    }

    // 4. Sky-Citadel Mooring Pylon: elevated ridge / vista overlooking the horizon
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick2 >= 0) {
        const sdx = wx - candX[pick2], sdz = wz - candZ[pick2];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dist = Math.hypot(wx - sx, wz - sz);
      let score = (sy - spawnY) * 5.0 + sy * 0.5;
      if (candSlope[i] === 0) score += 10;
      score -= Math.abs(dist - 40) * 0.25;
      score += hash01(wx, sy, wz, this.seed ^ 404) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushWayfarerEntry(3, wx, candY[pick3], wz, Math.atan2(wx - sx, wz - sz), windStrength);
    }
  }

  private rebuildSkyWayfarerEntries(px: number, pz: number, windStrength: number): void {
    const w = this.world;
    let ax = Math.floor(this.wayfarerSkyArrivalX);
    let az = Math.floor(this.wayfarerSkyArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    // Anchor at arrival approaches when nearby; fall back to quantized island region if far away
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;

    const candX = this.wfCandX;
    const candY = this.wfCandY;
    const candZ = this.wfCandZ;
    const candSurf = this.wfCandSurf;
    const candSlope = this.wfCandSlope;
    const candVoid = this.wfCandWater; // reuse buffer to count open-sky rim rays in dim 2
    const candFlat2 = this.wfCandFlat2;
    let nCand = 0;

    for (let dz = -36; dz <= 36 && nCand < WAYFARER_MAX_CANDIDATES; dz += 2) {
      for (let dx = -36; dx <= 36 && nCand < WAYFARER_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 36 * 36) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        // Strictly keep central 10-block arrival pad & origin clear
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < 12 * 12 || wx * wx + wz * wz < 12 * 12) continue;

        const sy = this.sampleWayfarerColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleWayfarerFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        let voidHits = 0;
        for (let c = 0; c < 8; c++) {
          const rty = w.topY(wx + WAYFARER_COMPASS_X[c] * 7, wz + WAYFARER_COMPASS_Z[c] * 7);
          if (rty === 0) voidHits++;
        }

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candVoid[nCand] = voidHits;
        candFlat2[nCand] = this.sampleWayfarerFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Flanking Sky-Citadel Mooring Pylon A (prime ring dist 16..24 from arrival)
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 16 && dist <= 24 ? 34 - Math.abs(dist - 20) * 1.5 : -Math.abs(dist - 20) * 2.2;
      if (candSlope[i] === 0) score += 14;
      if (candSurf[i] === B.skyturf) score += 8;
      if (candVoid[i] >= 1 && candVoid[i] <= 5) score += 6;
      score += hash01(wx, sy, wz, this.seed ^ 505) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushWayfarerEntry(4, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), windStrength);
    }

    // 2. Flanking Sky-Citadel Mooring Pylon B (opposite flank of landing approach, dist ~ 16..24)
    let pickB = -1;
    bestScore = -1e9;
    const axA = pickA >= 0 ? candX[pickA] - cx : 0;
    const azA = pickA >= 0 ? candZ[pickA] - cz : 0;
    const lenA = Math.hypot(axA, azA) || 1;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 14 * 14) continue;
      }
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 16 && dist <= 24 ? 34 - Math.abs(dist - 20) * 1.5 : -Math.abs(dist - 20) * 2.2;
      if (pickA >= 0) {
        const dot = ((wx - cx) * axA + (wz - cz) * azA) / (Math.max(1, dist) * lenA);
        if (dot < -0.3) score += 30;
        else if (dot < 0.2) score += 20;
      }
      if (candSlope[i] === 0) score += 14;
      if (candSurf[i] === B.skyturf) score += 8;
      if (candVoid[i] >= 1 && candVoid[i] <= 5) score += 6;
      score += hash01(wx, sy, wz, this.seed ^ 606) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushWayfarerEntry(5, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), windStrength);
    }

    // 3. Outer Sky-Bridge Lantern Archway framing a sky-bridge vista
    let pickC = -1;
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 12 * 12) continue;
      }
      if (pickB >= 0) {
        const sdx = wx - candX[pickB], sdz = wz - candZ[pickB];
        if (sdx * sdx + sdz * sdz < 12 * 12) continue;
      }
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 16 && dist <= 32 ? 26 - Math.abs(dist - 23) * 0.8 : -Math.abs(dist - 23) * 1.6;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 10;
      if (candVoid[i] >= 1 && candVoid[i] <= 6) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 707) * 1.5;
      if (score > bestScore) { bestScore = score; pickC = i; }
    }
    if (pickC >= 0) {
      const wx = candX[pickC], wz = candZ[pickC];
      this.pushWayfarerEntry(6, wx, candY[pickC], wz, Math.atan2(wx - cx, wz - cz), windStrength);
    }
  }

  private resetPortalGatewaySync(ax: number, ay: number, az: number): void {
    this.portalGatewayEntries.length = 0;
    this.portalGatewaySyncT = 0;
    this.portalGatewayLastX = NaN;
    this.portalGatewayLastZ = NaN;
    this.portalGatewayLastDim = -1;
    this.portalGatewayArrivalX = ax;
    this.portalGatewayArrivalY = ay;
    this.portalGatewayArrivalZ = az;
  }

  /**
   * Resolves the top solid natural terrain block Y at `(wx, wz)` for open-sky dimensions
   * (Overworld / Sky Islands), skipping non-solid ground cover and verifying 6-block clear
   * headroom above non-cloud, non-tree solid footing.
   */
  private samplePortalGatewayColumn(wx: number, wz: number): number {
    const w = this.world;
    const ty = w.topY(wx, wz);
    if (ty < 4 || ty >= 246) return -1;
    let sy = ty;
    for (let step = 0; step < 3 && sy > 2; step++) {
      const id = w.getBlock(wx, sy, wz);
      if (T_SOLID[id] || T_LIQUID[id]) break;
      sy--;
    }
    const surf = w.getBlock(wx, sy, wz);
    if (
      !T_SOLID[surf] ||
      !T_OPAQUE[surf] ||
      T_LIQUID[surf] ||
      T_SWAY[surf] ||
      PORTAL_GATEWAY_GROUND_SKIP.has(surf)
    ) {
      return -1;
    }
    for (let dy = 1; dy <= 6; dy++) {
      const above = w.getBlock(wx, sy + dy, wz);
      if (T_SOLID[above] || T_LIQUID[above]) return -1;
    }
    return sy;
  }

  /**
   * Verifies 4 cardinal footprint neighbors at radius `r` sit on solid open-air terrain within
   * `[sy - 1, sy]` with 6-block clear headroom so monumental portals sit flush with zero clipping.
   */
  private samplePortalGatewayFootprint(wx: number, sy: number, wz: number, r: number): number {
    let minY = sy;
    for (let k = 0; k < 4; k++) {
      const nx = k === 0 ? wx + r : k === 1 ? wx - r : wx;
      const nz = k === 2 ? wz + r : k === 3 ? wz - r : wz;
      const ny = this.samplePortalGatewayColumn(nx, nz);
      if (ny < sy - 1 || ny > sy) return -1;
      if (ny < minY) minY = ny;
    }
    return sy - minY;
  }

  /**
   * Resolves the nearest subterranean cavern floor block Y to `refY` in The Hollow (`dim === 1`),
   * verifying solid non-liquid cavern footing and 6-block clear headroom below the cavern ceiling.
   */
  private sampleHollowPortalColumn(wx: number, wz: number, refY: number): number {
    const w = this.world;
    if (w.topY(wx, wz) <= 0) return -1;
    const baseY = clamp(Math.round(refY), 31, 168);
    for (let d = 0; d <= 18; d++) {
      for (let s = 0; s < (d === 0 ? 1 : 2); s++) {
        const sy = s === 0 ? baseY + d : baseY - d;
        if (sy < 31 || sy > 168) continue;
        const surf = w.getBlock(wx, sy, wz);
        if (
          !T_SOLID[surf] ||
          !T_OPAQUE[surf] ||
          T_LIQUID[surf] ||
          T_SWAY[surf] ||
          surf === B.bedrock ||
          PORTAL_GATEWAY_GROUND_SKIP.has(surf)
        ) {
          continue;
        }
        let clear = true;
        for (let dy = 1; dy <= 6; dy++) {
          const above = w.getBlock(wx, sy + dy, wz);
          if (T_SOLID[above] || T_LIQUID[above]) {
            clear = false;
            break;
          }
        }
        if (clear) return sy;
      }
    }
    return -1;
  }

  private sampleHollowPortalFootprint(wx: number, sy: number, wz: number, r: number): number {
    let minY = sy;
    for (let k = 0; k < 4; k++) {
      const nx = k === 0 ? wx + r : k === 1 ? wx - r : wx;
      const nz = k === 2 ? wz + r : k === 3 ? wz - r : wz;
      const ny = this.sampleHollowPortalColumn(nx, nz, sy);
      if (ny < sy - 1 || ny > sy) return -1;
      if (ny < minY) minY = ny;
    }
    return sy - minY;
  }

  private isNearWayfarerStructure(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.wayfarerEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushPortalGatewayEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    activation: number,
  ): void {
    const slot = this.portalGatewayEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = 1;
    slot.seed = hash01(wx, sy, wz, this.seed ^ ((slotIdx + 1) * 13337));
    slot.activation = activation;
    this.portalGatewayEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic monumental Portal Gateways placement & live update.
   * Resyncs every ~0.4s, on >= 4-block player movement, or on dimension change.
   */
  private updatePortalGateways(vdt: number, px: number, pz: number): void {
    this.portalGatewaySyncT -= vdt;
    const dx = px - this.portalGatewayLastX;
    const dz = pz - this.portalGatewayLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= PORTAL_GATEWAY_MOVE_SQ;
    const dimChanged = this.portalGatewayLastDim !== this.dim;

    if (!dimChanged && !moved && this.portalGatewaySyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.portalGatewayEntries);
      this.portalGateways.group.visible = vis;
      if (vis) this.portalGateways.update(vdt, this.time);
      return;
    }

    this.portalGatewaySyncT = PORTAL_GATEWAY_SYNC_INTERVAL;
    this.portalGatewayLastX = px;
    this.portalGatewayLastZ = pz;
    this.portalGatewayLastDim = this.dim;

    this.portalGatewayEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldPortalGateways();
    } else if (this.dim === 1) {
      this.rebuildHollowPortalGateways();
    } else if (this.dim === 2) {
      this.rebuildSkyPortalGateways(px, pz);
    }
    if (this.portalGatewayEntries.length > 0 || this.portalGateways.activeCount() > 0) {
      this.portalGateways.syncGateways(this.portalGatewayEntries, vdt, this.time);
    }
    this.portalGateways.group.visible = this.isWorldPropPoolVisible(this.portalGatewayEntries);
  }

  private rebuildOverworldPortalGateways(): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    const candX = this.pgCandX;
    const candY = this.pgCandY;
    const candZ = this.pgCandZ;
    const candSurf = this.pgCandSurf;
    const candSlope = this.pgCandSlope;
    const candFlat2 = this.pgCandFlat2;
    let nCand = 0;

    // Deterministic outer threshold ring around Sanctuary (dist >= 32 .. 64 from worldSpawn)
    for (let dz = -64; dz <= 64 && nCand < PORTAL_GATEWAY_MAX_CANDIDATES; dz += 4) {
      for (let dx = -64; dx <= 64 && nCand < PORTAL_GATEWAY_MAX_CANDIDATES; dx += 4) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 32 * 32 || d2 > 64 * 64) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearWayfarerStructure(wx, wz, 14 * 14)) continue;
        const sy = this.samplePortalGatewayColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.samplePortalGatewayFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.samplePortalGatewayFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pick0 = -1;
    let pick1 = -1;
    let pick2 = -1;
    let pick3 = -1;

    // 1. Hollow Caldera Gate (SW volcanic/rocky threshold, facing inward toward Sanctuary)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx <= 0 && dz >= 0 ? 22 : dx <= 0 || dz >= 0 ? 8 : 0) - Math.abs(dist - 42) * 0.55;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      if (surf === B.stone || surf === B.scoria || surf === B.gravel || surf === B.deepstone) score += 12;
      else if (surf === B.dirt || surf === B.sand) score += 5;
      score -= Math.abs(sy - spawnY) * 0.65;
      score += hash01(wx, sy, wz, this.seed ^ 811) * 1.5;
      if (score > bestScore) { bestScore = score; pick0 = i; }
    }
    if (pick0 >= 0) {
      const wx = candX[pick0], wz = candZ[pick0];
      this.pushPortalGatewayEntry(0, wx, candY[pick0], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 2. Skyrift Citadel Gate (NE elevated celestial outlook, facing inward toward Sanctuary)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      let score = (dx >= 0 && dz <= 0 ? 22 : dx >= 0 || dz <= 0 ? 8 : 0) + (sy - spawnY) * 2.4 - Math.abs(dist - 44) * 0.45;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 823) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      this.pushPortalGatewayEntry(1, wx, candY[pick1], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 3. Crucible Trial Gate (SE broad flat gladiatorial approach, facing inward toward Sanctuary)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx >= 0 && dz >= 0 ? 22 : dx >= 0 || dz >= 0 ? 8 : 0) - Math.abs(dist - 40) * 0.55;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.grass || surf === B.snowy_grass || surf === B.sand || surf === B.stone) score += 10;
      score -= Math.abs(sy - spawnY) * 1.0;
      score += hash01(wx, sy, wz, this.seed ^ 839) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      this.pushPortalGatewayEntry(2, wx, candY[pick2], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 4. Nightlord Void Rift (NW outer abyssal ridge, facing inward toward Sanctuary)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick2 >= 0) {
        const sdx = wx - candX[pick2], sdz = wz - candZ[pick2];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      let score = (dx <= 0 && dz <= 0 ? 22 : dx <= 0 || dz <= 0 ? 8 : 0) - Math.abs(dist - 46) * 0.45;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += Math.min(14, Math.max(-8, sy - spawnY)) * 0.9;
      score += hash01(wx, sy, wz, this.seed ^ 853) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushPortalGatewayEntry(3, wx, candY[pick3], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }
  }

  private rebuildHollowPortalGateways(): void {
    let ax = Math.floor(this.portalGatewayArrivalX);
    let ay = Math.floor(this.portalGatewayArrivalY);
    let az = Math.floor(this.portalGatewayArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const w = this.world;
    let bestX = 0;
    let bestY = -1;
    let bestZ = 0;
    let bestScore = -1e9;

    // Grounded hollow_caldera_gate offset ~14..22 blocks from Hollow arrival (fallback up to 26, never < 12)
    for (let dz = -26; dz <= 26; dz += 2) {
      for (let dx = -26; dx <= 26; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 26 * 26) continue;
        const wx = ax + dx;
        const wz = az + dz;
        const sy = this.sampleHollowPortalColumn(wx, wz, ay);
        if (sy < 0) continue;
        const slope = this.sampleHollowPortalFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;
        const flat2 = this.sampleHollowPortalFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        const dist = Math.sqrt(d2);
        const surf = w.getBlock(wx, sy, wz);

        let score = dist >= 14 && dist <= 22 ? 36 - Math.abs(dist - 18) * 1.4 : -Math.abs(dist - 18) * 3.0;
        if (slope === 0) score += 16;
        if (flat2 === 1) score += 14;
        if (surf === B.gloomstone || surf === B.mycel || surf === B.deepstone || surf === B.scoria) score += 10;
        score -= Math.abs(sy - ay) * 2.2;
        score += hash01(wx, sy, wz, this.seed ^ 907) * 1.5;

        if (score > bestScore) {
          bestScore = score;
          bestX = wx;
          bestY = sy;
          bestZ = wz;
        }
      }
    }

    if (bestY >= 0) {
      this.pushPortalGatewayEntry(4, bestX, bestY, bestZ, Math.atan2(ax - bestX, az - bestZ), 1.0);
    }
  }

  private rebuildSkyPortalGateways(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.portalGatewayArrivalX);
    let az = Math.floor(this.portalGatewayArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;

    const candX = this.pgCandX;
    const candY = this.pgCandY;
    const candZ = this.pgCandZ;
    const candSurf = this.pgCandSurf;
    const candSlope = this.pgCandSlope;
    const candFlat2 = this.pgCandFlat2;
    const candVoid = this.pgCandVoid;
    let nCand = 0;

    // Outer solid sky-island terraces (preferring dist ~ 20..30, strictly clear of central 12-block pad)
    for (let dz = -34; dz <= 34 && nCand < PORTAL_GATEWAY_MAX_CANDIDATES; dz += 2) {
      for (let dx = -34; dx <= 34 && nCand < PORTAL_GATEWAY_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 16 * 16 || d2 > 34 * 34) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < 12 * 12 || wx * wx + wz * wz < 12 * 12) continue;
        if (this.isNearWayfarerStructure(wx, wz, 10 * 10)) continue;

        const sy = this.samplePortalGatewayColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.samplePortalGatewayFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        let voidHits = 0;
        for (let c = 0; c < 8; c++) {
          const rty = w.topY(wx + WAYFARER_COMPASS_X[c] * 7, wz + WAYFARER_COMPASS_Z[c] * 7);
          if (rty === 0) voidHits++;
        }

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.samplePortalGatewayFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        candVoid[nCand] = voidHits;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Skyrift Citadel Gate on prime outer solid terrace (dist ~ 20..30)
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 20 && dist <= 30 ? 38 - Math.abs(dist - 25) * 1.4 : -Math.abs(dist - 25) * 3.0;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      if (candSurf[i] === B.skyturf) score += 10;
      if (candVoid[i] >= 1 && candVoid[i] <= 5) score += 8;
      score += hash01(wx, sy, wz, this.seed ^ 941) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushPortalGatewayEntry(5, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }

    // 2. Nightlord Void Rift on opposite outer solid terrace (dist ~ 20..30, facing inward)
    let pickB = -1;
    bestScore = -1e9;
    const axA = pickA >= 0 ? candX[pickA] - cx : 0;
    const azA = pickA >= 0 ? candZ[pickA] - cz : 0;
    const lenA = Math.hypot(axA, azA) || 1;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 22 * 22) continue;
      }
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 20 && dist <= 30 ? 38 - Math.abs(dist - 25) * 1.4 : -Math.abs(dist - 25) * 3.0;
      if (pickA >= 0) {
        const dot = ((wx - cx) * axA + (wz - cz) * azA) / (Math.max(1, dist) * lenA);
        if (dot < -0.5) score += 40;
        else if (dot < 0) score += 22;
      }
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      if (candSurf[i] === B.skyturf) score += 10;
      if (candVoid[i] >= 1 && candVoid[i] <= 5) score += 8;
      score += hash01(wx, sy, wz, this.seed ^ 953) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushPortalGatewayEntry(6, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  private resetShrineMonumentSync(ax: number, az: number): void {
    this.shrineMonumentEntries.length = 0;
    this.shrineMonumentSyncT = 0;
    this.shrineMonumentLastX = NaN;
    this.shrineMonumentLastZ = NaN;
    this.shrineMonumentLastDim = -1;
    this.shrineMonumentArrivalX = ax;
    this.shrineMonumentArrivalZ = az;
  }

  /**
   * Resolves the top solid natural terrain block Y at `(wx, wz)`, skipping non-solid cover
   * and verifying solid non-cloud/non-tree footing with 5-block clear headroom above.
   */
  private sampleShrineMonumentColumn(wx: number, wz: number): number {
    const w = this.world;
    const ty = w.topY(wx, wz);
    if (ty < 4 || ty >= 247) return -1;
    let sy = ty;
    for (let step = 0; step < 3 && sy > 2; step++) {
      const id = w.getBlock(wx, sy, wz);
      if (T_SOLID[id] || T_LIQUID[id]) break;
      sy--;
    }
    const surf = w.getBlock(wx, sy, wz);
    if (
      !T_SOLID[surf] ||
      !T_OPAQUE[surf] ||
      T_LIQUID[surf] ||
      T_SWAY[surf] ||
      PORTAL_GATEWAY_GROUND_SKIP.has(surf)
    ) {
      return -1;
    }
    for (let dy = 1; dy <= 5; dy++) {
      const above = w.getBlock(wx, sy + dy, wz);
      if (T_SOLID[above] || T_LIQUID[above]) return -1;
    }
    return sy;
  }

  private sampleShrineMonumentFootprint(wx: number, sy: number, wz: number, r: number): number {
    let minY = sy;
    for (let k = 0; k < 4; k++) {
      const nx = k === 0 ? wx + r : k === 1 ? wx - r : wx;
      const nz = k === 2 ? wz + r : k === 3 ? wz - r : wz;
      const ny = this.sampleShrineMonumentColumn(nx, nz);
      if (ny < sy - 1 || ny > sy) return -1;
      if (ny < minY) minY = ny;
    }
    return sy - minY;
  }

  private isNearPortalGateway(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.portalGatewayEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushShrineMonumentEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
  ): void {
    const slot = this.shrineMonumentEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = 1;
    slot.seed = hash01(wx, sy, wz, this.seed ^ ((slotIdx + 1) * 17923));
    slot.blessed = 0;
    this.shrineMonumentEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic Elemental Wayshrine placement & live proximity-reactive update.
   * Resyncs every ~0.4s, on >= 4-block player movement, or on dimension change.
   */
  private updateShrineMonuments(vdt: number, px: number, py: number, pz: number): void {
    if (this.dim === 1) {
      // Keep The Hollow free of elemental wayshrines
      if (this.shrineMonumentLastDim !== 1 || this.shrineMonumentEntries.length > 0) {
        this.shrineMonumentEntries.length = 0;
        this.shrineMonumentLastDim = 1;
        this.shrineMonumentLastX = px;
        this.shrineMonumentLastZ = pz;
        this.shrineMonumentSyncT = SHRINE_MONUMENT_SYNC_INTERVAL;
        this.shrineMonuments.syncShrines(this.shrineMonumentEntries, vdt, this.time, px, py, pz);
      }
      this.shrineMonuments.group.visible = false;
      return;
    }

    this.shrineMonumentSyncT -= vdt;
    const dx = px - this.shrineMonumentLastX;
    const dz = pz - this.shrineMonumentLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= SHRINE_MONUMENT_MOVE_SQ;
    const dimChanged = this.shrineMonumentLastDim !== this.dim;

    if (!dimChanged && !moved && this.shrineMonumentSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.shrineMonumentEntries);
      this.shrineMonuments.group.visible = vis;
      if (vis) this.shrineMonuments.update(vdt, this.time, px, py, pz);
      return;
    }

    this.shrineMonumentSyncT = SHRINE_MONUMENT_SYNC_INTERVAL;
    this.shrineMonumentLastX = px;
    this.shrineMonumentLastZ = pz;
    this.shrineMonumentLastDim = this.dim;

    this.shrineMonumentEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldShrineMonuments();
    } else if (this.dim === 2) {
      this.rebuildSkyShrineMonuments(px, pz);
    }
    if (this.shrineMonumentEntries.length > 0 || this.shrineMonuments.activeCount() > 0) {
      this.shrineMonuments.syncShrines(this.shrineMonumentEntries, vdt, this.time, px, py, pz);
    }
    this.shrineMonuments.group.visible = this.isWorldPropPoolVisible(this.shrineMonumentEntries);
  }

  private rebuildOverworldShrineMonuments(): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    const candX = this.smCandX;
    const candY = this.smCandY;
    const candZ = this.smCandZ;
    const candSurf = this.smCandSurf;
    const candSlope = this.smCandSlope;
    const candWater = this.smCandWater;
    const candFlat2 = this.smCandFlat2;
    let nCand = 0;

    // Deterministic ring around Sanctuary (dist 24..54), cleanly separated from wayfarer & portal landmarks
    for (let dz = -54; dz <= 54 && nCand < SHRINE_MONUMENT_MAX_CANDIDATES; dz += 4) {
      for (let dx = -54; dx <= 54 && nCand < SHRINE_MONUMENT_MAX_CANDIDATES; dx += 4) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 54 * 54) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearWayfarerStructure(wx, wz, 12 * 12)) continue;
        if (this.isNearPortalGateway(wx, wz, 12 * 12)) continue;

        const sy = this.sampleShrineMonumentColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        let waterHits = 0;
        for (let c = 0; c < 8; c++) {
          const rx = wx + WAYFARER_COMPASS_X[c] * 8;
          const rz = wz + WAYFARER_COMPASS_Z[c] * 8;
          const rty = w.topY(rx, rz);
          if (rty > 2 && T_LIQUID[w.getBlock(rx, rty, rz)] === 1) waterHits++;
        }

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candWater[nCand] = waterHits;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 16 * 16;
    let pick0 = -1;
    let pick1 = -1;
    let pick2 = -1;
    let pick3 = -1;

    // 1. Sunfire Wayshrine (warm sunlit SE/S clearing, facing inward toward Sanctuary)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx >= 0 && dz >= 0 ? 20 : dx >= 0 || dz >= 0 ? 8 : 0) - Math.abs(dist - 34) * 0.55;
      if (surf === B.sand || surf === B.sandstone || surf === B.stone) score += 14;
      else if (surf === B.grass || surf === B.dirt) score += 6;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 12;
      if (candWater[i] === 0) score += 6;
      score -= Math.abs(sy - spawnY) * 0.7;
      score += hash01(wx, sy, wz, this.seed ^ 1031) * 1.5;
      if (score > bestScore) { bestScore = score; pick0 = i; }
    }
    if (pick0 >= 0) {
      const wx = candX[pick0], wz = candZ[pick0];
      this.pushShrineMonumentEntry(0, wx, candY[pick0], wz, Math.atan2(sx - wx, sz - wz));
    }

    // 2. Tideglass Wayshrine (water-adjacent / coastal SW clearing, facing inward toward Sanctuary)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      const wh = candWater[i];
      let score = (dx <= 0 && dz >= 0 ? 18 : dx <= 0 || dz >= 0 ? 7 : 0) - Math.abs(dist - 33) * 0.5;
      if (wh > 0) score += 20 + Math.min(wh, 4) * 5;
      if (surf === B.sand || surf === B.gravel || surf === B.grass) score += 10;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 12;
      score -= Math.abs(sy - spawnY) * 0.85;
      score += hash01(wx, sy, wz, this.seed ^ 1063) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      this.pushShrineMonumentEntry(1, wx, candY[pick1], wz, Math.atan2(sx - wx, sz - wz));
    }

    // 3. Gale Wayshrine (elevated alpine/windswept NE terrace, facing inward toward Sanctuary)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      let score = (dx >= 0 && dz <= 0 ? 20 : dx >= 0 || dz <= 0 ? 8 : 0) + (sy - spawnY) * 3.0 - Math.abs(dist - 38) * 0.45;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 10;
      score += hash01(wx, sy, wz, this.seed ^ 1091) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      this.pushShrineMonumentEntry(2, wx, candY[pick2], wz, Math.atan2(sx - wx, sz - wz));
    }

    // 4. Starfall Wayshrine (tranquil NW observatory overlook, facing inward toward Sanctuary)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick2 >= 0) {
        const sdx = wx - candX[pick2], sdz = wz - candZ[pick2];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      let score = (dx <= 0 && dz <= 0 ? 20 : dx <= 0 || dz <= 0 ? 8 : 0) - Math.abs(dist - 40) * 0.45;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 14;
      score += Math.min(12, Math.max(-6, sy - spawnY)) * 1.1;
      score += hash01(wx, sy, wz, this.seed ^ 1117) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushShrineMonumentEntry(3, wx, candY[pick3], wz, Math.atan2(sx - wx, sz - wz));
    }
  }

  private rebuildSkyShrineMonuments(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.shrineMonumentArrivalX);
    let az = Math.floor(this.shrineMonumentArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;

    const candX = this.smCandX;
    const candY = this.smCandY;
    const candZ = this.smCandZ;
    const candSurf = this.smCandSurf;
    const candSlope = this.smCandSlope;
    const candVoid = this.smCandWater;
    const candFlat2 = this.smCandFlat2;
    let nCand = 0;

    // Flanking solid sky-island terraces (preferring dist ~ 18..28, strictly clear of central 12-block arrival pad)
    for (let dz = -32; dz <= 32 && nCand < SHRINE_MONUMENT_MAX_CANDIDATES; dz += 2) {
      for (let dx = -32; dx <= 32 && nCand < SHRINE_MONUMENT_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 16 * 16 || d2 > 32 * 32) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < 12 * 12 || wx * wx + wz * wz < 12 * 12) continue;
        if (this.isNearWayfarerStructure(wx, wz, 9 * 9)) continue;
        if (this.isNearPortalGateway(wx, wz, 10 * 10)) continue;

        const sy = this.sampleShrineMonumentColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        let voidHits = 0;
        for (let c = 0; c < 8; c++) {
          const rty = w.topY(wx + WAYFARER_COMPASS_X[c] * 7, wz + WAYFARER_COMPASS_Z[c] * 7);
          if (rty === 0) voidHits++;
        }

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candVoid[nCand] = voidHits;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Gale Wayshrine on prime flanking solid sky terrace (dist ~ 18..28)
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 18 && dist <= 28 ? 38 - Math.abs(dist - 23) * 1.4 : -Math.abs(dist - 23) * 3.0;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 12;
      if (candSurf[i] === B.skyturf) score += 10;
      if (candVoid[i] >= 1 && candVoid[i] <= 5) score += 8;
      score += hash01(wx, sy, wz, this.seed ^ 1151) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushShrineMonumentEntry(4, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz));
    }

    // 2. Starfall Wayshrine on opposite flanking solid sky terrace (dist ~ 18..28)
    let pickB = -1;
    bestScore = -1e9;
    const axA = pickA >= 0 ? candX[pickA] - cx : 0;
    const azA = pickA >= 0 ? candZ[pickA] - cz : 0;
    const lenA = Math.hypot(axA, azA) || 1;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 16 * 16) continue;
      }
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = dist >= 18 && dist <= 28 ? 38 - Math.abs(dist - 23) * 1.4 : -Math.abs(dist - 23) * 3.0;
      if (pickA >= 0) {
        const dot = ((wx - cx) * axA + (wz - cz) * azA) / (Math.max(1, dist) * lenA);
        if (dot < -0.45) score += 36;
        else if (dot < 0) score += 20;
      }
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 12;
      if (candSurf[i] === B.skyturf) score += 10;
      if (candVoid[i] >= 1 && candVoid[i] <= 5) score += 8;
      score += hash01(wx, sy, wz, this.seed ^ 1187) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushShrineMonumentEntry(5, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz));
    }
  }

  private resetRitualBannerSync(ax: number, ay: number, az: number): void {
    this.ritualBannerEntries.length = 0;
    this.ritualBannerSyncT = 0;
    this.ritualBannerLastX = NaN;
    this.ritualBannerLastZ = NaN;
    this.ritualBannerLastDim = -1;
    this.ritualBannerLastGateCount = -1;
    this.ritualBannerLastShrineCount = -1;
    this.ritualBannerArrivalX = ax;
    this.ritualBannerArrivalY = ay;
    this.ritualBannerArrivalZ = az;
  }

  private hasAdjacentDoor(wx: number, sy: number, wz: number): boolean {
    const w = this.world;
    for (let dy = 1; dy <= 2; dy++) {
      const y = sy + dy;
      if (
        RITUAL_BANNER_DOOR_IDS.has(w.getBlock(wx + 1, y, wz)) ||
        RITUAL_BANNER_DOOR_IDS.has(w.getBlock(wx - 1, y, wz)) ||
        RITUAL_BANNER_DOOR_IDS.has(w.getBlock(wx, y, wz + 1)) ||
        RITUAL_BANNER_DOOR_IDS.has(w.getBlock(wx, y, wz - 1))
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Resolves the top solid natural/courtyard terrain block Y at `(wx, wz)` for open-sky realms
   * (Overworld / Sky Islands), verifying solid footing, 4-block clear headroom, and zero door obstruction.
   */
  private sampleRitualBannerColumn(wx: number, wz: number): number {
    const w = this.world;
    const ty = w.topY(wx, wz);
    if (ty < 4 || ty >= 248) return -1;
    let sy = ty;
    for (let step = 0; step < 3 && sy > 2; step++) {
      const id = w.getBlock(wx, sy, wz);
      if (T_SOLID[id] || T_LIQUID[id]) break;
      sy--;
    }
    const surf = w.getBlock(wx, sy, wz);
    if (
      !T_SOLID[surf] ||
      !T_OPAQUE[surf] ||
      T_LIQUID[surf] ||
      T_SWAY[surf] ||
      PORTAL_GATEWAY_GROUND_SKIP.has(surf) ||
      RITUAL_BANNER_DOOR_IDS.has(surf)
    ) {
      return -1;
    }
    for (let dy = 1; dy <= 4; dy++) {
      const above = w.getBlock(wx, sy + dy, wz);
      if (T_SOLID[above] || T_LIQUID[above] || RITUAL_BANNER_DOOR_IDS.has(above)) return -1;
    }
    if (this.hasAdjacentDoor(wx, sy, wz)) return -1;
    return sy;
  }

  /**
   * Resolves the nearest solid subterranean cavern floor block Y to `refY` in The Hollow (`dim === 1`),
   * verifying solid cavern footing and 4-block clear headroom below the cavern ceiling.
   */
  private sampleHollowRitualBannerColumn(wx: number, wz: number, refY: number): number {
    const w = this.world;
    if (w.topY(wx, wz) <= 0) return -1;
    const baseY = clamp(Math.round(refY), 31, 168);
    for (let d = 0; d <= 18; d++) {
      for (let s = 0; s < (d === 0 ? 1 : 2); s++) {
        const sy = s === 0 ? baseY + d : baseY - d;
        if (sy < 31 || sy > 168) continue;
        const surf = w.getBlock(wx, sy, wz);
        if (
          !T_SOLID[surf] ||
          !T_OPAQUE[surf] ||
          T_LIQUID[surf] ||
          T_SWAY[surf] ||
          surf === B.bedrock ||
          PORTAL_GATEWAY_GROUND_SKIP.has(surf) ||
          RITUAL_BANNER_DOOR_IDS.has(surf)
        ) {
          continue;
        }
        let clear = true;
        for (let dy = 1; dy <= 4; dy++) {
          const above = w.getBlock(wx, sy + dy, wz);
          if (T_SOLID[above] || T_LIQUID[above] || RITUAL_BANNER_DOOR_IDS.has(above)) {
            clear = false;
            break;
          }
        }
        if (clear && !this.hasAdjacentDoor(wx, sy, wz)) return sy;
      }
    }
    return -1;
  }

  private isNearShrineMonument(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.shrineMonumentEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private isNearRitualBanner(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.ritualBannerEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushRitualBannerEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    windStrength: number,
    windYaw: number,
  ): void {
    const slot = this.ritualBannerEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = 1;
    slot.windStrength = windStrength;
    slot.windYaw = windYaw;
    this.ritualBannerEntries.push(slot);
  }

  private findPortalGatewayByKind(kind: PortalGatewayKind): PortalGatewayEntry | null {
    const list = this.portalGatewayEntries;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind === kind) return list[i];
    }
    return null;
  }

  /**
   * Places a grounded left/right ceremonial pair of ritual banners flanking an anchor `(ax, ay, az)`
   * oriented along `approachYaw`, using zero-allocation spiral grounding around each flank target.
   */
  private placeFlankingRitualBannerPair(
    leftSlot: number,
    rightSlot: number,
    ax: number,
    ay: number,
    az: number,
    approachYaw: number,
    fwdDist: number,
    sideDist: number,
    windStrength: number,
    windYaw: number,
    hollow: boolean,
    minY: number,
    exclX: number,
    exclZ: number,
    exclMinSq: number,
    skyPadZero: boolean,
  ): void {
    const fx = Math.sin(approachYaw);
    const fz = Math.cos(approachYaw);
    const rx = Math.cos(approachYaw);
    const rz = -Math.sin(approachYaw);
    const maxElevDelta = hollow ? 4 : 5;

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const slotIdx = s === 0 ? leftSlot : rightSlot;
      const tx = Math.round(ax + fx * fwdDist + rx * sideDist * side);
      const tz = Math.round(az + fz * fwdDist + rz * sideDist * side);

      let bestX = 0;
      let bestY = -1;
      let bestZ = 0;
      let bestScore = -1e9;

      for (let i = 0; i < RITUAL_BANNER_SPIRAL_X.length; i++) {
        const ox = RITUAL_BANNER_SPIRAL_X[i];
        const oz = RITUAL_BANNER_SPIRAL_Z[i];
        const wx = tx + ox;
        const wz = tz + oz;

        if (exclMinSq > 0) {
          const edx = wx - exclX;
          const edz = wz - exclZ;
          if (edx * edx + edz * edz < exclMinSq) continue;
        }
        if (skyPadZero && wx * wx + wz * wz < 12 * 12) continue;
        if (this.isNearRitualBanner(wx, wz, 3.2 * 3.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 3.0 * 3.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 2.8 * 2.8)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 4.0 * 4.0)) continue;

        const sy = hollow
          ? this.sampleHollowRitualBannerColumn(wx, wz, ay)
          : this.sampleRitualBannerColumn(wx, wz);
        if (sy < minY) continue;
        const dy = Math.abs(sy - ay);
        if (dy > maxElevDelta) continue;

        const score = -(ox * ox + oz * oz) * 2.2 - dy * 3.0;
        if (score > bestScore) {
          bestScore = score;
          bestX = wx;
          bestY = sy;
          bestZ = wz;
        }
      }

      if (bestY >= 0) {
        this.pushRitualBannerEntry(
          slotIdx,
          bestX,
          bestY,
          bestZ,
          approachYaw - side * 0.22,
          windStrength,
          windYaw,
        );
      }
    }
  }

  /**
   * Zero-allocation deterministic Ritual Banners placement & live cloth/finial update.
   * Resyncs every ~0.4s, on >= 4-block player movement, on dimension change, or when nearby gateways/shrines stream in.
   */
  private updateRitualBanners(vdt: number, px: number, pz: number): void {
    this.ritualBannerSyncT -= vdt;
    const dx = px - this.ritualBannerLastX;
    const dz = pz - this.ritualBannerLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= RITUAL_BANNER_MOVE_SQ;
    const dimChanged = this.ritualBannerLastDim !== this.dim;
    const anchorsChanged =
      this.portalGatewayEntries.length !== this.ritualBannerLastGateCount ||
      this.shrineMonumentEntries.length !== this.ritualBannerLastShrineCount;

    if (!dimChanged && !moved && !anchorsChanged && this.ritualBannerSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.ritualBannerEntries);
      this.ritualBanners.group.visible = vis;
      if (vis) this.ritualBanners.update(vdt, this.time);
      return;
    }

    this.ritualBannerSyncT = RITUAL_BANNER_SYNC_INTERVAL;
    this.ritualBannerLastX = px;
    this.ritualBannerLastZ = pz;
    this.ritualBannerLastDim = this.dim;
    this.ritualBannerLastGateCount = this.portalGatewayEntries.length;
    this.ritualBannerLastShrineCount = this.shrineMonumentEntries.length;

    const ws = this.weatherView.state;
    const windStrength = this.dim === 1
      ? clamp(0.68 + ws.intensity * 0.22, 0.55, 1.15)
      : clamp((this.dim === 2 ? 1.32 : 0.88) + ws.windSpeed * 0.14 + ws.intensity * 0.45, 0.55, 2.2);
    const windYaw = ws.wx * ws.wx + ws.wz * ws.wz > 1e-4 ? Math.atan2(ws.wx, ws.wz) : 0;

    this.ritualBannerEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldRitualBanners(windStrength, windYaw);
    } else if (this.dim === 1) {
      this.rebuildHollowRitualBanners(windStrength, windYaw);
    } else if (this.dim === 2) {
      this.rebuildSkyRitualBanners(px, pz, windStrength, windYaw);
    }
    if (this.ritualBannerEntries.length > 0 || this.ritualBanners.activeCount() > 0) {
      this.ritualBanners.syncBanners(this.ritualBannerEntries, vdt, this.time);
    }
    this.ritualBanners.group.visible = this.isWorldPropPoolVisible(this.ritualBannerEntries);
  }

  private rebuildOverworldRitualBanners(windStrength: number, windYaw: number): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);
    const spawnExclSq = 12 * 12;

    // 1. Pair of sovereign_war_standard flanking the Sanctuary courtyard entrance approach (dist ~ 16..20 from worldSpawn)
    let bestSovScore = -1e9;
    let bestLx = 0, bestLy = -1, bestLz = 0;
    let bestRx = 0, bestRy = -1, bestRz = 0;
    let bestOutYaw = 0;
    for (let dir = 0; dir < 8; dir++) {
      const ang = dir * (Math.PI * 0.25);
      const fx = Math.sin(ang);
      const fz = Math.cos(ang);
      const rx = Math.cos(ang);
      const rz = -Math.sin(ang);
      for (let ri = 0; ri < RITUAL_BANNER_APPROACH_RADII.length; ri++) {
        const rad = RITUAL_BANNER_APPROACH_RADII[ri];
        const cx = Math.round(sx + fx * rad);
        const cz = Math.round(sz + fz * rad);
        const cy = this.sampleRitualBannerColumn(cx, cz);
        if (cy < 0 || Math.abs(cy - spawnY) > 3) continue;

        const lx = Math.round(sx + fx * rad - rx * 3.5);
        const lz = Math.round(sz + fz * rad - rz * 3.5);
        const rxPos = Math.round(sx + fx * rad + rx * 3.5);
        const rzPos = Math.round(sz + fz * rad + rz * 3.5);

        const ld2 = (lx - sx) * (lx - sx) + (lz - sz) * (lz - sz);
        const rd2 = (rxPos - sx) * (rxPos - sx) + (rzPos - sz) * (rzPos - sz);
        if (ld2 < 14 * 14 || rd2 < 14 * 14) continue;
        if (
          this.isNearPortalGateway(lx, lz, 3.5 * 3.5) ||
          this.isNearPortalGateway(rxPos, rzPos, 3.5 * 3.5) ||
          this.isNearShrineMonument(lx, lz, 3.0 * 3.0) ||
          this.isNearShrineMonument(rxPos, rzPos, 3.0 * 3.0) ||
          this.isNearWayfarerStructure(lx, lz, 4.5 * 4.5) ||
          this.isNearWayfarerStructure(rxPos, rzPos, 4.5 * 4.5)
        ) {
          continue;
        }

        const ly = this.sampleRitualBannerColumn(lx, lz);
        if (ly < 0 || Math.abs(ly - spawnY) > 3) continue;
        const ry = this.sampleRitualBannerColumn(rxPos, rzPos);
        if (ry < 0 || Math.abs(ry - spawnY) > 3 || Math.abs(ly - ry) > 2) continue;

        const lSurf = w.getBlock(lx, ly, lz);
        const rSurf = w.getBlock(rxPos, ry, rzPos);
        let score = 26 - Math.abs(rad - 18) * 1.6 - Math.abs(ly - ry) * 6.0;
        score -= (Math.abs(ly - spawnY) + Math.abs(ry - spawnY)) * 2.5;
        if (dir % 2 === 0) score += 6; // prefer cardinal courtyard avenue
        if (lSurf === B.stone_bricks || lSurf === B.cobble || lSurf === B.stone || lSurf === B.grass) score += 6;
        if (rSurf === B.stone_bricks || rSurf === B.cobble || rSurf === B.stone || rSurf === B.grass) score += 6;
        score += hash01(lx, ly, lz, this.seed ^ 1217) * 1.2;

        if (score > bestSovScore) {
          bestSovScore = score;
          bestLx = lx; bestLy = ly; bestLz = lz;
          bestRx = rxPos; bestRy = ry; bestRz = rzPos;
          bestOutYaw = ang;
        }
      }
    }
    if (bestLy >= 0 && bestRy >= 0) {
      this.pushRitualBannerEntry(0, bestLx, bestLy, bestLz, bestOutYaw + 0.24, windStrength, windYaw);
      this.pushRitualBannerEntry(1, bestRx, bestRy, bestRz, bestOutYaw - 0.24, windStrength, windYaw);
    } else {
      this.placeFlankingRitualBannerPair(
        0, 1, sx, spawnY, sz, 0, 17.5, 3.5, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
      );
    }

    // 2. Pair of tempest_gale_pennant flanking skyrift_citadel_gate (or eastern ridge approach fallback)
    const skyriftGate = this.findPortalGatewayByKind('skyrift_citadel_gate');
    if (skyriftGate) {
      this.placeFlankingRitualBannerPair(
        2, 3,
        skyriftGate.x - 0.5, skyriftGate.y - 1, skyriftGate.z - 0.5,
        skyriftGate.yaw ?? Math.atan2(sx - skyriftGate.x, sz - skyriftGate.z),
        2.8, 3.8, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -24; dz <= 24; dz += 4) {
        for (let dx = 16; dx <= 42; dx += 4) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 22 * 22 || d2 > 44 * 44) continue;
          const wx = sx + dx, wz = sz + dz;
          if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
          const sy = this.sampleRitualBannerColumn(wx, wz);
          if (sy < 0) continue;
          const score = (sy - spawnY) * 2.2 - Math.abs(Math.sqrt(d2) - 32) * 0.5 + hash01(wx, sy, wz, this.seed ^ 1249) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingRitualBannerPair(
          2, 3, bestX, bestY, bestZ, Math.atan2(sx - bestX, sz - bestZ),
          1.5, 3.5, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
        );
      }
    }

    // 3. Pair of glacies_frost_banner flanking the northern/winter wayshrine/vista approach
    let northShrine: ShrineMonumentEntry | null = null;
    let bestShrineScore = -1e9;
    for (let i = 0; i < this.shrineMonumentEntries.length; i++) {
      const sh = this.shrineMonumentEntries[i];
      let score = (sz - sh.z) * 1.4;
      if (sh.kind === 'shrine_starfall' || sh.kind === 'shrine_gale') score += 18;
      if (sh.z < sz) score += 20;
      if (score > bestShrineScore) {
        bestShrineScore = score;
        northShrine = sh;
      }
    }
    if (northShrine && northShrine.z <= sz + 8) {
      this.placeFlankingRitualBannerPair(
        4, 5,
        northShrine.x - 0.5, northShrine.y - 1, northShrine.z - 0.5,
        northShrine.yaw ?? Math.atan2(sx - northShrine.x, sz - northShrine.z),
        2.6, 3.4, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -44; dz <= -18; dz += 4) {
        for (let dx = -28; dx <= 28; dx += 4) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 22 * 22 || d2 > 46 * 46) continue;
          const wx = sx + dx, wz = sz + dz;
          if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
          const sy = this.sampleRitualBannerColumn(wx, wz);
          if (sy < 0) continue;
          const surf = w.getBlock(wx, sy, wz);
          let score = (sy - spawnY) * 1.6 - Math.abs(Math.sqrt(d2) - 34) * 0.45 - Math.abs(dx) * 0.2;
          if (surf === B.snow || surf === B.snowy_grass) score += 24;
          score += hash01(wx, sy, wz, this.seed ^ 1277) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingRitualBannerPair(
          4, 5, bestX, bestY, bestZ, Math.atan2(sx - bestX, sz - bestZ),
          1.5, 3.5, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
        );
      }
    }

    // 4. Pair of nightlord_eclipse_banner flanking the nightlord_void_rift gateway
    const voidRift = this.findPortalGatewayByKind('nightlord_void_rift');
    if (voidRift) {
      this.placeFlankingRitualBannerPair(
        6, 7,
        voidRift.x - 0.5, voidRift.y - 1, voidRift.z - 0.5,
        voidRift.yaw ?? Math.atan2(sx - voidRift.x, sz - voidRift.z),
        2.8, 3.8, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -46; dz <= -16; dz += 4) {
        for (let dx = -46; dx <= -16; dx += 4) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 26 * 26 || d2 > 48 * 48) continue;
          const wx = sx + dx, wz = sz + dz;
          if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
          const sy = this.sampleRitualBannerColumn(wx, wz);
          if (sy < 0) continue;
          const score = Math.min(12, Math.max(-6, sy - spawnY)) * 1.2 - Math.abs(Math.sqrt(d2) - 38) * 0.45 + hash01(wx, sy, wz, this.seed ^ 1301) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingRitualBannerPair(
          6, 7, bestX, bestY, bestZ, Math.atan2(sx - bestX, sz - bestZ),
          1.5, 3.5, windStrength, windYaw, false, 4, sx, sz, spawnExclSq, false,
        );
      }
    }
  }

  private rebuildHollowRitualBanners(windStrength: number, windYaw: number): void {
    let ax = Math.floor(this.ritualBannerArrivalX);
    let ay = Math.floor(this.ritualBannerArrivalY);
    let az = Math.floor(this.ritualBannerArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    // Pair of nightlord_eclipse_banner flanking the Hollow arrival gateway (hollow_caldera_gate) on solid cavern ground
    const hollowGate = this.findPortalGatewayByKind('hollow_caldera_gate');
    if (hollowGate) {
      this.placeFlankingRitualBannerPair(
        8, 9,
        hollowGate.x - 0.5, hollowGate.y - 1, hollowGate.z - 0.5,
        hollowGate.yaw ?? Math.atan2(ax - hollowGate.x, az - hollowGate.z),
        2.4, 3.5, windStrength, windYaw, true, 31, ax, az, 6 * 6, false,
      );
      return;
    }

    let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
    for (let dz = -24; dz <= 24; dz += 2) {
      for (let dx = -24; dx <= 24; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 24 * 24) continue;
        const wx = ax + dx, wz = az + dz;
        const sy = this.sampleHollowRitualBannerColumn(wx, wz, ay);
        if (sy < 0) continue;
        const dist = Math.sqrt(d2);
        const score = 28 - Math.abs(dist - 17) * 1.6 - Math.abs(sy - ay) * 2.2 + hash01(wx, sy, wz, this.seed ^ 1327) * 1.5;
        if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
      }
    }
    if (bestY >= 0) {
      this.placeFlankingRitualBannerPair(
        8, 9, bestX, bestY, bestZ, Math.atan2(ax - bestX, az - bestZ),
        1.5, 3.4, windStrength, windYaw, true, 31, ax, az, 6 * 6, false,
      );
    }
  }

  private rebuildSkyRitualBanners(px: number, pz: number, windStrength: number, windYaw: number): void {
    let ax = Math.floor(this.ritualBannerArrivalX);
    let az = Math.floor(this.ritualBannerArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 12 * 12;

    // 1. Pair of tempest_gale_pennant flanking skyrift_citadel_gate approach (strictly outside central 12-block pad)
    let pair1X = NaN;
    let pair1Z = NaN;
    const skyGate = this.findPortalGatewayByKind('skyrift_citadel_gate');
    if (skyGate) {
      pair1X = skyGate.x;
      pair1Z = skyGate.z;
      this.placeFlankingRitualBannerPair(
        10, 11,
        skyGate.x - 0.5, skyGate.y - 1, skyGate.z - 0.5,
        skyGate.yaw ?? Math.atan2(cx - skyGate.x, cz - skyGate.z),
        2.6, 3.5, windStrength, windYaw, false, 24, ax, az, padExclSq, true,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -30; dz <= 30; dz += 2) {
        for (let dx = -30; dx <= 30; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 16 * 16 || d2 > 30 * 30) continue;
          const wx = cx + dx, wz = cz + dz;
          const adx = wx - ax, adz = wz - az;
          if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
          if (this.isNearWayfarerStructure(wx, wz, 6 * 6)) continue;
          const sy = this.sampleRitualBannerColumn(wx, wz);
          if (sy < 24) continue;
          const dist = Math.sqrt(d2);
          const score = 32 - Math.abs(dist - 22) * 1.4 + hash01(wx, sy, wz, this.seed ^ 1361) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        pair1X = bestX + 0.5;
        pair1Z = bestZ + 0.5;
        this.placeFlankingRitualBannerPair(
          10, 11, bestX, bestY, bestZ, Math.atan2(cx - bestX, cz - bestZ),
          1.5, 3.4, windStrength, windYaw, false, 24, ax, az, padExclSq, true,
        );
      }
    }

    // 2. Pair of nightlord_eclipse_banner flanking nightlord_void_rift approach (strictly outside central 12-block pad)
    const skyVoid = this.findPortalGatewayByKind('nightlord_void_rift');
    if (skyVoid) {
      this.placeFlankingRitualBannerPair(
        12, 13,
        skyVoid.x - 0.5, skyVoid.y - 1, skyVoid.z - 0.5,
        skyVoid.yaw ?? Math.atan2(cx - skyVoid.x, cz - skyVoid.z),
        2.6, 3.5, windStrength, windYaw, false, 24, ax, az, padExclSq, true,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -30; dz <= 30; dz += 2) {
        for (let dx = -30; dx <= 30; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 16 * 16 || d2 > 30 * 30) continue;
          const wx = cx + dx, wz = cz + dz;
          const adx = wx - ax, adz = wz - az;
          if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
          if (Number.isFinite(pair1X)) {
            const pdx = wx - pair1X, pdz = wz - pair1Z;
            if (pdx * pdx + pdz * pdz < 14 * 14) continue;
          }
          if (this.isNearWayfarerStructure(wx, wz, 6 * 6)) continue;
          const sy = this.sampleRitualBannerColumn(wx, wz);
          if (sy < 24) continue;
          const dist = Math.sqrt(d2);
          const score = 32 - Math.abs(dist - 22) * 1.4 + hash01(wx, sy, wz, this.seed ^ 1381) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingRitualBannerPair(
          12, 13, bestX, bestY, bestZ, Math.atan2(cx - bestX, cz - bestZ),
          1.5, 3.4, windStrength, windYaw, false, 24, ax, az, padExclSq, true,
        );
      }
    }
  }

  private resetGuardianStatueSync(ax: number, ay: number, az: number): void {
    this.guardianStatueEntries.length = 0;
    this.guardianStatueSyncT = 0;
    this.guardianStatueLastX = NaN;
    this.guardianStatueLastZ = NaN;
    this.guardianStatueLastDim = -1;
    this.guardianStatueLastGateCount = -1;
    this.guardianStatueLastShrineCount = -1;
    this.guardianStatueArrivalX = ax;
    this.guardianStatueArrivalY = ay;
    this.guardianStatueArrivalZ = az;
  }

  /**
   * Resolves the top solid natural/courtyard terrain block Y at `(wx, wz)` for open-sky guardian
   * statues, verifying 5-block clear headroom, zero door obstruction, and gentle <= 1-block plinth footing.
   */
  private sampleGuardianStatueColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  /**
   * Resolves the nearest solid subterranean cavern floor block Y to `refY` in The Hollow (`dim === 1`),
   * verifying 5-block clear headroom and flat/gentle footing for a monumental guardian plinth.
   */
  private sampleHollowGuardianStatueColumn(wx: number, wz: number, refY: number): number {
    const w = this.world;
    if (w.topY(wx, wz) <= 0) return -1;
    const baseY = clamp(Math.round(refY), 31, 168);
    for (let d = 0; d <= 18; d++) {
      for (let s = 0; s < (d === 0 ? 1 : 2); s++) {
        const sy = s === 0 ? baseY + d : baseY - d;
        if (sy < 31 || sy > 168) continue;
        const surf = w.getBlock(wx, sy, wz);
        if (
          !T_SOLID[surf] ||
          !T_OPAQUE[surf] ||
          T_LIQUID[surf] ||
          T_SWAY[surf] ||
          surf === B.bedrock ||
          PORTAL_GATEWAY_GROUND_SKIP.has(surf) ||
          RITUAL_BANNER_DOOR_IDS.has(surf)
        ) {
          continue;
        }
        let clear = true;
        for (let dy = 1; dy <= 5; dy++) {
          const above = w.getBlock(wx, sy + dy, wz);
          if (T_SOLID[above] || T_LIQUID[above] || RITUAL_BANNER_DOOR_IDS.has(above)) {
            clear = false;
            break;
          }
        }
        if (clear && !this.hasAdjacentDoor(wx, sy, wz)) return sy;
      }
    }
    return -1;
  }

  private isNearGuardianStatue(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.guardianStatueEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushGuardianStatueEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.guardianStatueEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.seed = hash01(wx, sy, wz, this.seed ^ ((slotIdx + 1) * 24107));
    slot.resonance = 0;
    this.guardianStatueEntries.push(slot);
  }

  /**
   * Places a grounded left/right monumental guardian pair flanking an anchor `(ax, ay, az)`
   * oriented along `approachYaw`, using zero-allocation spiral grounding around each flank target.
   */
  private placeFlankingGuardianStatuePair(
    leftSlot: number,
    rightSlot: number,
    ax: number,
    ay: number,
    az: number,
    approachYaw: number,
    fwdDist: number,
    sideDist: number,
    hollow: boolean,
    minY: number,
    exclX: number,
    exclZ: number,
    exclMinSq: number,
    skyPadZero: boolean,
    scale = 1.0,
  ): void {
    const fx = Math.sin(approachYaw);
    const fz = Math.cos(approachYaw);
    const rx = Math.cos(approachYaw);
    const rz = -Math.sin(approachYaw);
    const maxElevDelta = hollow ? 4 : 5;

    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const slotIdx = s === 0 ? leftSlot : rightSlot;
      const tx = Math.round(ax + fx * fwdDist + rx * sideDist * side);
      const tz = Math.round(az + fz * fwdDist + rz * sideDist * side);

      let bestX = 0;
      let bestY = -1;
      let bestZ = 0;
      let bestScore = -1e9;

      for (let i = 0; i < RITUAL_BANNER_SPIRAL_X.length; i++) {
        const ox = RITUAL_BANNER_SPIRAL_X[i];
        const oz = RITUAL_BANNER_SPIRAL_Z[i];
        const wx = tx + ox;
        const wz = tz + oz;

        if (exclMinSq > 0) {
          const edx = wx - exclX;
          const edz = wz - exclZ;
          if (edx * edx + edz * edz < exclMinSq) continue;
        }
        if (skyPadZero && wx * wx + wz * wz < 12 * 12) continue;
        if (this.isNearGuardianStatue(wx, wz, 4.2 * 4.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 3.6 * 3.6)) continue;
        if (this.isNearShrineMonument(wx, wz, 3.5 * 3.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 2.4 * 2.4)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 4.5 * 4.5)) continue;

        const sy = hollow
          ? this.sampleHollowGuardianStatueColumn(wx, wz, ay)
          : this.sampleGuardianStatueColumn(wx, wz);
        if (sy < minY) continue;
        const dy = Math.abs(sy - ay);
        if (dy > maxElevDelta) continue;

        const score = -(ox * ox + oz * oz) * 2.2 - dy * 3.0;
        if (score > bestScore) {
          bestScore = score;
          bestX = wx;
          bestY = sy;
          bestZ = wz;
        }
      }

      if (bestY >= 0) {
        this.pushGuardianStatueEntry(slotIdx, bestX, bestY, bestZ, approachYaw - side * 0.28, scale);
      }
    }
  }

  /**
   * Zero-allocation deterministic Ancient Guardian Statues placement & live proximity-reactive update.
   * Updates proximity gaze/aura resonance every frame using player world coordinates.
   */
  private updateGuardianStatues(vdt: number, px: number, py: number, pz: number): void {
    this.guardianStatueSyncT -= vdt;
    const dx = px - this.guardianStatueLastX;
    const dz = pz - this.guardianStatueLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= GUARDIAN_STATUE_MOVE_SQ;
    const dimChanged = this.guardianStatueLastDim !== this.dim;
    const anchorsChanged =
      this.portalGatewayEntries.length !== this.guardianStatueLastGateCount ||
      this.shrineMonumentEntries.length !== this.guardianStatueLastShrineCount;

    if (!dimChanged && !moved && !anchorsChanged && this.guardianStatueSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.guardianStatueEntries);
      this.guardianStatues.group.visible = vis;
      if (vis) this.guardianStatues.update(vdt, this.time, px, py, pz);
      return;
    }

    this.guardianStatueSyncT = GUARDIAN_STATUE_SYNC_INTERVAL;
    this.guardianStatueLastX = px;
    this.guardianStatueLastZ = pz;
    this.guardianStatueLastDim = this.dim;
    this.guardianStatueLastGateCount = this.portalGatewayEntries.length;
    this.guardianStatueLastShrineCount = this.shrineMonumentEntries.length;

    this.guardianStatueEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldGuardianStatues();
    } else if (this.dim === 1) {
      this.rebuildHollowGuardianStatues();
    } else if (this.dim === 2) {
      this.rebuildSkyGuardianStatues(px, pz);
    }
    if (this.guardianStatueEntries.length > 0 || this.guardianStatues.activeCount() > 0) {
      this.guardianStatues.syncStatues(this.guardianStatueEntries, vdt, this.time, px, py, pz);
    }
    this.guardianStatues.group.visible = this.isWorldPropPoolVisible(this.guardianStatueEntries);
  }

  private rebuildOverworldGuardianStatues(): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);
    const spawnExclSq = 13 * 13;

    // 1. Pair of sentinel_knight statues flanking the Sanctuary gate/courtyard approach (dist ~17..22)
    let bestSentScore = -1e9;
    let bestLx = 0, bestLy = -1, bestLz = 0;
    let bestRx = 0, bestRy = -1, bestRz = 0;
    let bestOutYaw = 0;
    for (let dir = 0; dir < 8; dir++) {
      const ang = dir * (Math.PI * 0.25);
      const fx = Math.sin(ang);
      const fz = Math.cos(ang);
      const rx = Math.cos(ang);
      const rz = -Math.sin(ang);
      for (let rad = 18; rad <= 22; rad += 2) {
        const cx = Math.round(sx + fx * rad);
        const cz = Math.round(sz + fz * rad);
        const cy = this.sampleGuardianStatueColumn(cx, cz);
        if (cy < 0 || Math.abs(cy - spawnY) > 3) continue;

        const lx = Math.round(sx + fx * rad - rx * 5.0);
        const lz = Math.round(sz + fz * rad - rz * 5.0);
        const rxPos = Math.round(sx + fx * rad + rx * 5.0);
        const rzPos = Math.round(sz + fz * rad + rz * 5.0);

        const ld2 = (lx - sx) * (lx - sx) + (lz - sz) * (lz - sz);
        const rd2 = (rxPos - sx) * (rxPos - sx) + (rzPos - sz) * (rzPos - sz);
        if (ld2 < 15 * 15 || rd2 < 15 * 15) continue;
        if (
          this.isNearPortalGateway(lx, lz, 4.0 * 4.0) ||
          this.isNearPortalGateway(rxPos, rzPos, 4.0 * 4.0) ||
          this.isNearShrineMonument(lx, lz, 3.6 * 3.6) ||
          this.isNearShrineMonument(rxPos, rzPos, 3.6 * 3.6) ||
          this.isNearRitualBanner(lx, lz, 2.5 * 2.5) ||
          this.isNearRitualBanner(rxPos, rzPos, 2.5 * 2.5) ||
          this.isNearWayfarerStructure(lx, lz, 4.8 * 4.8) ||
          this.isNearWayfarerStructure(rxPos, rzPos, 4.8 * 4.8)
        ) {
          continue;
        }

        const ly = this.sampleGuardianStatueColumn(lx, lz);
        if (ly < 0 || Math.abs(ly - spawnY) > 3) continue;
        const ry = this.sampleGuardianStatueColumn(rxPos, rzPos);
        if (ry < 0 || Math.abs(ry - spawnY) > 3 || Math.abs(ly - ry) > 2) continue;

        const lSurf = w.getBlock(lx, ly, lz);
        const rSurf = w.getBlock(rxPos, ry, rzPos);
        let score = 26 - Math.abs(rad - 20) * 1.4 - Math.abs(ly - ry) * 6.0;
        score -= (Math.abs(ly - spawnY) + Math.abs(ry - spawnY)) * 2.5;
        if (dir % 2 === 0) score += 6;
        if (lSurf === B.stone_bricks || lSurf === B.cobble || lSurf === B.stone || lSurf === B.grass) score += 6;
        if (rSurf === B.stone_bricks || rSurf === B.cobble || rSurf === B.stone || rSurf === B.grass) score += 6;
        score += hash01(lx, ly, lz, this.seed ^ 1423) * 1.2;

        if (score > bestSentScore) {
          bestSentScore = score;
          bestLx = lx; bestLy = ly; bestLz = lz;
          bestRx = rxPos; bestRy = ry; bestRz = rzPos;
          bestOutYaw = ang;
        }
      }
    }
    if (bestLy >= 0 && bestRy >= 0) {
      this.pushGuardianStatueEntry(0, bestLx, bestLy, bestLz, bestOutYaw + 0.3, 1.0);
      this.pushGuardianStatueEntry(1, bestRx, bestRy, bestRz, bestOutYaw - 0.3, 1.0);
    } else {
      this.placeFlankingGuardianStatuePair(
        0, 1, sx, spawnY, sz, 0, 19.0, 5.0, false, 4, sx, sz, spawnExclSq, false, 1.0,
      );
    }

    // 2. Pair of seraph_watcher statues flanking the Sky/Ascension terrace (skyrift_citadel_gate or NE ridge)
    const skyriftGate = this.findPortalGatewayByKind('skyrift_citadel_gate');
    if (skyriftGate) {
      this.placeFlankingGuardianStatuePair(
        2, 3,
        skyriftGate.x - 0.5, skyriftGate.y - 1, skyriftGate.z - 0.5,
        skyriftGate.yaw ?? Math.atan2(sx - skyriftGate.x, sz - skyriftGate.z),
        4.0, 5.4, false, 4, sx, sz, spawnExclSq, false, 1.0,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -44; dz <= -14; dz += 4) {
        for (let dx = 14; dx <= 44; dx += 4) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 24 * 24 || d2 > 48 * 48) continue;
          const wx = sx + dx, wz = sz + dz;
          if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
          const sy = this.sampleGuardianStatueColumn(wx, wz);
          if (sy < 0) continue;
          const score = (sy - spawnY) * 2.5 - Math.abs(Math.sqrt(d2) - 34) * 0.5 + hash01(wx, sy, wz, this.seed ^ 1451) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingGuardianStatuePair(
          2, 3, bestX, bestY, bestZ, Math.atan2(sx - bestX, sz - bestZ),
          1.5, 4.5, false, 4, sx, sz, spawnExclSq, false, 1.0,
        );
      }
    }

    // 3. Pair of basalt_colossus_idol statues flanking the Caldera/Basalt crucible approach (hollow_caldera_gate or crucible_trial_gate)
    const calderaGate =
      this.findPortalGatewayByKind('hollow_caldera_gate') ??
      this.findPortalGatewayByKind('crucible_trial_gate');
    if (calderaGate) {
      this.placeFlankingGuardianStatuePair(
        4, 5,
        calderaGate.x - 0.5, calderaGate.y - 1, calderaGate.z - 0.5,
        calderaGate.yaw ?? Math.atan2(sx - calderaGate.x, sz - calderaGate.z),
        3.8, 5.2, false, 4, sx, sz, spawnExclSq, false, 1.0,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = 14; dz <= 44; dz += 4) {
        for (let dx = -44; dx <= -14; dx += 4) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 24 * 24 || d2 > 48 * 48) continue;
          const wx = sx + dx, wz = sz + dz;
          if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
          const sy = this.sampleGuardianStatueColumn(wx, wz);
          if (sy < 0) continue;
          const surf = w.getBlock(wx, sy, wz);
          let score = -Math.abs(Math.sqrt(d2) - 34) * 0.5 - Math.abs(sy - spawnY) * 0.8 + hash01(wx, sy, wz, this.seed ^ 1483) * 1.5;
          if (surf === B.stone || surf === B.scoria || surf === B.deepstone || surf === B.gravel) score += 12;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingGuardianStatuePair(
          4, 5, bestX, bestY, bestZ, Math.atan2(sx - bestX, sz - bestZ),
          1.5, 4.5, false, 4, sx, sz, spawnExclSq, false, 1.0,
        );
      }
    }

    // 4. Pair of eclipse_owl_totem statues flanking the Nightlord/Void rift threshold (nightlord_void_rift or NW ridge)
    const voidRift = this.findPortalGatewayByKind('nightlord_void_rift');
    if (voidRift) {
      this.placeFlankingGuardianStatuePair(
        6, 7,
        voidRift.x - 0.5, voidRift.y - 1, voidRift.z - 0.5,
        voidRift.yaw ?? Math.atan2(sx - voidRift.x, sz - voidRift.z),
        4.0, 5.4, false, 4, sx, sz, spawnExclSq, false, 1.0,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -46; dz <= -16; dz += 4) {
        for (let dx = -46; dx <= -16; dx += 4) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 26 * 26 || d2 > 48 * 48) continue;
          const wx = sx + dx, wz = sz + dz;
          if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
          const sy = this.sampleGuardianStatueColumn(wx, wz);
          if (sy < 0) continue;
          const score = Math.min(12, Math.max(-6, sy - spawnY)) * 1.2 - Math.abs(Math.sqrt(d2) - 38) * 0.45 + hash01(wx, sy, wz, this.seed ^ 1511) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingGuardianStatuePair(
          6, 7, bestX, bestY, bestZ, Math.atan2(sx - bestX, sz - bestZ),
          1.5, 4.5, false, 4, sx, sz, spawnExclSq, false, 1.0,
        );
      }
    }
  }

  private rebuildHollowGuardianStatues(): void {
    let ax = Math.floor(this.guardianStatueArrivalX);
    let ay = Math.floor(this.guardianStatueArrivalY);
    let az = Math.floor(this.guardianStatueArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    // Pair of basalt_colossus_idol statues flanking the Hollow caldera arrival gateway on solid cavern ground
    const hollowGate = this.findPortalGatewayByKind('hollow_caldera_gate');
    if (hollowGate) {
      this.placeFlankingGuardianStatuePair(
        8, 9,
        hollowGate.x - 0.5, hollowGate.y - 1, hollowGate.z - 0.5,
        hollowGate.yaw ?? Math.atan2(ax - hollowGate.x, az - hollowGate.z),
        3.6, 5.0, true, 31, ax, az, 6 * 6, false, 1.0,
      );
      return;
    }

    let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
    for (let dz = -24; dz <= 24; dz += 2) {
      for (let dx = -24; dx <= 24; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 24 * 24) continue;
        const wx = ax + dx, wz = az + dz;
        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 0) continue;
        const dist = Math.sqrt(d2);
        const score = 28 - Math.abs(dist - 17) * 1.6 - Math.abs(sy - ay) * 2.2 + hash01(wx, sy, wz, this.seed ^ 1543) * 1.5;
        if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
      }
    }
    if (bestY >= 0) {
      this.placeFlankingGuardianStatuePair(
        8, 9, bestX, bestY, bestZ, Math.atan2(ax - bestX, az - bestZ),
        1.5, 4.4, true, 31, ax, az, 6 * 6, false, 1.0,
      );
    }
  }

  private rebuildSkyGuardianStatues(px: number, pz: number): void {
    let ax = Math.floor(this.guardianStatueArrivalX);
    let az = Math.floor(this.guardianStatueArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 12 * 12;

    // 1. Pair of seraph_watcher statues flanking the Sky/Ascension terrace / skyrift_citadel_gate
    let pair1X = NaN;
    let pair1Z = NaN;
    const skyGate = this.findPortalGatewayByKind('skyrift_citadel_gate');
    if (skyGate) {
      pair1X = skyGate.x;
      pair1Z = skyGate.z;
      this.placeFlankingGuardianStatuePair(
        10, 11,
        skyGate.x - 0.5, skyGate.y - 1, skyGate.z - 0.5,
        skyGate.yaw ?? Math.atan2(cx - skyGate.x, cz - skyGate.z),
        3.8, 5.2, false, 24, ax, az, padExclSq, true, 1.0,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -30; dz <= 30; dz += 2) {
        for (let dx = -30; dx <= 30; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 16 * 16 || d2 > 30 * 30) continue;
          const wx = cx + dx, wz = cz + dz;
          const adx = wx - ax, adz = wz - az;
          if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
          if (this.isNearWayfarerStructure(wx, wz, 6 * 6)) continue;
          const sy = this.sampleGuardianStatueColumn(wx, wz);
          if (sy < 24) continue;
          const dist = Math.sqrt(d2);
          const score = 32 - Math.abs(dist - 22) * 1.4 + hash01(wx, sy, wz, this.seed ^ 1571) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        pair1X = bestX + 0.5;
        pair1Z = bestZ + 0.5;
        this.placeFlankingGuardianStatuePair(
          10, 11, bestX, bestY, bestZ, Math.atan2(cx - bestX, cz - bestZ),
          1.5, 4.4, false, 24, ax, az, padExclSq, true, 1.0,
        );
      }
    }

    // 2. Pair of eclipse_owl_totem statues flanking the Sky Nightlord/Void rift threshold
    const skyVoid = this.findPortalGatewayByKind('nightlord_void_rift');
    if (skyVoid) {
      this.placeFlankingGuardianStatuePair(
        12, 13,
        skyVoid.x - 0.5, skyVoid.y - 1, skyVoid.z - 0.5,
        skyVoid.yaw ?? Math.atan2(cx - skyVoid.x, cz - skyVoid.z),
        3.8, 5.2, false, 24, ax, az, padExclSq, true, 1.0,
      );
    } else {
      let bestX = 0, bestY = -1, bestZ = 0, bestScore = -1e9;
      for (let dz = -30; dz <= 30; dz += 2) {
        for (let dx = -30; dx <= 30; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 16 * 16 || d2 > 30 * 30) continue;
          const wx = cx + dx, wz = cz + dz;
          const adx = wx - ax, adz = wz - az;
          if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
          if (Number.isFinite(pair1X)) {
            const pdx = wx - pair1X, pdz = wz - pair1Z;
            if (pdx * pdx + pdz * pdz < 14 * 14) continue;
          }
          if (this.isNearWayfarerStructure(wx, wz, 6 * 6)) continue;
          const sy = this.sampleGuardianStatueColumn(wx, wz);
          if (sy < 24) continue;
          const dist = Math.sqrt(d2);
          const score = 32 - Math.abs(dist - 22) * 1.4 + hash01(wx, sy, wz, this.seed ^ 1597) * 1.5;
          if (score > bestScore) { bestScore = score; bestX = wx; bestY = sy; bestZ = wz; }
        }
      }
      if (bestY >= 0) {
        this.placeFlankingGuardianStatuePair(
          12, 13, bestX, bestY, bestZ, Math.atan2(cx - bestX, cz - bestZ),
          1.5, 4.4, false, 24, ax, az, padExclSq, true, 1.0,
        );
      }
    }
  }

  private resetAwakeningOrbSync(ax: number, ay: number, az: number): void {
    this.awakeningOrbWorldEntries.length = 0;
    this.awakeningOrbEntries.length = 0;
    for (let i = 0; i < this.awakeningOrbBonusPool.length; i++) {
      this.awakeningOrbBonusPool[i].active = false;
      this.awakeningOrbBonusPool[i].age = 0;
    }
    this.awakeningOrbBonusCursor.fill(0);
    this.awakeningOrbSyncT = 0;
    this.awakeningOrbLastX = NaN;
    this.awakeningOrbLastZ = NaN;
    this.awakeningOrbLastDim = -1;
    this.awakeningOrbLastGateCount = -1;
    this.awakeningOrbLastShrineCount = -1;
    this.awakeningOrbArrivalX = ax;
    this.awakeningOrbArrivalY = ay;
    this.awakeningOrbArrivalZ = az;
    this.awakeningOrbDirty = false;
  }

  private awakeningOrbKindIndex(kind: AwakeningOrbKind): number {
    switch (kind) {
      case 'vitality_ember_orb': return 0;
      case 'stamina_gale_orb': return 1;
      case 'posture_gold_orb': return 2;
      case 'nightlord_soul_shard': return 3;
    }
  }

  /**
   * Spawns a pooled bonus Awakening Orb grounded cleanly at `(x, gy, z)` for boss defeats,
   * fallen elites, trial triumphs, and awakening milestones — strictly bounded to 2 bonus slots
   * per kind (total <= 5 per kind / <= 20 across the 24-slot zero-allocation pool).
   */
  private spawnBonusAwakeningOrb(
    kind: AwakeningOrbKind,
    x: number,
    y: number,
    z: number,
    scale = 1.05,
    ttl = AWAKENING_ORB_BONUS_TTL,
  ): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const kIdx = this.awakeningOrbKindIndex(kind);
    const base = kIdx * 2;
    let slot = this.awakeningOrbBonusPool[base];
    if (slot.active) {
      const alt = this.awakeningOrbBonusPool[base + 1];
      if (!alt.active) {
        slot = alt;
      } else {
        const pick = this.awakeningOrbBonusCursor[kIdx] & 1;
        this.awakeningOrbBonusCursor[kIdx] = pick ^ 1;
        slot = this.awakeningOrbBonusPool[base + pick];
      }
    }
    const gy = floorNear(this.world, x, z, y);
    slot.active = true;
    slot.dim = this.dim;
    slot.x = x;
    slot.y = Number.isFinite(gy) ? gy : y;
    slot.z = z;
    slot.scale = scale;
    slot.age = 0;
    slot.ttl = ttl;
    slot.entry.x = slot.x;
    slot.entry.y = slot.y;
    slot.entry.z = slot.z;
    slot.entry.scale = slot.scale;
    this.awakeningOrbDirty = true;
  }

  private spawnBossDefeatAwakeningOrbs(bossKey: string, x: number, gy: number, z: number): void {
    const isVoid = VOID_BOSS_KEYS.has(bossKey);
    const r = 1.75;
    this.spawnBonusAwakeningOrb('nightlord_soul_shard', x, gy, z, isVoid ? 1.25 : 1.15);
    this.spawnBonusAwakeningOrb('posture_gold_orb', x + r, gy, z + 0.65, 1.1);
    const thirdKind: AwakeningOrbKind = isVoid ? 'stamina_gale_orb' : 'vitality_ember_orb';
    this.spawnBonusAwakeningOrb(thirdKind, x - r, gy, z - 0.65, 1.08);
  }

  private sampleAwakeningOrbColumn(wx: number, wz: number): number {
    const w = this.world;
    const ty = w.topY(wx, wz);
    if (ty < 4 || ty >= 248) return -1;
    let sy = ty;
    for (let step = 0; step < 3 && sy > 2; step++) {
      const id = w.getBlock(wx, sy, wz);
      if (T_SOLID[id] || T_LIQUID[id]) break;
      sy--;
    }
    const surf = w.getBlock(wx, sy, wz);
    if (
      !T_SOLID[surf] ||
      !T_OPAQUE[surf] ||
      T_LIQUID[surf] ||
      T_SWAY[surf] ||
      PORTAL_GATEWAY_GROUND_SKIP.has(surf) ||
      RITUAL_BANNER_DOOR_IDS.has(surf)
    ) {
      return -1;
    }
    for (let dy = 1; dy <= 3; dy++) {
      const above = w.getBlock(wx, sy + dy, wz);
      if (T_SOLID[above] || T_LIQUID[above] || RITUAL_BANNER_DOOR_IDS.has(above)) return -1;
    }
    if (this.hasAdjacentDoor(wx, sy, wz)) return -1;
    return sy;
  }

  private sampleHollowAwakeningOrbColumn(wx: number, wz: number, refY: number): number {
    const w = this.world;
    if (w.topY(wx, wz) <= 0) return -1;
    const baseY = clamp(Math.round(refY), 31, 168);
    for (let d = 0; d <= 16; d++) {
      for (let s = 0; s < (d === 0 ? 1 : 2); s++) {
        const sy = s === 0 ? baseY + d : baseY - d;
        if (sy < 31 || sy > 168) continue;
        const surf = w.getBlock(wx, sy, wz);
        if (
          !T_SOLID[surf] ||
          !T_OPAQUE[surf] ||
          T_LIQUID[surf] ||
          T_SWAY[surf] ||
          surf === B.bedrock ||
          PORTAL_GATEWAY_GROUND_SKIP.has(surf) ||
          RITUAL_BANNER_DOOR_IDS.has(surf)
        ) {
          continue;
        }
        let clear = true;
        for (let dy = 1; dy <= 3; dy++) {
          const above = w.getBlock(wx, sy + dy, wz);
          if (T_SOLID[above] || T_LIQUID[above] || RITUAL_BANNER_DOOR_IDS.has(above)) {
            clear = false;
            break;
          }
        }
        if (clear && !this.hasAdjacentDoor(wx, sy, wz)) return sy;
      }
    }
    return -1;
  }

  private isNearWorldAwakeningOrb(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.awakeningOrbWorldEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private findShrineMonumentByKind(kind: ShrineMonumentKind): ShrineMonumentEntry | null {
    const list = this.shrineMonumentEntries;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind === kind) return list[i];
    }
    return null;
  }

  private placeGroundedAwakeningOrb(
    slotIdx: number,
    tx: number,
    tyRef: number,
    tz: number,
    hollow: boolean,
    minY: number,
    exclX: number,
    exclZ: number,
    exclMinSq: number,
    skyPadZero: boolean,
    scale = 1.0,
  ): void {
    const maxElevDelta = hollow ? 4 : 5;
    let bestX = 0;
    let bestY = -1;
    let bestZ = 0;
    let bestScore = -1e9;

    for (let i = 0; i < RITUAL_BANNER_SPIRAL_X.length; i++) {
      const ox = RITUAL_BANNER_SPIRAL_X[i];
      const oz = RITUAL_BANNER_SPIRAL_Z[i];
      const wx = tx + ox;
      const wz = tz + oz;

      if (exclMinSq > 0) {
        const edx = wx - exclX;
        const edz = wz - exclZ;
        if (edx * edx + edz * edz < exclMinSq) continue;
      }
      if (skyPadZero && wx * wx + wz * wz < 10 * 10) continue;
      if (this.isNearWorldAwakeningOrb(wx, wz, 3.0 * 3.0)) continue;
      if (this.isNearGuardianStatue(wx, wz, 2.5 * 2.5)) continue;
      if (this.isNearPortalGateway(wx, wz, 2.8 * 2.8)) continue;
      if (this.isNearShrineMonument(wx, wz, 2.6 * 2.6)) continue;
      if (this.isNearRitualBanner(wx, wz, 2.0 * 2.0)) continue;
      if (this.isNearWayfarerStructure(wx, wz, 3.2 * 3.2)) continue;

      const sy = hollow
        ? this.sampleHollowAwakeningOrbColumn(wx, wz, tyRef)
        : this.sampleAwakeningOrbColumn(wx, wz);
      if (sy < minY) continue;
      const dy = Math.abs(sy - tyRef);
      if (dy > maxElevDelta) continue;

      const score = -(ox * ox + oz * oz) * 2.0 - dy * 2.8;
      if (score > bestScore) {
        bestScore = score;
        bestX = wx;
        bestY = sy;
        bestZ = wz;
      }
    }

    if (bestY >= 0) {
      const slot = this.awakeningOrbWorldPool[slotIdx];
      slot.x = bestX + 0.5;
      slot.y = bestY + 1;
      slot.z = bestZ + 0.5;
      slot.scale = scale;
      this.awakeningOrbWorldEntries.push(slot);
    }
  }

  private composeAwakeningOrbEntries(): void {
    this.awakeningOrbEntries.length = 0;
    for (let i = 0; i < this.awakeningOrbWorldEntries.length; i++) {
      this.awakeningOrbEntries.push(this.awakeningOrbWorldEntries[i]);
    }
    for (let i = 0; i < this.awakeningOrbBonusPool.length; i++) {
      const b = this.awakeningOrbBonusPool[i];
      if (b.active && b.dim === this.dim) {
        this.awakeningOrbEntries.push(b.entry);
      }
    }
  }

  /**
   * Zero-allocation deterministic & dynamic Awakening Orbs placement + live hero magnetic pull
   * and spin-up reactivity every frame.
   */
  private updateAwakeningOrbs(vdt: number, px: number, py: number, pz: number): void {
    this.awakeningOrbs.setHeroPosition(px, py + 1.0, pz, AWAKENING_ORB_PICKUP_RANGE);

    // Step active bonus orbs (expiry + absorption sparkle when hero walks into a mature bonus orb)
    if (vdt > 0) {
      for (let i = 0; i < this.awakeningOrbBonusPool.length; i++) {
        const b = this.awakeningOrbBonusPool[i];
        if (!b.active) continue;
        if (b.dim !== this.dim) {
          b.active = false;
          this.awakeningOrbDirty = true;
          continue;
        }
        b.age += vdt;
        const bdx = px - b.x;
        const bdy = py - b.y;
        const bdz = pz - b.z;
        const absorbed = b.age >= 1.6 && bdx * bdx + bdz * bdz <= 1.15 * 1.15 && Math.abs(bdy) <= 2.2;
        if (absorbed || b.age >= b.ttl) {
          if (absorbed) {
            const pCol = AWAKENING_ORB_PARTICLE_COLOR[b.kind];
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2;
              this.particles.spawn(
                b.x + Math.cos(a) * 0.25,
                b.y + 0.85,
                b.z + Math.sin(a) * 0.25,
                Math.cos(a) * 1.8,
                1.2 + Math.random() * 1.4,
                Math.sin(a) * 1.8,
                0.45,
                0.1,
                pCol,
                0.95,
                2,
              );
            }
          }
          b.active = false;
          this.awakeningOrbDirty = true;
        }
      }
    }

    this.awakeningOrbSyncT -= vdt;
    const dx = px - this.awakeningOrbLastX;
    const dz = pz - this.awakeningOrbLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= AWAKENING_ORB_MOVE_SQ;
    const dimChanged = this.awakeningOrbLastDim !== this.dim;
    const anchorsChanged =
      this.portalGatewayEntries.length !== this.awakeningOrbLastGateCount ||
      this.shrineMonumentEntries.length !== this.awakeningOrbLastShrineCount;

    const needsWorldRebuild = dimChanged || moved || anchorsChanged || this.awakeningOrbSyncT <= 0;
    if (!needsWorldRebuild && !this.awakeningOrbDirty) {
      const vis = this.isWorldPropPoolVisible(this.awakeningOrbEntries);
      this.awakeningOrbs.group.visible = vis;
      if (vis) this.awakeningOrbs.update(vdt, this.time);
      return;
    }

    if (needsWorldRebuild) {
      this.awakeningOrbSyncT = AWAKENING_ORB_SYNC_INTERVAL;
      this.awakeningOrbLastX = px;
      this.awakeningOrbLastZ = pz;
      this.awakeningOrbLastDim = this.dim;
      this.awakeningOrbLastGateCount = this.portalGatewayEntries.length;
      this.awakeningOrbLastShrineCount = this.shrineMonumentEntries.length;

      this.awakeningOrbWorldEntries.length = 0;
      if (this.dim === 0) {
        this.rebuildOverworldAwakeningOrbs();
      } else if (this.dim === 1) {
        this.rebuildHollowAwakeningOrbs();
      } else if (this.dim === 2) {
        this.rebuildSkyAwakeningOrbs(px, pz);
      }
    }

    this.awakeningOrbDirty = false;
    this.composeAwakeningOrbEntries();
    if (this.awakeningOrbEntries.length > 0 || this.awakeningOrbs.activeCount() > 0) {
      this.awakeningOrbs.syncOrbs(this.awakeningOrbEntries, vdt, this.time);
    }
    this.awakeningOrbs.group.visible = this.isWorldPropPoolVisible(this.awakeningOrbEntries);
  }

  private rebuildOverworldAwakeningOrbs(): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);
    const spawnExclSq = 9 * 9;

    // 1. Sanctuary training terrace / courtyard ring (4 orbs, all 4 kinds)
    this.placeGroundedAwakeningOrb(0, sx + 11, spawnY, sz + 10, false, 4, sx, sz, spawnExclSq, false, 1.0);
    this.placeGroundedAwakeningOrb(1, sx + 11, spawnY, sz - 10, false, 4, sx, sz, spawnExclSq, false, 1.0);
    this.placeGroundedAwakeningOrb(2, sx - 11, spawnY, sz + 10, false, 4, sx, sz, spawnExclSq, false, 1.0);
    this.placeGroundedAwakeningOrb(3, sx - 11, spawnY, sz - 10, false, 4, sx, sz, spawnExclSq, false, 1.0);

    // 2. Elemental Wayshrine resonance orbs (4 orbs, 1 fronting each Overworld wayshrine)
    const shSun = this.findShrineMonumentByKind('shrine_sunfire');
    if (shSun) {
      const yw = shSun.yaw ?? Math.atan2(sx - shSun.x, sz - shSun.z);
      this.placeGroundedAwakeningOrb(
        4, Math.round(shSun.x - 0.5 + Math.sin(yw) * 3.8), Math.round(shSun.y - 1), Math.round(shSun.z - 0.5 + Math.cos(yw) * 3.8),
        false, 4, sx, sz, spawnExclSq, false, 1.05,
      );
    }
    const shTide = this.findShrineMonumentByKind('shrine_tideglass');
    if (shTide) {
      const yw = shTide.yaw ?? Math.atan2(sx - shTide.x, sz - shTide.z);
      this.placeGroundedAwakeningOrb(
        5, Math.round(shTide.x - 0.5 + Math.sin(yw) * 3.8), Math.round(shTide.y - 1), Math.round(shTide.z - 0.5 + Math.cos(yw) * 3.8),
        false, 4, sx, sz, spawnExclSq, false, 1.05,
      );
    }
    const shGale = this.findShrineMonumentByKind('shrine_gale');
    if (shGale) {
      const yw = shGale.yaw ?? Math.atan2(sx - shGale.x, sz - shGale.z);
      this.placeGroundedAwakeningOrb(
        6, Math.round(shGale.x - 0.5 + Math.sin(yw) * 3.8), Math.round(shGale.y - 1), Math.round(shGale.z - 0.5 + Math.cos(yw) * 3.8),
        false, 4, sx, sz, spawnExclSq, false, 1.05,
      );
    }
    const shStar = this.findShrineMonumentByKind('shrine_starfall');
    if (shStar) {
      const yw = shStar.yaw ?? Math.atan2(sx - shStar.x, sz - shStar.z);
      this.placeGroundedAwakeningOrb(
        7, Math.round(shStar.x - 0.5 + Math.sin(yw) * 3.8), Math.round(shStar.y - 1), Math.round(shStar.z - 0.5 + Math.cos(yw) * 3.8),
        false, 4, sx, sz, spawnExclSq, false, 1.05,
      );
    }

    // 3. Boss / Domain Portal Arena threshold orbs (4 orbs, 1 along each domain gateway approach)
    const gHollow = this.findPortalGatewayByKind('hollow_caldera_gate');
    if (gHollow) {
      const yw = gHollow.yaw ?? Math.atan2(sx - gHollow.x, sz - gHollow.z);
      this.placeGroundedAwakeningOrb(
        8, Math.round(gHollow.x - 0.5 + Math.sin(yw) * 4.5), Math.round(gHollow.y - 1), Math.round(gHollow.z - 0.5 + Math.cos(yw) * 4.5),
        false, 4, sx, sz, spawnExclSq, false, 1.08,
      );
    }
    const gSky = this.findPortalGatewayByKind('skyrift_citadel_gate');
    if (gSky) {
      const yw = gSky.yaw ?? Math.atan2(sx - gSky.x, sz - gSky.z);
      this.placeGroundedAwakeningOrb(
        9, Math.round(gSky.x - 0.5 + Math.sin(yw) * 4.5), Math.round(gSky.y - 1), Math.round(gSky.z - 0.5 + Math.cos(yw) * 4.5),
        false, 4, sx, sz, spawnExclSq, false, 1.08,
      );
    }
    const gCrucible = this.findPortalGatewayByKind('crucible_trial_gate');
    if (gCrucible) {
      const yw = gCrucible.yaw ?? Math.atan2(sx - gCrucible.x, sz - gCrucible.z);
      this.placeGroundedAwakeningOrb(
        10, Math.round(gCrucible.x - 0.5 + Math.sin(yw) * 4.5), Math.round(gCrucible.y - 1), Math.round(gCrucible.z - 0.5 + Math.cos(yw) * 4.5),
        false, 4, sx, sz, spawnExclSq, false, 1.08,
      );
    }
    const gVoid = this.findPortalGatewayByKind('nightlord_void_rift');
    if (gVoid) {
      const yw = gVoid.yaw ?? Math.atan2(sx - gVoid.x, sz - gVoid.z);
      this.placeGroundedAwakeningOrb(
        11, Math.round(gVoid.x - 0.5 + Math.sin(yw) * 4.5), Math.round(gVoid.y - 1), Math.round(gVoid.z - 0.5 + Math.cos(yw) * 4.5),
        false, 4, sx, sz, spawnExclSq, false, 1.12,
      );
    }
  }

  private rebuildHollowAwakeningOrbs(): void {
    let ax = Math.floor(this.awakeningOrbArrivalX);
    let ay = Math.floor(this.awakeningOrbArrivalY);
    let az = Math.floor(this.awakeningOrbArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const hollowGate = this.findPortalGatewayByKind('hollow_caldera_gate');
    const gx = hollowGate ? Math.round(hollowGate.x - 0.5) : ax + 12;
    const gy = hollowGate ? Math.round(hollowGate.y - 1) : ay;
    const gz = hollowGate ? Math.round(hollowGate.z - 0.5) : az;
    const gyaw = hollowGate ? (hollowGate.yaw ?? Math.atan2(ax - hollowGate.x, az - hollowGate.z)) : 0;

    // 4 Hollow orbs (all 4 kinds) grounded around the caldera gateway & arrival arena
    this.placeGroundedAwakeningOrb(
      12, Math.round(gx + Math.sin(gyaw) * 4.2), gy, Math.round(gz + Math.cos(gyaw) * 4.2),
      true, 31, ax, az, 5 * 5, false, 1.08,
    );
    this.placeGroundedAwakeningOrb(13, ax + 9, ay, az + 8, true, 31, ax, az, 5 * 5, false, 1.0);
    this.placeGroundedAwakeningOrb(14, ax - 9, ay, az + 8, true, 31, ax, az, 5 * 5, false, 1.0);
    this.placeGroundedAwakeningOrb(15, ax, ay, az - 10, true, 31, ax, az, 5 * 5, false, 1.1);
  }

  private rebuildSkyAwakeningOrbs(px: number, pz: number): void {
    let ax = Math.floor(this.awakeningOrbArrivalX);
    let az = Math.floor(this.awakeningOrbArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 10 * 10;
    const refTop = this.world.topY(cx, cz);
    const refY = refTop >= 24 ? refTop : Math.max(24, Math.floor(this.player.y));

    // Sky terrace orbs + Sky shrine & rift orbs (all 4 kinds)
    this.placeGroundedAwakeningOrb(16, cx + 14, refY, cz + 12, false, 24, ax, az, padExclSq, true, 1.02);
    const skyGate = this.findPortalGatewayByKind('skyrift_citadel_gate');
    if (skyGate) {
      const yw = skyGate.yaw ?? Math.atan2(cx - skyGate.x, cz - skyGate.z);
      this.placeGroundedAwakeningOrb(
        17, Math.round(skyGate.x - 0.5 + Math.sin(yw) * 4.2), Math.round(skyGate.y - 1), Math.round(skyGate.z - 0.5 + Math.cos(yw) * 4.2),
        false, 24, ax, az, padExclSq, true, 1.08,
      );
    } else {
      this.placeGroundedAwakeningOrb(17, cx + 14, refY, cz - 12, false, 24, ax, az, padExclSq, true, 1.05);
    }

    const skyShGale = this.findShrineMonumentByKind('shrine_gale');
    if (skyShGale) {
      const yw = skyShGale.yaw ?? Math.atan2(cx - skyShGale.x, cz - skyShGale.z);
      this.placeGroundedAwakeningOrb(
        18, Math.round(skyShGale.x - 0.5 + Math.sin(yw) * 3.6), Math.round(skyShGale.y - 1), Math.round(skyShGale.z - 0.5 + Math.cos(yw) * 3.6),
        false, 24, ax, az, padExclSq, true, 1.06,
      );
    } else {
      this.placeGroundedAwakeningOrb(18, cx - 14, refY, cz + 12, false, 24, ax, az, padExclSq, true, 1.04);
    }

    const skyVoid = this.findPortalGatewayByKind('nightlord_void_rift');
    if (skyVoid) {
      const yw = skyVoid.yaw ?? Math.atan2(cx - skyVoid.x, cz - skyVoid.z);
      this.placeGroundedAwakeningOrb(
        19, Math.round(skyVoid.x - 0.5 + Math.sin(yw) * 4.2), Math.round(skyVoid.y - 1), Math.round(skyVoid.z - 0.5 + Math.cos(yw) * 4.2),
        false, 24, ax, az, padExclSq, true, 1.12,
      );
    } else {
      this.placeGroundedAwakeningOrb(19, cx - 14, refY, cz - 12, false, 24, ax, az, padExclSq, true, 1.1);
    }

    const skyShStar = this.findShrineMonumentByKind('shrine_starfall');
    if (skyShStar) {
      const yw = skyShStar.yaw ?? Math.atan2(cx - skyShStar.x, cz - skyShStar.z);
      this.placeGroundedAwakeningOrb(
        20, Math.round(skyShStar.x - 0.5 + Math.sin(yw) * 3.6), Math.round(skyShStar.y - 1), Math.round(skyShStar.z - 0.5 + Math.cos(yw) * 3.6),
        false, 24, ax, az, padExclSq, true, 1.05,
      );
    }
    this.placeGroundedAwakeningOrb(21, cx, refY, cz + 16, false, 24, ax, az, padExclSq, true, 1.02);
  }

  // ---- EchoResonanceVfxView (Sculpted Spirit-Echo Summon VFX) -------------------------------------

  private resetEchoResonanceState(): void {
    this.lastEchoResonanceAt.solar_flare_echo = -1e9;
    this.lastEchoResonanceAt.frost_valkyrie_echo = -1e9;
    this.lastEchoResonanceAt.tempest_drake_echo = -1e9;
    this.lastEchoResonanceAt.nightlord_reaper_echo = -1e9;
  }

  private resolveEchoCompanionResonanceKind(echoKey: string | null | undefined): EchoResonanceKind {
    switch (echoKey) {
      case 'storm_owl_echo': return 'tempest_drake_echo';
      case 'spore_sprite_echo': return 'frost_valkyrie_echo';
      case 'cleft_moon_echo': return 'nightlord_reaper_echo';
      case 'wisp_lantern_echo':
      case 'prism_seraph_echo':
        return 'solar_flare_echo';
      default:
        return this.resolvePlayerEchoResonanceKind('solar_flare_echo');
    }
  }

  private resolveCastElementEchoKind(castEl: CastAuraElement): EchoResonanceKind {
    if (castEl === 'frost') return 'frost_valkyrie_echo';
    if (castEl === 'lightning') return 'tempest_drake_echo';
    if (castEl === 'void') return 'nightlord_reaper_echo';
    return 'solar_flare_echo';
  }

  private resolveSpellCircleEchoKind(scKind: SpellCircleKind): EchoResonanceKind {
    if (scKind === 'frost_domain') return 'frost_valkyrie_echo';
    if (scKind === 'storm_conduit') return 'tempest_drake_echo';
    if (scKind === 'eclipse_rift_seal') return 'nightlord_reaper_echo';
    return 'solar_flare_echo';
  }

  private resolveBossEchoResonanceKind(bossKey?: string): EchoResonanceKind {
    switch (bossKey) {
      case 'b_glacies': case 'b_warden': case 'b_sporemother':
        return 'frost_valkyrie_echo';
      case 'b_tempest': case 'b_regent': case 'b_seraph': case 'b_harrier':
        return 'tempest_drake_echo';
      case 'b_void': case 'b_eclipse': case 'b_abyssal': case 'b_hart':
        return 'nightlord_reaper_echo';
      default:
        return 'solar_flare_echo';
    }
  }

  private resolvePlayerEchoResonanceKind(fallback: EchoResonanceKind): EchoResonanceKind {
    const heldKey = this.inv.held()?.k ?? '';
    const wInf = this.resolveWeaponInfusionKind(heldKey);
    if (wInf === 'ember_edge') return 'solar_flare_echo';
    if (wInf === 'frost_rime') return 'frost_valkyrie_echo';
    if (wInf === 'storm_arc') return 'tempest_drake_echo';
    if (wInf === 'void_eclipse') return 'nightlord_reaper_echo';
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf === 'ember_edge') return 'solar_flare_echo';
      if (sInf === 'frost_rime') return 'frost_valkyrie_echo';
      if (sInf === 'storm_arc') return 'tempest_drake_echo';
      if (sInf === 'void_eclipse') return 'nightlord_reaper_echo';
    }
    if (this.echoView.activeEcho) {
      switch (this.echoView.activeEcho) {
        case 'storm_owl_echo': return 'tempest_drake_echo';
        case 'spore_sprite_echo': return 'frost_valkyrie_echo';
        case 'cleft_moon_echo': return 'nightlord_reaper_echo';
        case 'wisp_lantern_echo':
        case 'prism_seraph_echo':
          return 'solar_flare_echo';
      }
    }
    return fallback;
  }

  private triggerEchoResonance(
    kind: EchoResonanceKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale = 1.0,
    duration = 2.6,
    colorHex?: number,
    grounded = false,
    cooldown = 0.85,
  ): void {
    if (!this.ready) return;
    if (this.time - this.lastEchoResonanceAt[kind] < cooldown) return;
    this.lastEchoResonanceAt[kind] = this.time;
    const gy = grounded ? y : floorNear(this.world, x, z, y);
    const opts = this.echoSpawnOpts;
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.scale = clamp(scale, 0.45, 2.5);
    opts.duration = clamp(duration, 0.8, 6.0);
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    this.echoResonance.spawnEcho(kind, x, gy, z, opts);
  }

  // ---- ImpactCraterVfxView (Sculpted 3D Elemental Impact Craters & Ground-Shatter VFX) ------------

  private resetImpactCraterState(): void {
    this.lastImpactCraterAt.molten_caldera_slam = -1e9;
    this.lastImpactCraterAt.glacial_shatter_burst = -1e9;
    this.lastImpactCraterAt.tempest_thunder_crater = -1e9;
    this.lastImpactCraterAt.nightlord_void_fissure = -1e9;
  }

  private resolveCastElementCraterKind(castEl: CastAuraElement): ImpactCraterKind {
    if (castEl === 'frost') return 'glacial_shatter_burst';
    if (castEl === 'lightning') return 'tempest_thunder_crater';
    if (castEl === 'void') return 'nightlord_void_fissure';
    return 'molten_caldera_slam';
  }

  private resolveInfusionCraterKind(inf: WeaponInfusionKind): ImpactCraterKind {
    if (inf === 'frost_rime') return 'glacial_shatter_burst';
    if (inf === 'storm_arc') return 'tempest_thunder_crater';
    if (inf === 'void_eclipse') return 'nightlord_void_fissure';
    return 'molten_caldera_slam';
  }

  private resolveBossCraterKind(bossKey?: string): ImpactCraterKind {
    switch (bossKey) {
      case 'b_glacies': case 'b_warden': case 'b_sporemother':
        return 'glacial_shatter_burst';
      case 'b_tempest': case 'b_regent': case 'b_seraph': case 'b_harrier': case 'b_luminarch':
        return 'tempest_thunder_crater';
      case 'b_void': case 'b_eclipse': case 'b_abyssal': case 'b_hart':
        return 'nightlord_void_fissure';
      default:
        return 'molten_caldera_slam';
    }
  }

  private resolvePlayerCraterKind(fallback: ImpactCraterKind): ImpactCraterKind {
    const heldKey = this.inv.held()?.k ?? '';
    const wInf = this.resolveWeaponInfusionKind(heldKey);
    if (wInf) return this.resolveInfusionCraterKind(wInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionCraterKind(sInf);
    }
    return fallback;
  }

  private resolveSlamCraterKind(): ImpactCraterKind {
    if (this.voidView.active || this.moonswordView.active) return 'nightlord_void_fissure';
    if (this.frostView.active) return 'glacial_shatter_burst';
    if (this.tempestView.active) return 'tempest_thunder_crater';
    if (this.solarView.active) return 'molten_caldera_slam';
    const boss = this.ents.boss();
    if (boss) return this.resolveBossCraterKind(boss.def.key);
    return this.resolvePlayerCraterKind('molten_caldera_slam');
  }

  private triggerImpactCrater(
    kind: ImpactCraterKind,
    x: number,
    y: number,
    z: number,
    radius = 2.2,
    yaw = 0,
    duration = 3.2,
    colorHex?: number,
    grounded = false,
    cooldown = 0.45,
  ): void {
    if (!this.ready) return;
    if (this.time - this.lastImpactCraterAt[kind] < cooldown) return;
    this.lastImpactCraterAt[kind] = this.time;
    const gy = grounded ? y : floorNear(this.world, x, z, y);
    const opts = this.impactCraterOpts;
    opts.radius = clamp(radius, 0.8, 5.2);
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.duration = clamp(duration, 1.2, 6.0);
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    this.impactCraters.spawnCrater(kind, x, gy, z, opts);
  }

  // ---- OrbitalBeamVfxView (Sculpted 4-Stage Orbital Sky-Beams & Judgment Pillar Strikes) ---------

  private resetOrbitalBeamState(): void {
    this.lastOrbitalBeamAt.solar_judgment_pillar = -1e9;
    this.lastOrbitalBeamAt.glacial_lance_barrage = -1e9;
    this.lastOrbitalBeamAt.tempest_sky_smite = -1e9;
    this.lastOrbitalBeamAt.nightlord_eclipse_beam = -1e9;
  }

  private resolveBossOrbitalBeamKind(bossKey?: string): OrbitalBeamKind {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
        return 'solar_judgment_pillar';
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_lance_barrage';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_sky_smite';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_beam';
      default:
        return 'solar_judgment_pillar';
    }
  }

  private resolveCastElementOrbitalBeamKind(castEl: CastAuraElement): OrbitalBeamKind {
    if (castEl === 'frost') return 'glacial_lance_barrage';
    if (castEl === 'lightning') return 'tempest_sky_smite';
    if (castEl === 'void') return 'nightlord_eclipse_beam';
    return 'solar_judgment_pillar';
  }

  private resolveInfusionOrbitalBeamKind(inf: WeaponInfusionKind): OrbitalBeamKind {
    if (inf === 'frost_rime') return 'glacial_lance_barrage';
    if (inf === 'storm_arc') return 'tempest_sky_smite';
    if (inf === 'void_eclipse') return 'nightlord_eclipse_beam';
    return 'solar_judgment_pillar';
  }

  private resolvePlayerOrbitalBeamKind(fallback: OrbitalBeamKind): OrbitalBeamKind {
    const heldKey = this.inv.held()?.k ?? '';
    const wInf = this.resolveWeaponInfusionKind(heldKey);
    if (wInf) return this.resolveInfusionOrbitalBeamKind(wInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionOrbitalBeamKind(sInf);
    }
    return fallback;
  }

  private resolveSkillOrbitalBeamKind(skillKey: string): OrbitalBeamKind | null {
    switch (skillKey) {
      case 'solar_pillar':
      case 'iron_meteor':
      case 'volcanic_spire':
      case 'crimson_blossom':
        return 'solar_judgment_pillar';
      case 'glacial_lance':
      case 'frost_ring':
      case 'star_chorus':
      case 'prism_beam':
        return 'glacial_lance_barrage';
      case 'sky_breaker':
      case 'tempest_spear':
      case 'jade_tempest':
      case 'comet_barrage':
        return 'tempest_sky_smite';
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'void_rift_cut':
      case 'gravity_well':
      case 'astral_well':
        return 'nightlord_eclipse_beam';
      default:
        return null;
    }
  }

  private triggerOrbitalBeam(
    kind: OrbitalBeamKind,
    x: number,
    y: number,
    z: number,
    radius = 1.6,
    height = 7.8,
    duration = 3.1,
    yaw = 0,
    colorHex?: number,
    grounded = false,
    cooldown = 0.4,
    initialProgress = 0,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastOrbitalBeamAt[kind] < cooldown) return;
    this.lastOrbitalBeamAt[kind] = this.time;
    const gy = grounded ? y : floorNear(this.world, x, z, y);
    const opts = this.orbitalBeamOpts;
    opts.radius = clamp(radius, 0.7, 5.4);
    opts.height = clamp(height, 4.0, 14.0);
    opts.duration = clamp(duration, 1.2, 6.5);
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = clamp(initialProgress, 0, 0.9);
    this.orbitalBeamVfx.group.visible = true;
    this.orbitalBeamVfx.spawnAt(kind, x, gy, z, opts);
  }

  private setAudioPos3(x: number, y: number, z: number): [number, number, number] {
    this.audioPos3[0] = x;
    this.audioPos3[1] = y;
    this.audioPos3[2] = z;
    return this.audioPos3;
  }

  // ---- DomainNovaVfxView (Sculpted Full-Arena 4-Stage Domain Expansion & Ultimate Bursts) --------

  private resetDomainNovaState(): void {
    this.lastDomainNovaAt.solar_corona_nova = -1e9;
    this.lastDomainNovaAt.glacial_absolute_zero = -1e9;
    this.lastDomainNovaAt.tempest_maelstrom_surge = -1e9;
    this.lastDomainNovaAt.nightlord_eclipse_domain = -1e9;
    this.lastDomainNovaSfxAt = -1e9;
  }

  private resolveBossDomainNovaKind(bossKey?: string): DomainNovaKind {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
        return 'solar_corona_nova';
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_absolute_zero';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_maelstrom_surge';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_domain';
      default:
        return 'solar_corona_nova';
    }
  }

  private resolveUltDomainNovaKind(kind: UltKind, castEl: CastAuraElement, isLocal: boolean): DomainNovaKind {
    if (castEl === 'frost') return 'glacial_absolute_zero';
    if (castEl === 'lightning') return 'tempest_maelstrom_surge';
    if (castEl === 'void') return 'nightlord_eclipse_domain';
    if (castEl === 'solar') return 'solar_corona_nova';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey) ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf === 'frost_rime') return 'glacial_absolute_zero';
      if (inf === 'storm_arc') return 'tempest_maelstrom_surge';
      if (inf === 'void_eclipse') return 'nightlord_eclipse_domain';
      if (inf === 'ember_edge') return 'solar_corona_nova';
    }
    if (kind === 2) return 'nightlord_eclipse_domain';
    if (kind === 3 || castEl === 'verdant') return 'tempest_maelstrom_surge';
    return 'solar_corona_nova';
  }

  private triggerDomainNova(
    kind: DomainNovaKind,
    x: number,
    y: number,
    z: number,
    radius = 3.4,
    duration = 4.2,
    yaw = 0,
    colorHex?: number,
    grounded = false,
    cooldown = 0.75,
    initialProgress = 0,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastDomainNovaAt[kind] < cooldown) return;
    this.lastDomainNovaAt[kind] = this.time;
    const gy = grounded ? y : floorNear(this.world, x, z, y);
    const opts = this.domainNovaOpts;
    opts.radius = clamp(radius, 1.4, 9.5);
    opts.duration = clamp(duration, 1.5, 10.0);
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = clamp(initialProgress, 0, 0.9);
    this.domainNovaVfx.group.visible = true;
    this.domainNovaVfx.spawnAt(kind, x, gy, z, opts);
    if (this.time - this.lastDomainNovaSfxAt >= 0.55) {
      this.lastDomainNovaSfxAt = this.time;
      const pitch =
        kind === 'glacial_absolute_zero' ? 1.08 :
        kind === 'tempest_maelstrom_surge' ? 1.04 :
        kind === 'nightlord_eclipse_domain' ? 0.86 :
        0.98;
      this.audio.playDomainNovaShatter(0.88, pitch, this.setAudioPos3(x, gy + 1.2, z));
    }
  }

  // ---- WeaponInfusionVfxView (First-Person Blade Aura & World Combat / Forge / Shrine Bursts) -----

  private resetWeaponInfusions(): void {
    this.handInfusionEntries.length = 0;
    this.worldInfusionEntries.length = 0;
    this.weaponInfusionSwingK = 0;
    this.weaponInfusionBuffKind = null;
    this.weaponInfusionBuffT = 0;
    this.lastShrineBlessAt = -1e9;
    this.lastShrineBlessId = '';
    this.worldInfusionBurstCursor = 0;
    for (let i = 0; i < this.worldInfusionBursts.length; i++) {
      this.worldInfusionBursts[i].active = false;
      this.worldInfusionBursts[i].age = 0;
    }
  }

  private resolveCastElementInfusionKind(castEl: CastAuraElement): WeaponInfusionKind {
    if (castEl === 'frost') return 'frost_rime';
    if (castEl === 'lightning') return 'storm_arc';
    if (castEl === 'void') return 'void_eclipse';
    return 'ember_edge';
  }

  private resolveWeaponInfusionKind(key: string): WeaponInfusionKind | null {
    if (!key) return null;
    const el = elementOfWeapon(key);
    if (el === 'ember') return 'ember_edge';
    if (el === 'frost') return 'frost_rime';
    if (el === 'storm') return 'storm_arc';
    if (el === 'rift') return 'void_eclipse';
    if (VOID_KEY_RE.test(key)) return 'void_eclipse';
    if (EMBER_INFUSION_RE.test(key)) return 'ember_edge';
    if (FROST_INFUSION_RE.test(key)) return 'frost_rime';
    if (STORM_INFUSION_RE.test(key)) return 'storm_arc';
    const wpn = ITEMS.get(key)?.weapon;
    if (wpn?.proj === 'lightning') return 'storm_arc';
    return null;
  }

  private resolveSkillInfusionKind(skillKey: string): WeaponInfusionKind | null {
    if (!skillKey) return null;
    const el = elementOfSkill(skillKey);
    if (el === 'ember') return 'ember_edge';
    if (el === 'frost') return 'frost_rime';
    if (el === 'storm') return 'storm_arc';
    if (el === 'rift') return 'void_eclipse';
    if (ECLIPSE_CIRCLE_RE.test(skillKey) || VOID_KEY_RE.test(skillKey)) return 'void_eclipse';
    if (FROST_CIRCLE_RE.test(skillKey) || FROST_INFUSION_RE.test(skillKey)) return 'frost_rime';
    if (STORM_CIRCLE_RE.test(skillKey) || STORM_INFUSION_RE.test(skillKey)) return 'storm_arc';
    if (SOLAR_CIRCLE_RE.test(skillKey) || EMBER_INFUSION_RE.test(skillKey)) return 'ember_edge';
    return null;
  }

  private resolveActivePlayerInfusionKind(heldKey: string): WeaponInfusionKind | null {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.weaponInfusionBuffKind;
    }
    const weaponKind = this.resolveWeaponInfusionKind(heldKey);
    if (weaponKind) return weaponKind;
    return this.resolveSkillInfusionKind(this.activeSkill);
  }

  private grantWeaponInfusionBuff(kind: WeaponInfusionKind, duration = 12.0): void {
    this.weaponInfusionBuffKind = kind;
    this.weaponInfusionBuffT = Math.max(this.weaponInfusionBuffT, duration);
  }

  private triggerWorldWeaponInfusionBurst(
    kind: WeaponInfusionKind,
    x: number,
    y: number,
    z: number,
    yaw: number,
    bladeLen = 1.2,
    bladeWidth = 0.11,
    duration = 0.9,
    swingSpeed = 0.85,
    colorHex?: number,
  ): void {
    const pool = this.worldInfusionBursts;
    let slot: WorldInfusionBurstSlot | null = null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        slot = pool[i];
        break;
      }
    }
    if (!slot) {
      slot = pool[this.worldInfusionBurstCursor % pool.length];
      this.worldInfusionBurstCursor = (this.worldInfusionBurstCursor + 1) % pool.length;
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = clamp(duration, 0.35, 3.0);
    slot.baseRotX = 0.18;
    slot.baseRotY = Number.isFinite(yaw) ? yaw : 0;
    slot.baseRotZ = -0.22;
    slot.spinRate = 1.65;
    slot.riseSpeed = 0.45;
    const e = slot.entry;
    e.kind = kind;
    e.x = x;
    e.y = y;
    e.z = z;
    e.bladeLen = clamp(bladeLen, 0.45, 2.8);
    e.bladeWidth = clamp(bladeWidth, 0.06, 0.3);
    e.rotX = slot.baseRotX;
    e.rotY = slot.baseRotY;
    e.rotZ = slot.baseRotZ;
    e.matrix = undefined;
    e.intensity = 1.0;
    e.swingSpeed = clamp(swingSpeed, 0, 1);
    e.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
  }

  private updateHandWeaponInfusion(
    dt: number,
    firstPerson: boolean,
    heldKey: string,
    d: ItemDef | null,
    isCube: boolean,
    isGrimoire: boolean,
    isLance: boolean,
    isBow: boolean,
  ): void {
    if (!this.still) {
      if (this.weaponInfusionSwingK > 0) {
        this.weaponInfusionSwingK = Math.max(0, this.weaponInfusionSwingK - dt * 3.2);
      }
      if (this.weaponInfusionBuffT > 0) {
        this.weaponInfusionBuffT = Math.max(0, this.weaponInfusionBuffT - dt);
        if (this.weaponInfusionBuffT <= 0) this.weaponInfusionBuffKind = null;
      }
    }

    const out = this.handInfusionEntries;
    out.length = 0;
    const hasWeapon = !!d?.weapon && !isCube && !isGrimoire;
    if (!firstPerson || !hasWeapon) {
      this.handWeaponInfusion.syncInfusions(out, dt, this.time);
      return;
    }

    const buffed = this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind !== null;
    const weaponKind = this.resolveWeaponInfusionKind(heldKey);
    const skillKind = !buffed && !weaponKind ? this.resolveSkillInfusionKind(this.activeSkill) : null;
    const kind = buffed ? this.weaponInfusionBuffKind : (weaponKind ?? skillKind);
    if (!kind) {
      this.handWeaponInfusion.syncInfusions(out, dt, this.time);
      return;
    }

    this.handGroup.updateMatrixWorld(true);
    if (isLance) {
      this.handInfusionPos.set(0.055, 0.05, -0.22);
      this.handInfusionEuler.set(-1.02, 0.06, -0.14);
    } else if (isBow) {
      this.handInfusionPos.set(0.04, 0.02, -0.18);
      this.handInfusionEuler.set(-0.28, 0.08, -0.18);
    } else {
      this.handInfusionPos.set(0.068, 0.052, -0.192);
      this.handInfusionEuler.set(-0.22, 0.06, -0.28);
    }
    this.handInfusionQuat.setFromEuler(this.handInfusionEuler);
    this.handInfusionLocalMat.compose(this.handInfusionPos, this.handInfusionQuat, this.handInfusionScale);
    this.handInfusionWorldMat.multiplyMatrices(this.handGroup.matrixWorld, this.handInfusionLocalMat);

    const e = this.handInfusionEntry;
    e.kind = kind;
    e.matrix = this.handInfusionWorldMat;
    e.bladeLen = isLance ? 0.56 : isBow ? 0.36 : 0.42;
    e.bladeWidth = isLance ? 0.056 : 0.052;
    e.intensity = buffed
      ? clamp(0.68 + Math.min(1, this.weaponInfusionBuffT * 0.25) * 0.32, 0.45, 1.0)
      : (weaponKind ? 0.88 : 0.68);
    e.swingSpeed = clamp(this.weaponInfusionSwingK + this.castChargeT * 0.55, 0, 1);
    e.colorHex = undefined;
    out.push(e);
    this.handWeaponInfusion.syncInfusions(out, dt, this.time);
  }

  private pushBossWeaponInfusion(
    poolIdx: number,
    mobId: number,
    atkState: number,
    sideOffset: number,
    heightOffset: number,
    bladeLen: number,
  ): void {
    const mob = this.ents.mob(mobId);
    if (!mob || !mob.active) return;
    const e = this.bossInfusionPool[poolIdx];
    const yaw = mob.yaw;
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const atkBoost = atkState > 0 ? 1.0 : 0.28;
    e.x = mob.x + rx * sideOffset + fx * 0.45;
    e.y = mob.y + heightOffset;
    e.z = mob.z + rz * sideOffset + fz * 0.45;
    e.bladeLen = bladeLen;
    e.bladeWidth = 0.16;
    e.rotX = atkState > 0 ? 0.48 : 0.16;
    e.rotY = yaw;
    e.rotZ = -0.26;
    e.matrix = undefined;
    e.intensity = atkState > 0 ? 1.0 : 0.82;
    e.swingSpeed = atkBoost;
    e.colorHex = undefined;
    this.worldInfusionEntries.push(e);
  }

  private updateWorldWeaponInfusions(vdt: number, px: number, py: number, pz: number): void {
    const out = this.worldInfusionEntries;
    out.length = 0;

    // 1. Wayshrine proximity elemental weapon blessing (zero-alloc scan of active shrine monuments)
    if (this.ready && !this.stats.dead && this.shrineMonumentEntries.length > 0) {
      for (let i = 0; i < this.shrineMonumentEntries.length; i++) {
        const sh = this.shrineMonumentEntries[i];
        const dx = px - sh.x;
        const dy = py - sh.y;
        const dz = pz - sh.z;
        if (dx * dx + dz * dz <= 5.0 * 5.0 && Math.abs(dy) <= 4.0) {
          if (this.lastShrineBlessId !== sh.id || this.time - this.lastShrineBlessAt >= 12.0) {
            this.lastShrineBlessId = sh.id;
            this.lastShrineBlessAt = this.time;
            const blessKind: WeaponInfusionKind =
              sh.kind === 'shrine_sunfire' ? 'ember_edge'
                : sh.kind === 'shrine_tideglass' ? 'frost_rime'
                  : sh.kind === 'shrine_gale' ? 'storm_arc'
                    : 'void_eclipse';
            this.grantWeaponInfusionBuff(blessKind, 14.0);
            this.triggerWorldWeaponInfusionBurst(
              blessKind,
              sh.x,
              sh.y + 1.45,
              sh.z,
              sh.yaw ?? 0,
              1.45,
              0.14,
              1.45,
              0.85,
            );
          }
          break;
        }
      }
    }

    // 2. Active timed elemental blade enchantment bursts (attacks, skills, Sanctum forge, shrines)
    for (let i = 0; i < this.worldInfusionBursts.length; i++) {
      const slot = this.worldInfusionBursts[i];
      if (!slot.active) continue;
      slot.age += vdt;
      if (slot.age >= slot.duration) {
        slot.active = false;
        continue;
      }
      const u = clamp(slot.age / slot.duration, 0, 1);
      const fade = u < 0.16 ? u / 0.16 : 1 - Math.pow((u - 0.16) / 0.84, 1.8);
      const e = slot.entry;
      e.y += slot.riseSpeed * vdt;
      e.rotY = slot.baseRotY + slot.age * slot.spinRate;
      e.rotZ = slot.baseRotZ + Math.sin(u * Math.PI) * 0.35;
      e.intensity = clamp(fade, 0.08, 1.0);
      e.swingSpeed = clamp(1.0 - u * 0.65, 0.2, 1.0);
      out.push(e);
    }

    // 3. Active Domain Boss elemental weapon auras
    if (this.moonswordView.active && this.moonswordView.mobId > 0) {
      this.pushBossWeaponInfusion(0, this.moonswordView.mobId, this.mswAtk, 1.15, 1.45, 2.05);
    }
    if (this.tempestView.active && this.tempestView.mobId > 0) {
      this.pushBossWeaponInfusion(1, this.tempestView.mobId, this.tmpAtk, 1.15, 1.5, 1.95);
    }
    if (this.solarView.active && this.solarView.mobId > 0) {
      this.pushBossWeaponInfusion(2, this.solarView.mobId, this.solAtk, 1.2, 1.55, 2.1);
    }
    if (this.frostView.active && this.frostView.mobId > 0) {
      this.pushBossWeaponInfusion(3, this.frostView.mobId, this.frsAtk, 1.15, 1.45, 1.95);
    }
    if (this.voidView.active && this.voidView.mobId > 0) {
      this.pushBossWeaponInfusion(4, this.voidView.mobId, this.vdbAtk, 1.2, 1.55, 2.15);
    }

    this.weaponInfusions.syncInfusions(out, vdt, this.time);
  }

  // ---- TownMarketView (Sanctuary Living-Town Artisan Stalls) --------------------------------------

  private resetTownMarketSync(): void {
    this.townMarketEntries.length = 0;
    this.townMarketSyncT = 0;
    this.townMarketLastX = NaN;
    this.townMarketLastZ = NaN;
    this.townMarketLastDim = -1;
    this.townMarketLastAnchorSig = -1;
  }

  private sampleTownMarketColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearTownMarket(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.townMarketEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private isNearReliquary(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.reliquaryEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushTownMarketEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.townMarketEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.activity = 0;
    this.townMarketEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic Sanctuary Living-Town artisan stalls placement & live proximity update.
   * Places all 4 stalls around the Sanctuary town plaza (`dim === 0`) cleanly spaced away from
   * worldSpawn, ReliquaryGallery, WayfarerStructures, GuardianStatues, RitualBanners, and ShrineMonuments.
   */
  private updateTownMarket(vdt: number, px: number, py: number, pz: number): void {
    if (this.dim !== 0) {
      if (this.townMarketLastDim !== this.dim || this.townMarketEntries.length > 0) {
        this.townMarketEntries.length = 0;
        this.townMarketLastDim = this.dim;
        this.townMarketLastX = px;
        this.townMarketLastZ = pz;
        this.townMarketSyncT = TOWN_MARKET_SYNC_INTERVAL;
        this.townMarket.syncStalls(this.townMarketEntries, vdt, this.time, px, py, pz);
      }
      this.townMarket.group.visible = false;
      return;
    }

    this.townMarketSyncT -= vdt;
    const dx = px - this.townMarketLastX;
    const dz = pz - this.townMarketLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= TOWN_MARKET_MOVE_SQ;
    const dimChanged = this.townMarketLastDim !== this.dim;
    const anchorSig =
      (this.reliquaryEntries.length & 31) |
      ((this.wayfarerEntries.length & 31) << 5) |
      ((this.shrineMonumentEntries.length & 31) << 10) |
      ((this.ritualBannerEntries.length & 31) << 15) |
      ((this.guardianStatueEntries.length & 31) << 20);
    const anchorsChanged = anchorSig !== this.townMarketLastAnchorSig;

    if (!dimChanged && !moved && !anchorsChanged && this.townMarketSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.townMarketEntries);
      this.townMarket.group.visible = vis;
      if (vis) this.townMarket.update(vdt, this.time, px, py, pz);
      return;
    }

    this.townMarketSyncT = TOWN_MARKET_SYNC_INTERVAL;
    this.townMarketLastX = px;
    this.townMarketLastZ = pz;
    this.townMarketLastDim = this.dim;
    this.townMarketLastAnchorSig = anchorSig;

    this.townMarketEntries.length = 0;
    this.rebuildSanctuaryTownMarket();
    if (this.townMarketEntries.length > 0 || this.townMarket.activeCount() > 0) {
      this.townMarket.syncStalls(this.townMarketEntries, vdt, this.time, px, py, pz);
    }
    this.townMarket.group.visible = this.isWorldPropPoolVisible(this.townMarketEntries);
  }

  private rebuildSanctuaryTownMarket(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const sx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const sz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const wsx = Math.floor(this.worldSpawn[0]);
    const wsz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    for (let s = 0; s < TOWN_MARKET_SLOT_SPECS.length; s++) {
      const qdx = TOWN_MARKET_SLOT_SPECS[s][2];
      const qdz = TOWN_MARKET_SLOT_SPECS[s][3];
      let bestX = 0;
      let bestY = -1;
      let bestZ = 0;
      let bestScore = -1e9;

      // Primary pass: cozy Sanctuary plaza ring (dist 11..19); fallback pass: 10..26 if terrain is steep
      for (let pass = 0; pass < 2 && bestY < 0; pass++) {
        const minR = pass === 0 ? 11 : 10;
        const maxR = pass === 0 ? 19 : 26;
        const maxDy = pass === 0 ? 4 : 8;
        const minR2 = minR * minR;
        const maxR2 = maxR * maxR;
        const step = pass === 0 ? 1 : 2;

        for (let dz = -maxR; dz <= maxR; dz += step) {
          for (let dx = -maxR; dx <= maxR; dx += step) {
            const d2 = dx * dx + dz * dz;
            if (d2 < minR2 || d2 > maxR2) continue;
            const wx = sx + dx;
            const wz = sz + dz;

            // Keep worldSpawn center & TrophyGallery / ReliquaryGallery arcs completely clear
            const wdx = wx - wsx;
            const wdz = wz - wsz;
            if (wdx * wdx + wdz * wdz < 10.5 * 10.5) continue;
            if (this.isNearReliquary(wx, wz, 4.5 * 4.5)) continue;
            if (this.isNearTownMarket(wx, wz, 5.8 * 5.8)) continue;
            if (this.isNearWayfarerStructure(wx, wz, 5.5 * 5.5)) continue;
            if (this.isNearPortalGateway(wx, wz, 5.0 * 5.0)) continue;
            if (this.isNearShrineMonument(wx, wz, 5.0 * 5.0)) continue;
            if (this.isNearRitualBanner(wx, wz, 3.2 * 3.2)) continue;
            if (this.isNearGuardianStatue(wx, wz, 4.5 * 4.5)) continue;

            const sy = this.sampleTownMarketColumn(wx, wz);
            if (sy < 0) continue;
            const elevDiff = Math.abs(sy - spawnY);
            if (elevDiff > maxDy) continue;

            const dist = Math.sqrt(d2);
            const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
            const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
            const surf = w.getBlock(wx, sy, wz);

            let score = 20 - Math.abs(dist - 13.8) * 1.45 - elevDiff * 2.4;
            if (dx * qdx > 0 && dz * qdz > 0) score += 34;
            else if (dx * qdx > 0 || dz * qdz > 0) score += 10;
            // Favor balanced diagonal plaza corners so stalls frame the square gracefully
            const align = (dx * qdx + dz * qdz) / (dist * 1.41421356);
            score += align * 12;
            if (slope === 0) score += 16;
            if (flat2 === 1) score += 14;
            if (
              surf === B.stone_bricks ||
              surf === B.cobble ||
              surf === B.grass ||
              surf === B.dirt ||
              surf === B.sand ||
              surf === B.stone
            ) {
              score += 6;
            }
            score += hash01(wx, sy, wz, this.seed ^ ((s + 1) * 3191)) * 1.4;

            if (score > bestScore) {
              bestScore = score;
              bestX = wx;
              bestY = sy;
              bestZ = wz;
            }
          }
        }
      }

      if (bestY >= 0) {
        const yaw = Math.atan2(sx + 0.5 - (bestX + 0.5), sz + 0.5 - (bestZ + 0.5));
        this.pushTownMarketEntry(s, bestX, bestY, bestZ, yaw, 1.0);
      }
    }
  }

  // ---- BiomeRuinsView (Ancient Exploratory Biome Ruin Landmarks) ----------------------------------

  private resetBiomeRuinSync(ax: number, ay: number, az: number): void {
    this.biomeRuinEntries.length = 0;
    this.biomeRuinSyncT = 0;
    this.biomeRuinLastX = NaN;
    this.biomeRuinLastZ = NaN;
    this.biomeRuinLastDim = -1;
    this.biomeRuinLastAnchorSig = -1;
    this.biomeRuinArrivalX = ax;
    this.biomeRuinArrivalY = ay;
    this.biomeRuinArrivalZ = az;
  }

  private sampleBiomeRuinColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private pushBiomeRuinEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.biomeRuinEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.resonance = 0;
    this.biomeRuinEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic Ancient Biome Ruin placement & live proximity-reactive update.
   * Overworld (`dim === 0`): all 4 ruin kinds across distinct directional biome quadrants.
   * The Hollow (`dim === 1`): `basalt_forge_monolith` & `void_spire_obelisk` on cavern floors.
   * Sky Islands (`dim === 2`): `glacial_observatory_dome` & `sunstone_aqueduct_arch` outside arrival pad (`sy >= 24`).
   */
  private updateBiomeRuins(vdt: number, px: number, py: number, pz: number): void {
    this.biomeRuinSyncT -= vdt;
    const dx = px - this.biomeRuinLastX;
    const dz = pz - this.biomeRuinLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= BIOME_RUIN_MOVE_SQ;
    const dimChanged = this.biomeRuinLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 31) |
      ((this.portalGatewayEntries.length & 31) << 5) |
      ((this.shrineMonumentEntries.length & 31) << 10) |
      ((this.guardianStatueEntries.length & 31) << 15) |
      ((this.townMarketEntries.length & 31) << 20);
    const anchorsChanged = anchorSig !== this.biomeRuinLastAnchorSig;

    if (!dimChanged && !moved && !anchorsChanged && this.biomeRuinSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.biomeRuinEntries);
      this.biomeRuins.group.visible = vis;
      if (vis) this.biomeRuins.update(vdt, this.time, px, py, pz);
      return;
    }

    this.biomeRuinSyncT = BIOME_RUIN_SYNC_INTERVAL;
    this.biomeRuinLastX = px;
    this.biomeRuinLastZ = pz;
    this.biomeRuinLastDim = this.dim;
    this.biomeRuinLastAnchorSig = anchorSig;

    this.biomeRuinEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldBiomeRuins();
    } else if (this.dim === 1) {
      this.rebuildHollowBiomeRuins();
    } else if (this.dim === 2) {
      this.rebuildSkyBiomeRuins(px, pz);
    }
    if (this.biomeRuinEntries.length > 0 || this.biomeRuins.activeCount() > 0) {
      this.biomeRuins.syncRuins(this.biomeRuinEntries, vdt, this.time, px, py, pz);
    }
    this.biomeRuins.group.visible = this.isWorldPropPoolVisible(this.biomeRuinEntries);
  }

  private rebuildOverworldBiomeRuins(): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    const candX = this.brCandX;
    const candY = this.brCandY;
    const candZ = this.brCandZ;
    const candSurf = this.brCandSurf;
    const candSlope = this.brCandSlope;
    const candFlat2 = this.brCandFlat2;
    let nCand = 0;

    // Exploration ring outside Sanctuary (dist 26..58), cleanly clear of all other world landmarks
    for (let dz = -56; dz <= 56 && nCand < BIOME_RUIN_MAX_CANDIDATES; dz += 4) {
      for (let dx = -56; dx <= 56 && nCand < BIOME_RUIN_MAX_CANDIDATES; dx += 4) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 26 * 26 || d2 > 58 * 58) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearWayfarerStructure(wx, wz, 10 * 10)) continue;
        if (this.isNearPortalGateway(wx, wz, 10 * 10)) continue;
        if (this.isNearShrineMonument(wx, wz, 10 * 10)) continue;
        if (this.isNearGuardianStatue(wx, wz, 7 * 7)) continue;
        if (this.isNearRitualBanner(wx, wz, 5 * 5)) continue;
        if (this.isNearTownMarket(wx, wz, 8 * 8)) continue;

        const sy = this.sampleBiomeRuinColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 18 * 18;
    let pick0 = -1;
    let pick1 = -1;
    let pick2 = -1;
    let pick3 = -1;

    // 1. Sunstone Aqueduct Arch (SE sunlit travertine/meadow/desert approach)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx >= 0 && dz >= 0 ? 24 : dx >= 0 || dz >= 0 ? 8 : 0) - Math.abs(dist - 38) * 0.5;
      if (surf === B.sand || surf === B.sandstone || surf === B.grass) score += 14;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score -= Math.abs(sy - spawnY) * 0.65;
      score += hash01(wx, sy, wz, this.seed ^ 4111) * 1.5;
      if (score > bestScore) { bestScore = score; pick0 = i; }
    }
    if (pick0 >= 0) {
      const wx = candX[pick0], wz = candZ[pick0];
      this.pushBiomeRuinEntry(0, wx, candY[pick0], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 2. Glacial Observatory Dome (NE highland/frost/alpine approach)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx >= 0 && dz <= 0 ? 24 : dx >= 0 || dz <= 0 ? 8 : 0) - Math.abs(dist - 40) * 0.45;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone) score += 16;
      score += Math.min(18, Math.max(-4, (sy - spawnY) * 1.6));
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 4153) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      this.pushBiomeRuinEntry(1, wx, candY[pick1], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 3. Basalt Forge Monolith (SW volcanic/stone caldera approach)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx <= 0 && dz >= 0 ? 24 : dx <= 0 || dz >= 0 ? 8 : 0) - Math.abs(dist - 39) * 0.48;
      if (surf === B.stone || surf === B.scoria || surf === B.deepstone || surf === B.gravel) score += 16;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score -= Math.abs(sy - spawnY) * 0.6;
      score += hash01(wx, sy, wz, this.seed ^ 4177) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      this.pushBiomeRuinEntry(2, wx, candY[pick2], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 4. Void Spire Obelisk (NW eclipse/abyssal overlook)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick2 >= 0) {
        const sdx = wx - candX[pick2], sdz = wz - candZ[pick2];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = (dx <= 0 && dz <= 0 ? 24 : dx <= 0 || dz <= 0 ? 8 : 0) - Math.abs(dist - 42) * 0.45;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone) score += 14;
      score += Math.min(14, Math.max(-6, sy - spawnY)) * 1.1;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 4211) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushBiomeRuinEntry(3, wx, candY[pick3], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }
  }

  private rebuildHollowBiomeRuins(): void {
    const w = this.world;
    let ax = Math.floor(this.biomeRuinArrivalX);
    let ay = Math.floor(this.biomeRuinArrivalY);
    let az = Math.floor(this.biomeRuinArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.brCandX;
    const candY = this.brCandY;
    const candZ = this.brCandZ;
    const candSurf = this.brCandSurf;
    let nCand = 0;

    for (let dz = -32; dz <= 32 && nCand < BIOME_RUIN_MAX_CANDIDATES; dz += 2) {
      for (let dx = -32; dx <= 32 && nCand < BIOME_RUIN_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 32 * 32) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.0 * 4.0)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Basalt Forge Monolith (volcanic cavern terrace)
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 20) * 1.1 - Math.abs(sy - ay) * 1.8;
      if (surf === B.scoria || surf === B.deepstone || surf === B.stone) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 4253) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushBiomeRuinEntry(4, wx, candY[pickA], wz, Math.atan2(ax - wx, az - wz), 1.0);
    }

    // 2. Void Spire Obelisk (opposite cavern flank, >= 12m separation)
    let pickB = -1;
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 12 * 12) continue;
      }
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 22) * 1.0 - Math.abs(sy - ay) * 1.8;
      if (pickA >= 0) {
        const dot = (wx - ax) * (candX[pickA] - ax) + (wz - az) * (candZ[pickA] - az);
        if (dot < 0) score += 14;
      }
      if (surf === B.gloomstone || surf === B.deepstone || surf === B.mycel) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 4289) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushBiomeRuinEntry(5, wx, candY[pickB], wz, Math.atan2(ax - wx, az - wz), 1.0);
    }
  }

  private rebuildSkyBiomeRuins(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.biomeRuinArrivalX);
    let az = Math.floor(this.biomeRuinArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.brCandX;
    const candY = this.brCandY;
    const candZ = this.brCandZ;
    const candSurf = this.brCandSurf;
    const candSlope = this.brCandSlope;
    const candFlat2 = this.brCandFlat2;
    let nCand = 0;

    for (let dz = -36; dz <= 36 && nCand < BIOME_RUIN_MAX_CANDIDATES; dz += 2) {
      for (let dx = -36; dx <= 36 && nCand < BIOME_RUIN_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 15 * 15 || d2 > 36 * 36) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax;
        const adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 8 * 8)) continue;
        if (this.isNearPortalGateway(wx, wz, 8 * 8)) continue;
        if (this.isNearShrineMonument(wx, wz, 8 * 8)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6 * 6)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.5 * 4.5)) continue;

        const sy = this.sampleBiomeRuinColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Glacial Observatory Dome on prime flanking sky island terrace (sy >= 24)
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 24) * 1.1;
      if (surf === B.skyturf || surf === B.snow || surf === B.stone_bricks || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 4337) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushBiomeRuinEntry(6, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }

    // 2. Sunstone Aqueduct Arch on opposite flanking sky island terrace (sy >= 24, >= 14m separation)
    let pickB = -1;
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 14 * 14) continue;
      }
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 25) * 1.05;
      if (pickA >= 0) {
        const dot = (wx - cx) * (candX[pickA] - cx) + (wz - cz) * (candZ[pickA] - cz);
        if (dot < 0) score += 16;
      }
      if (surf === B.skyturf || surf === B.sandstone || surf === B.stone_bricks || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 4391) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushBiomeRuinEntry(7, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  private isNearBiomeRuin(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.biomeRuinEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private findBiomeRuinByKind(kind: BiomeRuinKind): BiomeRuinEntry | null {
    const list = this.biomeRuinEntries;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind === kind) return list[i];
    }
    return null;
  }

  // ---- DungeonTrapsView (Ancient Vault, Crucible & Ruin Guardian Trap Mechanisms) -----------------

  private resetDungeonTrapSync(ax: number, ay: number, az: number): void {
    this.dungeonTrapEntries.length = 0;
    this.dungeonTrapSyncT = 0;
    this.dungeonTrapLastX = NaN;
    this.dungeonTrapLastZ = NaN;
    this.dungeonTrapLastDim = -1;
    this.dungeonTrapLastAnchorSig = -1;
    this.dungeonTrapArrivalX = ax;
    this.dungeonTrapArrivalY = ay;
    this.dungeonTrapArrivalZ = az;
  }

  private sampleDungeonTrapColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private pushDungeonTrapEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.dungeonTrapEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.armed = 0;
    this.dungeonTrapEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic Dungeon Trap placement & live proximity-reactive update.
   * Overworld (`dim === 0`): 4 distinct trap kinds flanking Crucible / Biome Ruins / Void Rift
   * approaches strictly outside Sanctuary town plaza (`>= 22m` from `worldSpawn`).
   * The Hollow (`dim === 1`): `ember_brazier_jet` & `swinging_pendulum_arch` on cavern floors.
   * Sky Islands (`dim === 2`): `frost_spike_portcullis` & `eclipse_prism_turret` outside arrival pad (`sy >= 24`).
   */
  private updateDungeonTraps(vdt: number, px: number, py: number, pz: number): void {
    this.dungeonTrapSyncT -= vdt;
    const dx = px - this.dungeonTrapLastX;
    const dz = pz - this.dungeonTrapLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= DUNGEON_TRAP_MOVE_SQ;
    const dimChanged = this.dungeonTrapLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 15) |
      ((this.portalGatewayEntries.length & 15) << 4) |
      ((this.shrineMonumentEntries.length & 15) << 8) |
      ((this.guardianStatueEntries.length & 15) << 12) |
      ((this.townMarketEntries.length & 15) << 16) |
      ((this.biomeRuinEntries.length & 15) << 20);
    const anchorsChanged = anchorSig !== this.dungeonTrapLastAnchorSig;

    if (!dimChanged && !moved && !anchorsChanged && this.dungeonTrapSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.dungeonTrapEntries);
      this.dungeonTraps.group.visible = vis;
      if (vis) this.dungeonTraps.update(vdt, this.time, px, py, pz);
      return;
    }

    this.dungeonTrapSyncT = DUNGEON_TRAP_SYNC_INTERVAL;
    this.dungeonTrapLastX = px;
    this.dungeonTrapLastZ = pz;
    this.dungeonTrapLastDim = this.dim;
    this.dungeonTrapLastAnchorSig = anchorSig;

    this.dungeonTrapEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldDungeonTraps();
    } else if (this.dim === 1) {
      this.rebuildHollowDungeonTraps();
    } else if (this.dim === 2) {
      this.rebuildSkyDungeonTraps(px, pz);
    }
    if (this.dungeonTrapEntries.length > 0 || this.dungeonTraps.activeCount() > 0) {
      this.dungeonTraps.syncTraps(this.dungeonTrapEntries, vdt, this.time, px, py, pz);
    }
    this.dungeonTraps.group.visible = this.isWorldPropPoolVisible(this.dungeonTrapEntries);
  }

  private rebuildOverworldDungeonTraps(): void {
    const w = this.world;
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    const candX = this.dtCandX;
    const candY = this.dtCandY;
    const candZ = this.dtCandZ;
    const candSurf = this.dtCandSurf;
    const candSlope = this.dtCandSlope;
    const candFlat2 = this.dtCandFlat2;
    let nCand = 0;

    // Strictly outside Sanctuary town plaza (>= 22m from worldSpawn), cleanly clear of all other landmarks
    for (let dz = -56; dz <= 56 && nCand < DUNGEON_TRAP_MAX_CANDIDATES; dz += 3) {
      for (let dx = -56; dx <= 56 && nCand < DUNGEON_TRAP_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 22 * 22 || d2 > 58 * 58) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearWayfarerStructure(wx, wz, 7 * 7)) continue;
        if (this.isNearPortalGateway(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 7 * 7)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5 * 5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4 * 4)) continue;
        if (this.isNearTownMarket(wx, wz, 8 * 8)) continue;
        if (this.isNearReliquary(wx, wz, 7 * 7)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7 * 7)) continue;

        const sy = this.sampleDungeonTrapColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 14 * 14;
    let pick0 = -1;
    let pick1 = -1;
    let pick2 = -1;
    let pick3 = -1;

    // 1. Swinging Pendulum Arch flanking the Crucible / Sunstone Ruin approach
    const crucibleAnchor =
      this.findPortalGatewayByKind('crucible_trial_gate') ??
      this.findBiomeRuinByKind('sunstone_aqueduct_arch');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (crucibleAnchor) {
        const adist = Math.hypot(wx + 0.5 - crucibleAnchor.x, wz + 0.5 - crucibleAnchor.z);
        score += 36 - Math.abs(adist - 9.5) * 2.2;
      } else {
        score += (dx >= 0 && dz >= 0 ? 22 : dx >= 0 || dz >= 0 ? 6 : 0) - Math.abs(dist - 30) * 0.6;
      }
      if (surf === B.stone_bricks || surf === B.stone || surf === B.sandstone || surf === B.grass) score += 10;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score -= Math.abs(sy - spawnY) * 0.65;
      score += hash01(wx, sy, wz, this.seed ^ 5107) * 1.5;
      if (score > bestScore) { bestScore = score; pick0 = i; }
    }
    if (pick0 >= 0) {
      const wx = candX[pick0], wz = candZ[pick0];
      this.pushDungeonTrapEntry(0, wx, candY[pick0], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 2. Ember Brazier Jet flanking the Basalt Forge Ruin / Hollow Caldera approach
    const emberAnchor =
      this.findBiomeRuinByKind('basalt_forge_monolith') ??
      this.findPortalGatewayByKind('hollow_caldera_gate');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (emberAnchor) {
        const adist = Math.hypot(wx + 0.5 - emberAnchor.x, wz + 0.5 - emberAnchor.z);
        score += 36 - Math.abs(adist - 9.0) * 2.2;
      } else {
        score += (dx <= 0 && dz >= 0 ? 22 : dx <= 0 || dz >= 0 ? 6 : 0) - Math.abs(dist - 32) * 0.55;
      }
      if (surf === B.stone || surf === B.scoria || surf === B.deepstone || surf === B.gravel) score += 14;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score -= Math.abs(sy - spawnY) * 0.6;
      score += hash01(wx, sy, wz, this.seed ^ 5147) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      this.pushDungeonTrapEntry(1, wx, candY[pick1], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 3. Frost Spike Portcullis flanking the Glacial Observatory Ruin / Skyrift approach
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 9.0) * 2.2;
      } else {
        score += (dx >= 0 && dz <= 0 ? 22 : dx >= 0 || dz <= 0 ? 6 : 0) - Math.abs(dist - 33) * 0.55;
      }
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone) score += 14;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += Math.min(14, Math.max(-4, (sy - spawnY) * 1.2));
      score += hash01(wx, sy, wz, this.seed ^ 5189) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      this.pushDungeonTrapEntry(2, wx, candY[pick2], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 4. Eclipse Prism Turret flanking the Nightlord Void Rift / Void Spire Ruin approach
    const voidAnchor =
      this.findPortalGatewayByKind('nightlord_void_rift') ??
      this.findBiomeRuinByKind('void_spire_obelisk');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick0 >= 0) {
        const sdx = wx - candX[pick0], sdz = wz - candZ[pick0];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      if (pick2 >= 0) {
        const sdx = wx - candX[pick2], sdz = wz - candZ[pick2];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 9.5) * 2.2;
      } else {
        score += (dx <= 0 && dz <= 0 ? 22 : dx <= 0 || dz <= 0 ? 6 : 0) - Math.abs(dist - 34) * 0.55;
      }
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone) score += 14;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += Math.min(12, Math.max(-6, sy - spawnY)) * 1.0;
      score += hash01(wx, sy, wz, this.seed ^ 5231) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushDungeonTrapEntry(3, wx, candY[pick3], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }
  }

  private rebuildHollowDungeonTraps(): void {
    const w = this.world;
    let ax = Math.floor(this.dungeonTrapArrivalX);
    let ay = Math.floor(this.dungeonTrapArrivalY);
    let az = Math.floor(this.dungeonTrapArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.dtCandX;
    const candY = this.dtCandY;
    const candZ = this.dtCandZ;
    const candSurf = this.dtCandSurf;
    let nCand = 0;

    for (let dz = -32; dz <= 32 && nCand < DUNGEON_TRAP_MAX_CANDIDATES; dz += 2) {
      for (let dx = -32; dx <= 32 && nCand < DUNGEON_TRAP_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 10 * 10 || d2 > 32 * 32) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.0 * 4.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Ember Brazier Jet on volcanic Hollow cavern floor
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 15) * 1.15 - Math.abs(sy - ay) * 1.8;
      if (surf === B.scoria || surf === B.deepstone || surf === B.stone) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 5279) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushDungeonTrapEntry(4, wx, candY[pickA], wz, Math.atan2(ax - wx, az - wz), 1.0);
    }

    // 2. Swinging Pendulum Arch spanning opposite Hollow cavern vault approach (>= 10m separation)
    let pickB = -1;
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 10 * 10) continue;
      }
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 18) * 1.1 - Math.abs(sy - ay) * 1.8;
      if (pickA >= 0) {
        const dot = (wx - ax) * (candX[pickA] - ax) + (wz - az) * (candZ[pickA] - az);
        if (dot < 0) score += 14;
      }
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.stone) score += 10;
      score += hash01(wx, sy, wz, this.seed ^ 5309) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushDungeonTrapEntry(5, wx, candY[pickB], wz, Math.atan2(ax - wx, az - wz), 1.0);
    }
  }

  private rebuildSkyDungeonTraps(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.dungeonTrapArrivalX);
    let az = Math.floor(this.dungeonTrapArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.dtCandX;
    const candY = this.dtCandY;
    const candZ = this.dtCandZ;
    const candSurf = this.dtCandSurf;
    const candSlope = this.dtCandSlope;
    const candFlat2 = this.dtCandFlat2;
    let nCand = 0;

    for (let dz = -36; dz <= 36 && nCand < DUNGEON_TRAP_MAX_CANDIDATES; dz += 2) {
      for (let dx = -36; dx <= 36 && nCand < DUNGEON_TRAP_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 15 * 15 || d2 > 36 * 36) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax;
        const adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;

        const sy = this.sampleDungeonTrapColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 1. Frost Spike Portcullis on prime Sky Island terrace (strictly outside arrival pad & sy >= 24)
    let pickA = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 21) * 1.1;
      if (surf === B.skyturf || surf === B.snow || surf === B.stone_bricks || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 5347) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushDungeonTrapEntry(6, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }

    // 2. Eclipse Prism Turret on opposite flanking Sky Island terrace (sy >= 24, >= 12m separation)
    let pickB = -1;
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0) {
        const sdx = wx - candX[pickA], sdz = wz - candZ[pickA];
        if (sdx * sdx + sdz * sdz < 12 * 12) continue;
      }
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 23) * 1.05;
      if (pickA >= 0) {
        const dot = (wx - cx) * (candX[pickA] - cx) + (wz - cz) * (candZ[pickA] - cz);
        if (dot < 0) score += 16;
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.stone || surf === B.sandstone) score += 10;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 5393) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushDungeonTrapEntry(7, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  private isNearDungeonTrap(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.dungeonTrapEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  // ---- TreasureChestsView (Sculpted Articulated Vault, Sanctuary & Citadel Treasure Hoards) -------

  private resetTreasureChestSync(ax: number, ay: number, az: number): void {
    this.treasureChestEntries.length = 0;
    this.treasureChestOpenedIds.clear();
    this.treasureChestSyncT = 0;
    this.treasureChestLastX = NaN;
    this.treasureChestLastZ = NaN;
    this.treasureChestLastDim = -1;
    this.treasureChestLastAnchorSig = -1;
    this.treasureChestArrivalX = ax;
    this.treasureChestArrivalY = ay;
    this.treasureChestArrivalZ = az;
  }

  private sampleTreasureChestColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearTreasureChest(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.treasureChestEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushTreasureChestEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
    forceOpen = false,
  ): void {
    const slot = this.treasureChestEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    const isOpened = forceOpen || this.treasureChestOpenedIds.has(slot.id);
    slot.openT = isOpened ? 1 : 0;
    slot.snapOpen = forceOpen;
    this.treasureChestEntries.push(slot);
  }

  /**
   * Smoothly drives interactive lid opening when the player approaches within 4.5m or interacts/loots
   * a nearby cache, while keeping zero per-frame allocations.
   */
  private checkTreasureChestProximityOpen(px: number, py: number, pz: number): void {
    const list = this.treasureChestEntries;
    const openAt = this.openChestAt;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.openT >= 1) continue;
      const dx = px - e.x;
      const dz = pz - e.z;
      const nearPlayer = dx * dx + dz * dz <= TREASURE_CHEST_OPEN_RANGE_SQ && Math.abs(py - e.y) <= 3.2;
      let nearLooted = false;
      if (!nearPlayer && openAt) {
        const ldx = openAt[0] + 0.5 - e.x;
        const ldz = openAt[2] + 0.5 - e.z;
        nearLooted = ldx * ldx + ldz * ldz <= 5.5 * 5.5 && Math.abs(openAt[1] - e.y) <= 3.5;
      }
      if (nearPlayer || nearLooted) {
        this.treasureChestOpenedIds.add(e.id);
        e.openT = 1;
        e.snapOpen = false;
        this.treasureChestsView.setChest(e);
        const pCol = e.kind === 'frost_vault_strongbox' ? 0x76e8ff
          : e.kind === 'nightlord_eclipse_casket' ? 0xc07cff
            : 0xffd86b;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          this.particles.spawn(
            e.x + Math.cos(a) * 0.45,
            e.y + 0.85,
            e.z + Math.sin(a) * 0.45,
            Math.cos(a) * 1.1,
            1.25 + (k % 3) * 0.35,
            Math.sin(a) * 1.1,
            0.55,
            0.11,
            pCol,
            0.95,
            2,
          );
        }
      }
    }
  }

  /**
   * Zero-allocation deterministic Treasure Chests placement, interactive lid opening & distance-culled update.
   * Overworld (`dim === 0`): 1 radiant open Sanctuary display coffer (`gilt_crucible_coffer`) near town square +
   * closed `oak_wayfarer_chest`, `gilt_crucible_coffer`, `frost_vault_strongbox`, and `nightlord_eclipse_casket`.
   * The Hollow (`dim === 1`): `gilt_crucible_coffer` & twin `nightlord_eclipse_casket` hoards in cavern vaults.
   * Sky Islands (`dim === 2`): `gilt_crucible_coffer`, `frost_vault_strongbox`, & `oak_wayfarer_chest` citadels.
   */
  private updateTreasureChests(vdt: number, px: number, py: number, pz: number): void {
    this.treasureChestSyncT -= vdt;
    const dx = px - this.treasureChestLastX;
    const dz = pz - this.treasureChestLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= TREASURE_CHEST_MOVE_SQ;
    const dimChanged = this.treasureChestLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 15) |
      ((this.portalGatewayEntries.length & 15) << 4) |
      ((this.shrineMonumentEntries.length & 15) << 8) |
      ((this.townMarketEntries.length & 15) << 12) |
      ((this.biomeRuinEntries.length & 15) << 16) |
      ((this.dungeonTrapEntries.length & 15) << 20);
    const anchorsChanged = anchorSig !== this.treasureChestLastAnchorSig;

    if (!dimChanged && !moved && !anchorsChanged && this.treasureChestSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.treasureChestEntries);
      this.treasureChestsView.group.visible = vis;
      if (vis) {
        this.checkTreasureChestProximityOpen(px, py, pz);
        this.treasureChestsView.update(vdt, this.time, px, py, pz);
      }
      return;
    }

    this.treasureChestSyncT = TREASURE_CHEST_SYNC_INTERVAL;
    this.treasureChestLastX = px;
    this.treasureChestLastZ = pz;
    this.treasureChestLastDim = this.dim;
    this.treasureChestLastAnchorSig = anchorSig;

    this.treasureChestEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldTreasureChests();
    } else if (this.dim === 1) {
      this.rebuildHollowTreasureChests();
    } else if (this.dim === 2) {
      this.rebuildSkyTreasureChests(px, pz);
    }

    if (this.treasureChestEntries.length > 0 || this.treasureChestsView.activeCount() > 0) {
      this.treasureChestsView.syncChests(this.treasureChestEntries, vdt, this.time, px, py, pz);
    }
    const vis = this.isWorldPropPoolVisible(this.treasureChestEntries);
    this.treasureChestsView.group.visible = vis;
    if (vis) {
      this.checkTreasureChestProximityOpen(px, py, pz);
    }
  }

  private rebuildOverworldTreasureChests(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Open Sanctuary Display Coffer (`gilt_crucible_coffer`) near town square so players see a radiant open hoard
    let dispX = 0, dispY = -1, dispZ = 0, dispBest = -1e9;
    for (let dz = -16; dz <= 16; dz++) {
      for (let dx = -16; dx <= 16; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 8 * 8 || d2 > 16 * 16) continue;
        const wx = hsx + dx;
        const wz = hsz + dz;
        const wdx = wx - sx, wdz = wz - sz;
        if (wdx * wdx + wdz * wdz < 7.5 * 7.5) continue;
        if (this.isNearReliquary(wx, wz, 3.8 * 3.8)) continue;
        if (this.isNearTownMarket(wx, wz, 4.2 * 4.2)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 3.8 * 3.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 2.8 * 2.8)) continue;

        const sy = this.sampleTreasureChestColumn(wx, wz);
        if (sy < 0) continue;
        const elevDiff = Math.abs(sy - spawnY);
        if (elevDiff > 4) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;
        const dist = Math.sqrt(d2);
        const surf = w.getBlock(wx, sy, wz);
        let score = 26 - Math.abs(dist - 10.5) * 1.8 - elevDiff * 2.4;
        if (slope === 0) score += 16;
        if (surf === B.stone_bricks || surf === B.cobble || surf === B.grass || surf === B.sand) score += 8;
        score += hash01(wx, sy, wz, this.seed ^ 6101) * 1.4;
        if (score > dispBest) {
          dispBest = score;
          dispX = wx;
          dispY = sy;
          dispZ = wz;
        }
      }
    }
    if (dispY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (dispX + 0.5), hsz + 0.5 - (dispZ + 0.5));
      this.pushTreasureChestEntry(0, dispX, dispY, dispZ, yaw, 1.0, true);
    }

    // Outer Overworld landmark/village/ruin/frostpeak treasure candidate ring
    const candX = this.tcCandX;
    const candY = this.tcCandY;
    const candZ = this.tcCandZ;
    const candSurf = this.tcCandSurf;
    const candSlope = this.tcCandSlope;
    const candFlat2 = this.tcCandFlat2;
    let nCand = 0;

    for (let dz = -56; dz <= 56 && nCand < TREASURE_CHEST_MAX_CANDIDATES; dz += 3) {
      for (let dx = -56; dx <= 56 && nCand < TREASURE_CHEST_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 18 * 18 || d2 > 58 * 58) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearWayfarerStructure(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearPortalGateway(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 4.2 * 4.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 3.2 * 3.2)) continue;
        if (this.isNearTownMarket(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearReliquary(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 4.8 * 4.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 8.0 * 8.0)) continue;

        const sy = this.sampleTreasureChestColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 13 * 13;
    let pick1 = -1, pick2 = -1, pick3 = -1, pick4 = -1;

    // 1. Oak Wayfarer Chest near Wayfarer landmark / village trail
    const wfAnchor = this.wayfarerEntries.length > 0 ? this.wayfarerEntries[0] : null;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (wfAnchor) {
        const adist = Math.hypot(wx + 0.5 - wfAnchor.x, wz + 0.5 - wfAnchor.z);
        score += 36 - Math.abs(adist - 7.5) * 2.3;
      } else {
        score += (dx <= 0 && dz >= 0 ? 20 : 6) - Math.abs(dist - 24) * 0.7;
      }
      if (surf === B.grass || surf === B.dirt || surf === B.cobble || surf === B.sand) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 10;
      score -= Math.abs(sy - spawnY) * 0.65;
      score += hash01(wx, sy, wz, this.seed ^ 6131) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      const tx = wfAnchor ? wfAnchor.x : sx + 0.5;
      const tz = wfAnchor ? wfAnchor.z : sz + 0.5;
      this.pushTreasureChestEntry(1, wx, candY[pick1], wz, Math.atan2(tx - (wx + 0.5), tz - (wz + 0.5)), 1.0, false);
    }

    // 2. Gilt Crucible Coffer near Crucible / Sunstone ruin
    const crucAnchor =
      this.findBiomeRuinByKind('sunstone_aqueduct_arch') ??
      this.findPortalGatewayByKind('crucible_trial_gate');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick1 >= 0) {
        const sdx = wx - candX[pick1], sdz = wz - candZ[pick1];
        if (sdx * sdx + sdz * sdz < minSepSq) continue;
      }
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (crucAnchor) {
        const adist = Math.hypot(wx + 0.5 - crucAnchor.x, wz + 0.5 - crucAnchor.z);
        score += 36 - Math.abs(adist - 8.0) * 2.2;
      } else {
        score += (dx >= 0 && dz >= 0 ? 22 : 6) - Math.abs(dist - 30) * 0.6;
      }
      if (surf === B.stone_bricks || surf === B.sandstone || surf === B.stone || surf === B.grass) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score -= Math.abs(sy - spawnY) * 0.6;
      score += hash01(wx, sy, wz, this.seed ^ 6173) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      this.pushTreasureChestEntry(2, wx, candY[pick2], wz, Math.atan2(sx - wx, sz - wz), 1.0, false);
    }

    // 3. Frost Vault Strongbox near Glacial Observatory / Frostpeak high terrain
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick1 >= 0 && (wx - candX[pick1]) ** 2 + (wz - candZ[pick1]) ** 2 < minSepSq) continue;
      if (pick2 >= 0 && (wx - candX[pick2]) ** 2 + (wz - candZ[pick2]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 8.0) * 2.2;
      } else {
        score += (dx >= 0 && dz <= 0 ? 22 : 6) - Math.abs(dist - 32) * 0.55;
      }
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone) score += 14;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 10;
      score += Math.min(14, Math.max(-4, (sy - spawnY) * 1.1));
      score += hash01(wx, sy, wz, this.seed ^ 6217) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushTreasureChestEntry(3, wx, candY[pick3], wz, Math.atan2(sx - wx, sz - wz), 1.0, false);
    }

    // 4. Nightlord Eclipse Casket near Void Spire / Nightlord Void Rift
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick1 >= 0 && (wx - candX[pick1]) ** 2 + (wz - candZ[pick1]) ** 2 < minSepSq) continue;
      if (pick2 >= 0 && (wx - candX[pick2]) ** 2 + (wz - candZ[pick2]) ** 2 < minSepSq) continue;
      if (pick3 >= 0 && (wx - candX[pick3]) ** 2 + (wz - candZ[pick3]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 8.5) * 2.2;
      } else {
        score += (dx <= 0 && dz <= 0 ? 22 : 6) - Math.abs(dist - 34) * 0.55;
      }
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone) score += 14;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 10;
      score += hash01(wx, sy, wz, this.seed ^ 6263) * 1.5;
      if (score > bestScore) { bestScore = score; pick4 = i; }
    }
    if (pick4 >= 0) {
      const wx = candX[pick4], wz = candZ[pick4];
      this.pushTreasureChestEntry(4, wx, candY[pick4], wz, Math.atan2(sx - wx, sz - wz), 1.0, false);
    }
  }

  private rebuildHollowTreasureChests(): void {
    const w = this.world;
    let ax = Math.floor(this.treasureChestArrivalX);
    let ay = Math.floor(this.treasureChestArrivalY);
    let az = Math.floor(this.treasureChestArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.tcCandX;
    const candY = this.tcCandY;
    const candZ = this.tcCandZ;
    const candSurf = this.tcCandSurf;
    let nCand = 0;

    for (let dz = -34; dz <= 34 && nCand < TREASURE_CHEST_MAX_CANDIDATES; dz += 2) {
      for (let dx = -34; dx <= 34 && nCand < TREASURE_CHEST_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 8 * 8 || d2 > 34 * 34) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 3.5 * 3.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.0 * 5.0)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 10 * 10;
    let pickA = -1, pickB = -1, pickC = -1;

    // 5. Gilt Crucible Coffer in Hollow Crucible alcove
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 13) * 1.2 - Math.abs(sy - ay) * 1.8;
      if (surf === B.scoria || surf === B.stone_bricks || surf === B.stone) score += 10;
      score += hash01(wx, sy, wz, this.seed ^ 6311) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushTreasureChestEntry(5, wx, candY[pickA], wz, Math.atan2(ax - wx, az - wz), 1.0, false);
    }

    // 6. Nightlord Eclipse Casket A in Hollow Sanctum vault
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 18) * 1.1 - Math.abs(sy - ay) * 1.8;
      if (pickA >= 0) {
        const dot = (wx - ax) * (candX[pickA] - ax) + (wz - az) * (candZ[pickA] - az);
        if (dot < 0) score += 14;
      }
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 6353) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushTreasureChestEntry(6, wx, candY[pickB], wz, Math.atan2(ax - wx, az - wz), 1.0, false);
    }

    // 7. Nightlord Eclipse Casket B in deeper Hollow vault
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      if (pickB >= 0 && (wx - candX[pickB]) ** 2 + (wz - candZ[pickB]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 26 - Math.abs(dist - 24) * 1.0 - Math.abs(sy - ay) * 1.6;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.stone) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 6397) * 1.5;
      if (score > bestScore) { bestScore = score; pickC = i; }
    }
    if (pickC >= 0) {
      const wx = candX[pickC], wz = candZ[pickC];
      this.pushTreasureChestEntry(7, wx, candY[pickC], wz, Math.atan2(ax - wx, az - wz), 1.0, false);
    }
  }

  private rebuildSkyTreasureChests(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.treasureChestArrivalX);
    let az = Math.floor(this.treasureChestArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.tcCandX;
    const candY = this.tcCandY;
    const candZ = this.tcCandZ;
    const candSurf = this.tcCandSurf;
    const candSlope = this.tcCandSlope;
    const candFlat2 = this.tcCandFlat2;
    let nCand = 0;

    for (let dz = -36; dz <= 36 && nCand < TREASURE_CHEST_MAX_CANDIDATES; dz += 2) {
      for (let dx = -36; dx <= 36 && nCand < TREASURE_CHEST_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 36 * 36) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearPortalGateway(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 4.8 * 4.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.0 * 4.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.5 * 5.5)) continue;

        const sy = this.sampleTreasureChestColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 11 * 11;
    let pickA = -1, pickB = -1, pickC = -1;

    // 8. Gilt Crucible Coffer on Sky-Island Citadel terrace
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 19) * 1.1;
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 6449) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushTreasureChestEntry(8, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), 1.0, false);
    }

    // 9. Frost Vault Strongbox on opposite Sky-Island Citadel terrace
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 22) * 1.05;
      if (pickA >= 0) {
        const dot = (wx - cx) * (candX[pickA] - cx) + (wz - cz) * (candZ[pickA] - cz);
        if (dot < 0) score += 16;
      }
      if (surf === B.skyturf || surf === B.snow || surf === B.stone_bricks || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 6491) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushTreasureChestEntry(9, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), 1.0, false);
    }

    // 10. Oak Wayfarer Chest on flanking Sky outpost terrace
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      if (pickB >= 0 && (wx - candX[pickB]) ** 2 + (wz - candZ[pickB]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      let score = 28 - Math.abs(dist - 25) * 1.0;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 10;
      score += hash01(wx, sy, wz, this.seed ^ 6529) * 1.5;
      if (score > bestScore) { bestScore = score; pickC = i; }
    }
    if (pickC >= 0) {
      const wx = candX[pickC], wz = candZ[pickC];
      this.pushTreasureChestEntry(10, wx, candY[pickC], wz, Math.atan2(cx - wx, cz - wz), 1.0, false);
    }
  }

  // ---- CampShrinesView (Sculpted Rest Sanctuaries, Hearth Bonfires & Proximity Kindling) ----------

  private resetCampShrineSync(ax: number, ay: number, az: number): void {
    this.campShrineEntries.length = 0;
    this.campShrineKindledIds.clear();
    this.campShrineSyncT = 0;
    this.campShrineLastX = NaN;
    this.campShrineLastZ = NaN;
    this.campShrineLastDim = -1;
    this.campShrineLastAnchorSig = -1;
    this.campShrineArrivalX = ax;
    this.campShrineArrivalY = ay;
    this.campShrineArrivalZ = az;
  }

  private sampleCampShrineColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearCampShrine(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.campShrineEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushCampShrineEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
    preKindled = false,
  ): void {
    const slot = this.campShrineEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    const isKindled = preKindled || this.campShrineKindledIds.has(slot.id);
    slot.kindled = isKindled;
    slot.snapKindle = preKindled;
    this.campShrineEntries.push(slot);
  }

  /**
   * Smoothly kindles unkindled rest camp shrines when the player approaches within ~5.5m
   * and emits a brief warm ember/chime particle burst (zero per-frame heap allocations).
   */
  private checkCampShrineProximityKindle(px: number, py: number, pz: number): void {
    const list = this.campShrineEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.kindled) continue;
      const dx = px - e.x;
      const dz = pz - e.z;
      if (dx * dx + dz * dz > CAMP_SHRINE_KINDLE_RANGE_SQ || Math.abs(py - e.y) > 3.5) continue;

      this.campShrineKindledIds.add(e.id);
      e.kindled = true;
      e.snapKindle = false;
      const inst: CampShrineInstance = e;
      this.campShrinesView.setShrine(inst);

      const pCol = e.kind === 'frost_lantern_camp' ? 0x72e8ff
        : e.kind === 'sky_windchime_perch' ? 0xffe078
          : e.kind === 'eclipse_remembrance_altar' ? 0xc878ff
            : 0xffa838;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        this.particles.spawn(
          e.x + Math.cos(a) * 0.55,
          e.y + 0.95 + (k % 3) * 0.25,
          e.z + Math.sin(a) * 0.55,
          Math.cos(a) * 0.95,
          1.35 + (k % 3) * 0.4,
          Math.sin(a) * 0.95,
          0.65,
          0.12,
          pCol,
          0.95,
          2,
        );
      }
    }
  }

  /**
   * Zero-allocation deterministic Camp Shrines placement, proximity kindling & distance-culled update.
   * Overworld (`dim === 0`): Sanctuary edge pre-kindled `hearth_bonfire_shrine`, trailhead `hearth_bonfire_shrine`,
   * Frostpeak `frost_lantern_camp`, and Void Spire `eclipse_remembrance_altar`.
   * The Hollow (`dim === 1`): `eclipse_remembrance_altar` + `hearth_bonfire_shrine` on safe floor (`sy >= 31`).
   * Sky Islands (`dim === 2`): `sky_windchime_perch` on Citadel terrace + `frost_lantern_camp` on sky outpost (`sy >= 24`).
   */
  private updateCampShrines(vdt: number, px: number, py: number, pz: number): void {
    this.campShrineSyncT -= vdt;
    const dx = px - this.campShrineLastX;
    const dz = pz - this.campShrineLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= CAMP_SHRINE_MOVE_SQ;
    const dimChanged = this.campShrineLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 15) |
      ((this.portalGatewayEntries.length & 15) << 4) |
      ((this.shrineMonumentEntries.length & 15) << 8) |
      ((this.townMarketEntries.length & 15) << 12) |
      ((this.biomeRuinEntries.length & 15) << 16) |
      ((this.dungeonTrapEntries.length & 15) << 20) |
      ((this.treasureChestEntries.length & 15) << 24);
    const anchorsChanged = anchorSig !== this.campShrineLastAnchorSig;

    this.campShrinePlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.campShrineSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.campShrineEntries);
      this.campShrinesView.group.visible = vis;
      if (vis) {
        this.checkCampShrineProximityKindle(px, py, pz);
        this.campShrinesView.update(vdt, this.time, this.campShrinePlayerPos);
      }
      return;
    }

    this.campShrineSyncT = CAMP_SHRINE_SYNC_INTERVAL;
    this.campShrineLastX = px;
    this.campShrineLastZ = pz;
    this.campShrineLastDim = this.dim;
    this.campShrineLastAnchorSig = anchorSig;

    this.campShrineEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldCampShrines();
    } else if (this.dim === 1) {
      this.rebuildHollowCampShrines();
    } else if (this.dim === 2) {
      this.rebuildSkyCampShrines(px, pz);
    }

    if (this.campShrineEntries.length > 0 || this.campShrinesView.activeCount() > 0) {
      const entries: readonly CampShrineInstance[] = this.campShrineEntries;
      this.campShrinesView.syncShrines(entries, vdt, this.time, this.campShrinePlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(this.campShrineEntries);
    this.campShrinesView.group.visible = vis;
    if (vis) {
      this.checkCampShrineProximityKindle(px, py, pz);
    }
  }

  private rebuildOverworldCampShrines(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(sx, sz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Pre-kindled Sanctuary Hearth Bonfire Shrine near Sanctuary town edge
    let hearthX = 0, hearthY = -1, hearthZ = 0, hearthBest = -1e9;
    for (let dz = -20; dz <= 20; dz++) {
      for (let dx = -20; dx <= 20; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 10 * 10 || d2 > 20 * 20) continue;
        const wx = hsx + dx;
        const wz = hsz + dz;
        const wdx = wx - sx, wdz = wz - sz;
        if (wdx * wdx + wdz * wdz < 8.5 * 8.5) continue;
        if (this.isNearReliquary(wx, wz, 4.8 * 4.8)) continue;
        if (this.isNearTownMarket(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 3.5 * 3.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 4.8 * 4.8)) continue;

        const sy = this.sampleCampShrineColumn(wx, wz);
        if (sy < 0) continue;
        const elevDiff = Math.abs(sy - spawnY);
        if (elevDiff > 5) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;
        const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
        const dist = Math.sqrt(d2);
        const surf = w.getBlock(wx, sy, wz);
        let score = 28 - Math.abs(dist - 14.0) * 1.6 - elevDiff * 2.2;
        if (slope === 0) score += 16;
        if (flat2) score += 12;
        if (surf === B.grass || surf === B.stone_bricks || surf === B.cobble || surf === B.sand || surf === B.dirt) score += 8;
        score += hash01(wx, sy, wz, this.seed ^ 7103) * 1.4;
        if (score > hearthBest) {
          hearthBest = score;
          hearthX = wx;
          hearthY = sy;
          hearthZ = wz;
        }
      }
    }
    if (hearthY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (hearthX + 0.5), hsz + 0.5 - (hearthZ + 0.5));
      this.pushCampShrineEntry(0, hearthX, hearthY, hearthZ, yaw, 1.0, true);
    }

    // Outer Overworld wayfarer trail, Frostpeak highland & Void Spire camp shrines
    const candX = this.csCandX;
    const candY = this.csCandY;
    const candZ = this.csCandZ;
    const candSurf = this.csCandSurf;
    const candSlope = this.csCandSlope;
    const candFlat2 = this.csCandFlat2;
    let nCand = 0;

    for (let dz = -58; dz <= 58 && nCand < CAMP_SHRINE_MAX_CANDIDATES; dz += 3) {
      for (let dx = -58; dx <= 58 && nCand < CAMP_SHRINE_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 18 * 18 || d2 > 60 * 60) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearWayfarerStructure(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearPortalGateway(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearRitualBanner(wx, wz, 3.8 * 3.8)) continue;
        if (this.isNearTownMarket(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearReliquary(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearCampShrine(wx, wz, 10.0 * 10.0)) continue;

        const sy = this.sampleCampShrineColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 16 * 16;
    let pick1 = -1, pick2 = -1, pick3 = -1;

    // 1. Wayfarer Trail Hearth Bonfire Shrine (unkindled until player approaches)
    const wfAnchor = this.wayfarerEntries.length > 0 ? this.wayfarerEntries[0] : null;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (wfAnchor) {
        const adist = Math.hypot(wx + 0.5 - wfAnchor.x, wz + 0.5 - wfAnchor.z);
        score += 36 - Math.abs(adist - 10.0) * 2.1;
      } else {
        score += (dx <= 0 && dz >= 0 ? 22 : 6) - Math.abs(dist - 26) * 0.65;
      }
      if (surf === B.grass || surf === B.dirt || surf === B.cobble || surf === B.sand) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score -= Math.abs(sy - spawnY) * 0.65;
      score += hash01(wx, sy, wz, this.seed ^ 7151) * 1.5;
      if (score > bestScore) { bestScore = score; pick1 = i; }
    }
    if (pick1 >= 0) {
      const wx = candX[pick1], wz = candZ[pick1];
      const tx = wfAnchor ? wfAnchor.x : sx + 0.5;
      const tz = wfAnchor ? wfAnchor.z : sz + 0.5;
      this.pushCampShrineEntry(1, wx, candY[pick1], wz, Math.atan2(tx - (wx + 0.5), tz - (wz + 0.5)), 1.0, false);
    }

    // 2. Frost Lantern Camp on Frostpeak / cold highland
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick1 >= 0 && (wx - candX[pick1]) ** 2 + (wz - candZ[pick1]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 11.0) * 2.0;
      } else {
        score += (dx >= 0 && dz <= 0 ? 22 : 6) - Math.abs(dist - 34) * 0.55;
      }
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone) score += 15;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += Math.min(16, Math.max(-4, (sy - spawnY) * 1.2));
      score += hash01(wx, sy, wz, this.seed ^ 7193) * 1.5;
      if (score > bestScore) { bestScore = score; pick2 = i; }
    }
    if (pick2 >= 0) {
      const wx = candX[pick2], wz = candZ[pick2];
      this.pushCampShrineEntry(2, wx, candY[pick2], wz, Math.atan2(sx - wx, sz - wz), 1.0, false);
    }

    // 3. Eclipse Remembrance Altar near Void Spire / Rift border
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pick1 >= 0 && (wx - candX[pick1]) ** 2 + (wz - candZ[pick1]) ** 2 < minSepSq) continue;
      if (pick2 >= 0 && (wx - candX[pick2]) ** 2 + (wz - candZ[pick2]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 11.0) * 2.0;
      } else {
        score += (dx <= 0 && dz <= 0 ? 22 : 6) - Math.abs(dist - 36) * 0.55;
      }
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone) score += 14;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 7237) * 1.5;
      if (score > bestScore) { bestScore = score; pick3 = i; }
    }
    if (pick3 >= 0) {
      const wx = candX[pick3], wz = candZ[pick3];
      this.pushCampShrineEntry(3, wx, candY[pick3], wz, Math.atan2(sx - wx, sz - wz), 1.0, false);
    }
  }

  private rebuildHollowCampShrines(): void {
    const w = this.world;
    let ax = Math.floor(this.campShrineArrivalX);
    let ay = Math.floor(this.campShrineArrivalY);
    let az = Math.floor(this.campShrineArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.csCandX;
    const candY = this.csCandY;
    const candZ = this.csCandZ;
    const candSurf = this.csCandSurf;
    let nCand = 0;

    for (let dz = -34; dz <= 34 && nCand < CAMP_SHRINE_MAX_CANDIDATES; dz += 2) {
      for (let dx = -34; dx <= 34 && nCand < CAMP_SHRINE_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 9 * 9 || d2 > 34 * 34) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.0 * 4.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.0 * 5.0)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 11 * 11;
    let pickA = -1, pickB = -1;

    // 4. Eclipse Remembrance Altar on safe solid Hollow floor
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 28 - Math.abs(dist - 14) * 1.15 - Math.abs(sy - ay) * 1.8;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 7283) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushCampShrineEntry(4, wx, candY[pickA], wz, Math.atan2(ax - wx, az - wz), 1.0, false);
    }

    // 5. Hearth Bonfire Shrine on opposite Hollow sanctuary ledge
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 28 - Math.abs(dist - 19) * 1.1 - Math.abs(sy - ay) * 1.8;
      if (pickA >= 0) {
        const dot = (wx - ax) * (candX[pickA] - ax) + (wz - az) * (candZ[pickA] - az);
        if (dot < 0) score += 16;
      }
      if (surf === B.scoria || surf === B.stone_bricks || surf === B.stone) score += 10;
      score += hash01(wx, sy, wz, this.seed ^ 7321) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushCampShrineEntry(5, wx, candY[pickB], wz, Math.atan2(ax - wx, az - wz), 1.0, false);
    }
  }

  private rebuildSkyCampShrines(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.campShrineArrivalX);
    let az = Math.floor(this.campShrineArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.csCandX;
    const candY = this.csCandY;
    const candZ = this.csCandZ;
    const candSurf = this.csCandSurf;
    const candSlope = this.csCandSlope;
    const candFlat2 = this.csCandFlat2;
    let nCand = 0;

    for (let dz = -38; dz <= 38 && nCand < CAMP_SHRINE_MAX_CANDIDATES; dz += 2) {
      for (let dx = -38; dx <= 38 && nCand < CAMP_SHRINE_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 38 * 38) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.5 * 5.5)) continue;

        const sy = this.sampleCampShrineColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 12 * 12;
    let pickA = -1, pickB = -1;

    // 6. Sky Windchime Perch on Sky-Island Citadel terrace
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 20) * 1.1;
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 7369) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushCampShrineEntry(6, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), 1.0, false);
    }

    // 7. Frost Lantern Camp on opposite Sky outpost terrace
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 24) * 1.05;
      if (pickA >= 0) {
        const dot = (wx - cx) * (candX[pickA] - cx) + (wz - cz) * (candZ[pickA] - cz);
        if (dot < 0) score += 16;
      }
      if (surf === B.skyturf || surf === B.snow || surf === B.stone_bricks || surf === B.stone) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 7411) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushCampShrineEntry(7, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), 1.0, false);
    }
  }

  // ---- GuildWorkshopsView (Sculpted Master Guild Crafting Stations & Proximity Activation) --------

  private resetGuildWorkshopSync(ax: number, ay: number, az: number): void {
    this.guildWorkshopEntries.length = 0;
    this.guildWorkshopSyncT = 0;
    this.guildWorkshopLastX = NaN;
    this.guildWorkshopLastZ = NaN;
    this.guildWorkshopLastDim = -1;
    this.guildWorkshopLastAnchorSig = -1;
    this.guildWorkshopArrivalX = ax;
    this.guildWorkshopArrivalY = ay;
    this.guildWorkshopArrivalZ = az;
  }

  private sampleGuildWorkshopColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearGuildWorkshop(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.guildWorkshopEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private findTownMarketByKind(kind: TownMarketKind): TownMarketEntry | null {
    const list = this.townMarketEntries;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind === kind) return list[i];
    }
    return null;
  }

  private pushGuildWorkshopEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale: number,
    showcaseActive: boolean,
    px: number,
    py: number,
    pz: number,
  ): void {
    const slot = this.guildWorkshopEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    const dx = px - slot.x;
    const dz = pz - slot.z;
    const near = dx * dx + dz * dz <= GUILD_WORKSHOP_ACTIVE_RANGE_SQ && Math.abs(py - slot.y) <= 4.0;
    slot.active = showcaseActive || near;
    slot.snapIntensity = showcaseActive;
    this.guildWorkshopEntries.push(slot);
  }

  /**
   * Drives smooth crafting-station activation (`active: true` within ~6.5m) with zero allocations.
   * Keeps the Sanctuary Smithy showcase `ow_workshop_runesmith_forge` permanently active.
   */
  private updateGuildWorkshopProximity(px: number, py: number, pz: number): void {
    const list = this.guildWorkshopEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.id === 'ow_workshop_runesmith_forge') {
        if (!e.active) {
          e.active = true;
          e.snapIntensity = false;
          this.guildWorkshopsView.setWorkshop(e);
        }
        continue;
      }
      const dx = px - e.x;
      const dz = pz - e.z;
      const shouldActive = dx * dx + dz * dz <= GUILD_WORKSHOP_ACTIVE_RANGE_SQ && Math.abs(py - e.y) <= 4.0;
      if (shouldActive !== e.active) {
        e.active = shouldActive;
        e.snapIntensity = false;
        const inst: GuildWorkshopInstance = e;
        this.guildWorkshopsView.setWorkshop(inst);
      }
    }
  }

  /**
   * Zero-allocation deterministic Master Guild Workshops placement, proximity activation & distance culling.
   * Overworld (`dim === 0`, 3 slots): `runesmith_hearth_forge` (Sanctuary Smithy showcase active),
   * `alchemist_distillery_bench` (Apothecary Quarter), `starweaver_loom_frame` (Sanctuary artisan terrace).
   * The Hollow (`dim === 1`, 1 slot): `void_transmuter_caldera` on safe Crucible annex floor (`sy >= 31`).
   * Sky Islands (`dim === 2`, 2 slots): `starweaver_loom_frame` (Citadel gallery) + `void_transmuter_caldera`
   * (upper sky sanctuary, `sy >= 24`).
   */
  private updateGuildWorkshops(vdt: number, px: number, py: number, pz: number): void {
    this.guildWorkshopSyncT -= vdt;
    const dx = px - this.guildWorkshopLastX;
    const dz = pz - this.guildWorkshopLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= GUILD_WORKSHOP_MOVE_SQ;
    const dimChanged = this.guildWorkshopLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 15) |
      ((this.portalGatewayEntries.length & 15) << 4) |
      ((this.shrineMonumentEntries.length & 15) << 8) |
      ((this.townMarketEntries.length & 15) << 12) |
      ((this.biomeRuinEntries.length & 15) << 16) |
      ((this.dungeonTrapEntries.length & 15) << 20) |
      ((this.treasureChestEntries.length & 15) << 24) |
      ((this.campShrineEntries.length & 15) << 28);
    const anchorsChanged = anchorSig !== this.guildWorkshopLastAnchorSig;

    this.guildWorkshopPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.guildWorkshopSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.guildWorkshopEntries);
      this.guildWorkshopsView.group.visible = vis;
      if (vis) {
        this.updateGuildWorkshopProximity(px, py, pz);
        this.guildWorkshopsView.update(vdt, this.time, this.guildWorkshopPlayerPos);
      }
      return;
    }

    this.guildWorkshopSyncT = GUILD_WORKSHOP_SYNC_INTERVAL;
    this.guildWorkshopLastX = px;
    this.guildWorkshopLastZ = pz;
    this.guildWorkshopLastDim = this.dim;
    this.guildWorkshopLastAnchorSig = anchorSig;

    this.guildWorkshopEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldGuildWorkshops(px, py, pz);
    } else if (this.dim === 1) {
      this.rebuildHollowGuildWorkshops(px, py, pz);
    } else if (this.dim === 2) {
      this.rebuildSkyGuildWorkshops(px, py, pz);
    }

    if (this.guildWorkshopEntries.length > 0 || this.guildWorkshopsView.activeCount() > 0) {
      const entries: readonly GuildWorkshopInstance[] = this.guildWorkshopEntries;
      this.guildWorkshopsView.syncWorkshops(entries, vdt, this.time, this.guildWorkshopPlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(this.guildWorkshopEntries);
    this.guildWorkshopsView.group.visible = vis;
    if (vis) {
      this.updateGuildWorkshopProximity(px, py, pz);
    }
  }

  private rebuildOverworldGuildWorkshops(px: number, py: number, pz: number): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    const smithyAnchor = this.findTownMarketByKind('blacksmith_stall');
    const apothAnchor = this.findTownMarketByKind('apothecary_cart');
    const artisanAnchor =
      this.findTownMarketByKind('relic_curio_stand') ??
      this.findTownMarketByKind('cartographer_kiosk');

    // 3 Overworld Sanctuary quarter workshops:
    //   0: runesmith_hearth_forge (NE Sanctuary Smithy plaza, showcase active: true)
    //   1: alchemist_distillery_bench (SE Apothecary Quarter)
    //   2: starweaver_loom_frame (NW/SW Sanctuary artisan terrace)
    for (let s = 0; s < 3; s++) {
      const anchor = s === 0 ? smithyAnchor : s === 1 ? apothAnchor : artisanAnchor;
      const qdx = s === 0 ? 1 : s === 1 ? 1 : -1;
      const qdz = s === 0 ? -1 : s === 1 ? 1 : -1;
      const idealDist = s === 0 ? 16.5 : s === 1 ? 18.0 : 19.5;
      let bestX = 0;
      let bestY = -1;
      let bestZ = 0;
      let bestScore = -1e9;

      for (let pass = 0; pass < 2 && bestY < 0; pass++) {
        const minR = pass === 0 ? 12 : 11;
        const maxR = pass === 0 ? 25 : 34;
        const maxDy = pass === 0 ? 5 : 9;
        const minR2 = minR * minR;
        const maxR2 = maxR * maxR;
        const step = pass === 0 ? 1 : 2;

        for (let dz = -maxR; dz <= maxR; dz += step) {
          for (let dx = -maxR; dx <= maxR; dx += step) {
            const d2 = dx * dx + dz * dz;
            if (d2 < minR2 || d2 > maxR2) continue;
            const wx = hsx + dx;
            const wz = hsz + dz;

            // Clear of spawn center, reliquary, market stalls, ruins, traps, chests, camp shrines, portals, statues
            const wdx = wx - sx;
            const wdz = wz - sz;
            if (wdx * wdx + wdz * wdz < 10.5 * 10.5) continue;
            if (this.isNearReliquary(wx, wz, 5.2 * 5.2)) continue;
            if (this.isNearTownMarket(wx, wz, 5.8 * 5.8)) continue;
            if (this.isNearWayfarerStructure(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearPortalGateway(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearShrineMonument(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearGuardianStatue(wx, wz, 5.0 * 5.0)) continue;
            if (this.isNearRitualBanner(wx, wz, 3.8 * 3.8)) continue;
            if (this.isNearBiomeRuin(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearDungeonTrap(wx, wz, 5.5 * 5.5)) continue;
            if (this.isNearTreasureChest(wx, wz, 5.0 * 5.0)) continue;
            if (this.isNearCampShrine(wx, wz, 5.5 * 5.5)) continue;
            if (this.isNearGuildWorkshop(wx, wz, 9.0 * 9.0)) continue;

            const sy = this.sampleGuildWorkshopColumn(wx, wz);
            if (sy < 0) continue;
            const elevDiff = Math.abs(sy - spawnY);
            if (elevDiff > maxDy) continue;

            const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
            if (slope < 0) continue;
            const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
            const dist = Math.sqrt(d2);
            const surf = w.getBlock(wx, sy, wz);

            let score = 26 - Math.abs(dist - idealDist) * 1.35 - elevDiff * 2.0;
            if (anchor) {
              const adist = Math.hypot(wx + 0.5 - anchor.x, wz + 0.5 - anchor.z);
              score += 28 - Math.abs(adist - 7.8) * 1.9;
            }
            if (dx * qdx > 0 && dz * qdz > 0) score += 24;
            else if (dx * qdx > 0 || dz * qdz > 0) score += 8;
            if (s === 2 && sy >= spawnY) score += Math.min(8, (sy - spawnY) * 2.5);
            if (slope === 0) score += 16;
            if (flat2) score += 14;
            if (
              surf === B.stone_bricks ||
              surf === B.cobble ||
              surf === B.grass ||
              surf === B.dirt ||
              surf === B.sand ||
              surf === B.stone
            ) {
              score += 7;
            }
            score += hash01(wx, sy, wz, this.seed ^ ((s + 1) * 7621)) * 1.4;

            if (score > bestScore) {
              bestScore = score;
              bestX = wx;
              bestY = sy;
              bestZ = wz;
            }
          }
        }
      }

      if (bestY >= 0) {
        const yaw = Math.atan2(hsx + 0.5 - (bestX + 0.5), hsz + 0.5 - (bestZ + 0.5));
        this.pushGuildWorkshopEntry(s, bestX, bestY, bestZ, yaw, 1.0, s === 0, px, py, pz);
      }
    }
  }

  private rebuildHollowGuildWorkshops(px: number, py: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.guildWorkshopArrivalX);
    let ay = Math.floor(this.guildWorkshopArrivalY);
    let az = Math.floor(this.guildWorkshopArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.gwCandX;
    const candY = this.gwCandY;
    const candZ = this.gwCandZ;
    const candSurf = this.gwCandSurf;
    let nCand = 0;

    for (let dz = -34; dz <= 34 && nCand < GUILD_WORKSHOP_MAX_CANDIDATES; dz += 2) {
      for (let dx = -34; dx <= 34 && nCand < GUILD_WORKSHOP_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 10 * 10 || d2 > 34 * 34) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.2 * 4.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.8 * 5.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearCampShrine(wx, wz, 6.0 * 6.0)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Void Transmuter Caldera on safe Hollow Crucible annex floor (`sy >= 31`)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 16.5) * 1.15 - Math.abs(sy - ay) * 1.8;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 7717) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], wz = candZ[pick];
      this.pushGuildWorkshopEntry(3, wx, candY[pick], wz, Math.atan2(ax - wx, az - wz), 1.0, false, px, py, pz);
    }
  }

  private rebuildSkyGuildWorkshops(px: number, py: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.guildWorkshopArrivalX);
    let az = Math.floor(this.guildWorkshopArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.gwCandX;
    const candY = this.gwCandY;
    const candZ = this.gwCandZ;
    const candSurf = this.gwCandSurf;
    const candSlope = this.gwCandSlope;
    const candFlat2 = this.gwCandFlat2;
    let nCand = 0;

    for (let dz = -40; dz <= 40 && nCand < GUILD_WORKSHOP_MAX_CANDIDATES; dz += 2) {
      for (let dx = -40; dx <= 40 && nCand < GUILD_WORKSHOP_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 40 * 40) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearCampShrine(wx, wz, 6.0 * 6.0)) continue;

        const sy = this.sampleGuildWorkshopColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 13 * 13;
    let pickA = -1, pickB = -1;

    // 4. Starweaver Loom Frame on Sky-Island Citadel gallery (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 19.5) * 1.1;
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 11;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 7753) * 1.5;
      if (score > bestScore) { bestScore = score; pickA = i; }
    }
    if (pickA >= 0) {
      const wx = candX[pickA], wz = candZ[pickA];
      this.pushGuildWorkshopEntry(4, wx, candY[pickA], wz, Math.atan2(cx - wx, cz - wz), 1.0, false, px, py, pz);
    }

    // 5. Void Transmuter Caldera on upper sky sanctuary (`sy >= 24`)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickA >= 0 && (wx - candX[pickA]) ** 2 + (wz - candZ[pickA]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 28 - Math.abs(dist - 25.0) * 1.0 + Math.min(14, (sy - 24) * 0.45);
      if (pickA >= 0) {
        const dot = (wx - cx) * (candX[pickA] - cx) + (wz - cz) * (candZ[pickA] - cz);
        if (dot < 0) score += 16;
      }
      if (surf === B.stone_bricks || surf === B.stone || surf === B.skyturf || surf === B.snow) score += 10;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 7793) * 1.5;
      if (score > bestScore) { bestScore = score; pickB = i; }
    }
    if (pickB >= 0) {
      const wx = candX[pickB], wz = candZ[pickB];
      this.pushGuildWorkshopEntry(5, wx, candY[pickB], wz, Math.atan2(cx - wx, cz - wz), 1.0, false, px, py, pz);
    }
  }

  // ---- TrophyMonumentsView (Sculpted Domain Boss Trophy Monuments & Claim Progression) -----------

  private resetTrophyMonumentSync(ax: number, ay: number, az: number, clearClaimed: boolean): void {
    this.trophyMonumentEntries.length = 0;
    if (clearClaimed) this.claimedTrophyMonumentKinds.clear();
    this.trophyMonumentSyncT = 0;
    this.trophyMonumentLastX = NaN;
    this.trophyMonumentLastZ = NaN;
    this.trophyMonumentLastDim = -1;
    this.trophyMonumentLastAnchorSig = -1;
    this.trophyMonumentArrivalX = ax;
    this.trophyMonumentArrivalY = ay;
    this.trophyMonumentArrivalZ = az;
  }

  private sampleTrophyMonumentColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearTrophyMonument(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.trophyMonumentEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private hasInventoryTrophyItem(itemKey: string): boolean {
    const inv = this.invc.inv;
    const slots = inv.slots;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (s && s.n > 0 && s.k === itemKey) return true;
    }
    const acc = inv.acc;
    for (let i = 0; i < acc.length; i++) {
      const s = acc[i];
      if (s && s.n > 0 && s.k === itemKey) return true;
    }
    return false;
  }

  private resolveBossTrophyMonumentKind(bossKey?: string): TrophyMonumentKind | null {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_sovereign':
      case 'b_seraph':
      case 'b_arbiter':
      case 'b_maw':
        return 'solar_seraph_plinth';
      case 'b_glacies':
      case 'b_warden':
        return 'glacial_sovereign_plinth';
      case 'b_tempest':
      case 'b_regent':
      case 'b_harrier':
      case 'b_luminarch':
        return 'tempest_dragon_plinth';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_plinth';
      default:
        return null;
    }
  }

  private resolveTrophyMonumentClaimed(id: string, kind: TrophyMonumentKind): boolean {
    // Pre-claim Sanctuary Solar Seraph showcase monument so Hall of Triumph radiates immediately
    if (id === 'ow_trophy_solar_seraph') return true;
    if (this.claimedTrophyMonumentKinds.has(kind)) return true;
    const flags = this.flags;
    const kills = this.bossKillCount;
    switch (kind) {
      case 'solar_seraph_plinth':
        return (
          flags.has('domain:solar') ||
          flags.has('boss:8') ||
          (kills.get('b_ignis') ?? 0) > 0 ||
          (kills.get('b_sovereign') ?? 0) > 0 ||
          (kills.get('b_seraph') ?? 0) > 0 ||
          (kills.get('b_arbiter') ?? 0) > 0 ||
          this.hasInventoryTrophyItem('trophy_ignis') ||
          (this.awakening !== null && this.awakening.act >= 3)
        );
      case 'glacial_sovereign_plinth':
        return (
          flags.has('domain:frost') ||
          flags.has('boss:3') ||
          (kills.get('b_glacies') ?? 0) > 0 ||
          (kills.get('b_warden') ?? 0) > 0 ||
          this.hasInventoryTrophyItem('trophy_glacies') ||
          (this.awakening !== null && this.awakening.act >= 2 && this.awakening.done >= 2)
        );
      case 'tempest_dragon_plinth':
        return (
          flags.has('domain:tempest') ||
          flags.has('boss:5') ||
          (kills.get('b_tempest') ?? 0) > 0 ||
          (kills.get('b_regent') ?? 0) > 0 ||
          (kills.get('b_harrier') ?? 0) > 0 ||
          this.hasInventoryTrophyItem('trophy_tempest') ||
          (this.awakening !== null && this.awakening.act >= 2 && this.awakening.done >= 3)
        );
      case 'nightlord_eclipse_plinth':
        return (
          flags.has('domain:void') ||
          flags.has('domain:moonsword') ||
          flags.has('boss:7') ||
          (kills.get('b_void') ?? 0) > 0 ||
          (kills.get('b_eclipse') ?? 0) > 0 ||
          (kills.get('b_abyssal') ?? 0) > 0 ||
          (kills.get('b_hart') ?? 0) > 0 ||
          this.hasInventoryTrophyItem('trophy_void') ||
          this.hasInventoryTrophyItem('trophy_eclipse') ||
          (this.awakening !== null && this.awakening.act >= 3 && this.awakening.done >= this.awakening.total && this.awakening.total > 0)
        );
    }
  }

  private emitTrophyMonumentCelebration(e: MutableTrophyMonumentEntry): void {
    const pCol = TROPHY_MONUMENT_SPARKLE_COLOR[e.kind];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const rad = 0.65 + (k % 2) * 0.35;
      this.particles.spawn(
        e.x + Math.cos(a) * rad,
        e.y + 1.35 + (k % 3) * 0.35,
        e.z + Math.sin(a) * rad,
        Math.cos(a) * 1.15,
        1.65 + (k % 3) * 0.45,
        Math.sin(a) * 1.15,
        0.85,
        0.13,
        pCol,
        0.95,
        2,
      );
    }
  }

  /** Claims the matching Domain Boss Trophy Monument and triggers manifestation + sparkles if mounted. */
  private claimTrophyMonumentForBoss(bossKey?: string): void {
    const kind = this.resolveBossTrophyMonumentKind(bossKey);
    if (!kind) return;
    this.claimedTrophyMonumentKinds.add(kind);
    const list = this.trophyMonumentEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.kind === kind && !e.claimed) {
        e.claimed = true;
        e.snapClaim = false;
        const inst: TrophyMonumentInstance = e;
        this.trophyMonumentsView.setMonument(inst);
        this.emitTrophyMonumentCelebration(e);
      }
    }
  }

  /**
   * Checks mounted monuments for live dormant -> claimed progression transitions (domain flags,
   * trophy items, boss kills, awakening milestones) with zero per-frame heap allocations.
   */
  private syncTrophyMonumentClaimStates(): void {
    const list = this.trophyMonumentEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.claimed) continue;
      if (this.resolveTrophyMonumentClaimed(e.id, e.kind)) {
        e.claimed = true;
        e.snapClaim = false;
        const inst: TrophyMonumentInstance = e;
        this.trophyMonumentsView.setMonument(inst);
        this.emitTrophyMonumentCelebration(e);
      }
    }
  }

  private pushTrophyMonumentEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.trophyMonumentEntryPool[slotIdx];
    const wasClaimed = slot.claimed;
    const nextClaimed = this.resolveTrophyMonumentClaimed(slot.id, slot.kind);
    const activeIds = this.trophyMonumentsView.getActiveIds();
    let alreadyMounted = false;
    for (let i = 0; i < activeIds.length; i++) {
      if (activeIds[i] === slot.id) {
        alreadyMounted = true;
        break;
      }
    }
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.claimed = nextClaimed;
    slot.snapClaim = alreadyMounted && !wasClaimed && nextClaimed ? false : undefined;
    this.trophyMonumentEntries.push(slot);
    if (alreadyMounted && !wasClaimed && nextClaimed) {
      this.emitTrophyMonumentCelebration(slot);
    }
  }

  /**
   * Zero-allocation deterministic Hall of Triumph Trophy Monuments placement, live claim updates & culling.
   * Overworld (`dim === 0`, 4 slots): Sanctuary Hall of Triumph semicircle of all 4 Domain Boss monuments
   * (`solar_seraph_plinth` pre-claimed showcase + `glacial_sovereign_plinth`, `tempest_dragon_plinth`,
   * `nightlord_eclipse_plinth`).
   * The Hollow (`dim === 1`, 1 slot): Grand `nightlord_eclipse_plinth` on safe floor (`sy >= 31`).
   * Sky Islands (`dim === 2`, 1 slot): Grand `solar_seraph_plinth` on Sky Citadel terrace (`sy >= 24`).
   */
  private updateTrophyMonuments(vdt: number, px: number, py: number, pz: number): void {
    this.trophyMonumentSyncT -= vdt;
    const dx = px - this.trophyMonumentLastX;
    const dz = pz - this.trophyMonumentLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= TROPHY_MONUMENT_MOVE_SQ;
    const dimChanged = this.trophyMonumentLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 7) |
      ((this.portalGatewayEntries.length & 7) << 3) |
      ((this.shrineMonumentEntries.length & 7) << 6) |
      ((this.townMarketEntries.length & 7) << 9) |
      ((this.biomeRuinEntries.length & 7) << 12) |
      ((this.dungeonTrapEntries.length & 7) << 15) |
      ((this.treasureChestEntries.length & 7) << 18) |
      ((this.campShrineEntries.length & 7) << 21) |
      ((this.guildWorkshopEntries.length & 7) << 24) |
      ((this.guardianStatueEntries.length & 7) << 27);
    const anchorsChanged = anchorSig !== this.trophyMonumentLastAnchorSig;

    this.trophyMonumentPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.trophyMonumentSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.trophyMonumentEntries);
      this.trophyMonumentsView.group.visible = vis;
      if (vis) {
        this.syncTrophyMonumentClaimStates();
        this.trophyMonumentsView.update(vdt, this.time, this.trophyMonumentPlayerPos);
      }
      return;
    }

    this.trophyMonumentSyncT = TROPHY_MONUMENT_SYNC_INTERVAL;
    this.trophyMonumentLastX = px;
    this.trophyMonumentLastZ = pz;
    this.trophyMonumentLastDim = this.dim;
    this.trophyMonumentLastAnchorSig = anchorSig;

    this.trophyMonumentEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldTrophyMonuments();
    } else if (this.dim === 1) {
      this.rebuildHollowTrophyMonuments();
    } else if (this.dim === 2) {
      this.rebuildSkyTrophyMonuments(px, pz);
    }

    if (this.trophyMonumentEntries.length > 0 || this.trophyMonumentsView.activeCount() > 0) {
      const entries: readonly TrophyMonumentInstance[] = this.trophyMonumentEntries;
      this.trophyMonumentsView.syncMonuments(entries, vdt, this.time, this.trophyMonumentPlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(this.trophyMonumentEntries);
    this.trophyMonumentsView.group.visible = vis;
    if (vis) {
      this.syncTrophyMonumentClaimStates();
    }
  }

  private rebuildOverworldTrophyMonuments(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);
    const idealArcR = 16.5;

    // 4 Domain Boss Trophy Monuments in a stately Sanctuary Hall of Triumph semicircle (north arc)
    for (let s = 0; s < 4; s++) {
      const arcAngle = TROPHY_MONUMENT_HALL_ANGLES[s];
      const targetX = hsx + Math.sin(arcAngle) * idealArcR;
      const targetZ = hsz - Math.cos(arcAngle) * idealArcR;
      let bestX = 0;
      let bestY = -1;
      let bestZ = 0;
      let bestScore = -1e9;

      for (let pass = 0; pass < 2 && bestY < 0; pass++) {
        const minR = pass === 0 ? 11 : 10;
        const maxR = pass === 0 ? 25 : 34;
        const maxDy = pass === 0 ? 5 : 9;
        const minR2 = minR * minR;
        const maxR2 = maxR * maxR;
        const step = pass === 0 ? 1 : 2;

        for (let dz = -maxR; dz <= maxR; dz += step) {
          for (let dx = -maxR; dx <= maxR; dx += step) {
            const d2 = dx * dx + dz * dz;
            if (d2 < minR2 || d2 > maxR2) continue;
            const wx = hsx + dx;
            const wz = hsz + dz;

            // Keep cleanly clear of spawn, reliquary, market stalls, workshops, statues, banners, ruins, traps, chests, camp shrines
            const wdx = wx - sx;
            const wdz = wz - sz;
            if (wdx * wdx + wdz * wdz < 10.5 * 10.5) continue;
            if (this.isNearReliquary(wx, wz, 5.2 * 5.2)) continue;
            if (this.isNearTownMarket(wx, wz, 5.8 * 5.8)) continue;
            if (this.isNearGuildWorkshop(wx, wz, 5.8 * 5.8)) continue;
            if (this.isNearWayfarerStructure(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearPortalGateway(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearShrineMonument(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearGuardianStatue(wx, wz, 5.2 * 5.2)) continue;
            if (this.isNearRitualBanner(wx, wz, 3.8 * 3.8)) continue;
            if (this.isNearBiomeRuin(wx, wz, 6.0 * 6.0)) continue;
            if (this.isNearDungeonTrap(wx, wz, 5.5 * 5.5)) continue;
            if (this.isNearTreasureChest(wx, wz, 5.0 * 5.0)) continue;
            if (this.isNearCampShrine(wx, wz, 5.5 * 5.5)) continue;
            if (this.isNearTrophyMonument(wx, wz, 5.8 * 5.8)) continue;

            const sy = this.sampleTrophyMonumentColumn(wx, wz);
            if (sy < 0) continue;
            const elevDiff = Math.abs(sy - spawnY);
            if (elevDiff > maxDy) continue;

            const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
            if (slope < 0) continue;
            const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
            const dist = Math.sqrt(d2);
            const targetDist = Math.hypot(wx - targetX, wz - targetZ);
            const surf = w.getBlock(wx, sy, wz);

            let score = 42 - targetDist * 2.1 - Math.abs(dist - idealArcR) * 0.9 - elevDiff * 2.0;
            if (dz < 0) score += 10;
            if (slope === 0) score += 16;
            if (flat2) score += 14;
            if (
              surf === B.stone_bricks ||
              surf === B.cobble ||
              surf === B.grass ||
              surf === B.dirt ||
              surf === B.sand ||
              surf === B.stone
            ) {
              score += 7;
            }
            score += hash01(wx, sy, wz, this.seed ^ ((s + 1) * 8123)) * 1.4;

            if (score > bestScore) {
              bestScore = score;
              bestX = wx;
              bestY = sy;
              bestZ = wz;
            }
          }
        }
      }

      if (bestY >= 0) {
        // Face front bronze tribute plaque (+Z local) inward toward Sanctuary plaza hub
        const yaw = Math.atan2(hsx + 0.5 - (bestX + 0.5), hsz + 0.5 - (bestZ + 0.5));
        this.pushTrophyMonumentEntry(s, bestX, bestY, bestZ, yaw, 1.0);
      }
    }
  }

  private rebuildHollowTrophyMonuments(): void {
    const w = this.world;
    let ax = Math.floor(this.trophyMonumentArrivalX);
    let ay = Math.floor(this.trophyMonumentArrivalY);
    let az = Math.floor(this.trophyMonumentArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.tmCandX;
    const candY = this.tmCandY;
    const candZ = this.tmCandZ;
    const candSurf = this.tmCandSurf;
    let nCand = 0;

    for (let dz = -34; dz <= 34 && nCand < TROPHY_MONUMENT_MAX_CANDIDATES; dz += 2) {
      for (let dx = -34; dx <= 34 && nCand < TROPHY_MONUMENT_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 10 * 10 || d2 > 34 * 34) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.2 * 4.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 5.8 * 5.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearCampShrine(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 6.5 * 6.5)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 4. Grand Nightlord Eclipse Plinth mirror on safe Hollow floor (`sy >= 31`)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 17.5) * 1.1 - Math.abs(sy - ay) * 1.8;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 8219) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], wz = candZ[pick];
      this.pushTrophyMonumentEntry(4, wx, candY[pick], wz, Math.atan2(ax - wx, az - wz), 1.08);
    }
  }

  private rebuildSkyTrophyMonuments(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.trophyMonumentArrivalX);
    let az = Math.floor(this.trophyMonumentArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.tmCandX;
    const candY = this.tmCandY;
    const candZ = this.tmCandZ;
    const candSurf = this.tmCandSurf;
    const candSlope = this.tmCandSlope;
    const candFlat2 = this.tmCandFlat2;
    let nCand = 0;

    for (let dz = -40; dz <= 40 && nCand < TROPHY_MONUMENT_MAX_CANDIDATES; dz += 2) {
      for (let dx = -40; dx <= 40 && nCand < TROPHY_MONUMENT_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 40 * 40) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.5 * 4.5)) continue;
        if (this.isNearBiomeRuin(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearCampShrine(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 6.5 * 6.5)) continue;

        const sy = this.sampleTrophyMonumentColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 5. Grand Solar Seraph Plinth mirror on Sky Islands Citadel terrace (`sy >= 24`)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 30 - Math.abs(dist - 20.0) * 1.05 + Math.min(10, (sy - 24) * 0.35);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 11;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 8291) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], wz = candZ[pick];
      this.pushTrophyMonumentEntry(5, wx, candY[pick], wz, Math.atan2(cx - wx, cz - wz), 1.05);
    }
  }

  // ---- WaybeaconsView (Sculpted Horizon Signal Waybeacons & Discovery Ignition) -----------------

  private resetWaybeaconSync(ax: number, ay: number, az: number, clearDiscovered: boolean): void {
    this.waybeaconEntries.length = 0;
    if (clearDiscovered) {
      this.litWaybeaconIds.clear();
      this.celebratedWaybeaconIds.clear();
      this.litWaybeaconIds.add('ow_waybeacon_dawn_lighthouse');
      this.celebratedWaybeaconIds.add('ow_waybeacon_dawn_lighthouse');
    }
    this.waybeaconSyncT = 0;
    this.waybeaconLastX = NaN;
    this.waybeaconLastZ = NaN;
    this.waybeaconLastDim = -1;
    this.waybeaconLastAnchorSig = -1;
    this.waybeaconArrivalX = ax;
    this.waybeaconArrivalY = ay;
    this.waybeaconArrivalZ = az;
  }

  private sampleWaybeaconColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const topClear = this.world.getBlock(wx, sy + 6, wz);
    if (T_SOLID[topClear] || T_LIQUID[topClear]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearWaybeacon(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.waybeaconEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private isNearCoastalWater(wx: number, sy: number, wz: number): boolean {
    const w = this.world;
    for (let dz = -6; dz <= 6; dz += 3) {
      for (let dx = -6; dx <= 6; dx += 3) {
        if (dx === 0 && dz === 0) continue;
        const ty = w.topY(wx + dx, wz + dz);
        if (ty >= 2 && ty <= sy + 1 && w.getBlock(wx + dx, ty, wz + dz) === B.water) {
          return true;
        }
      }
    }
    return false;
  }

  private resolveWaybeaconBossLit(id: string, kind: WaybeaconKind): boolean {
    if (id === 'ow_waybeacon_dawn_lighthouse') return true;
    if (this.litWaybeaconIds.has(id)) return true;
    const flags = this.flags;
    const kills = this.bossKillCount;
    switch (kind) {
      case 'frost_aurora_spire':
        return (
          flags.has('domain:frost') ||
          flags.has('boss:3') ||
          (kills.get('b_glacies') ?? 0) > 0 ||
          (kills.get('b_warden') ?? 0) > 0 ||
          (this.awakening !== null && this.awakening.act >= 2 && this.awakening.done >= 2)
        );
      case 'eclipse_omen_monolith':
        return (
          flags.has('domain:void') ||
          flags.has('domain:moonsword') ||
          flags.has('boss:7') ||
          (id === 'hollow_waybeacon_eclipse_omen' && flags.has('boss:4')) ||
          (kills.get('b_void') ?? 0) > 0 ||
          (kills.get('b_eclipse') ?? 0) > 0 ||
          (kills.get('b_abyssal') ?? 0) > 0 ||
          (kills.get('b_hart') ?? 0) > 0
        );
      case 'sky_citadel_orrery':
        return (
          flags.has('domain:tempest') ||
          flags.has('domain:solar') ||
          flags.has('boss:5') ||
          flags.has('boss:8') ||
          (kills.get('b_tempest') ?? 0) > 0 ||
          (kills.get('b_regent') ?? 0) > 0 ||
          (kills.get('b_harrier') ?? 0) > 0 ||
          (kills.get('b_luminarch') ?? 0) > 0 ||
          (kills.get('b_seraph') ?? 0) > 0 ||
          (kills.get('b_sovereign') ?? 0) > 0
        );
      case 'dawn_lighthouse_beacon':
        return (
          flags.has('domain:solar') ||
          flags.has('boss:5') ||
          flags.has('boss:8') ||
          (kills.get('b_ignis') ?? 0) > 0 ||
          (kills.get('b_sovereign') ?? 0) > 0 ||
          (kills.get('b_seraph') ?? 0) > 0 ||
          (kills.get('b_arbiter') ?? 0) > 0
        );
    }
  }

  private emitWaybeaconIgnitionPulse(e: MutableWaybeaconEntry): void {
    if (this.celebratedWaybeaconIds.has(e.id)) return;
    this.celebratedWaybeaconIds.add(e.id);
    if (this.ready) {
      const pitch =
        e.kind === 'frost_aurora_spire' ? 1.08 :
        e.kind === 'eclipse_omen_monolith' ? 0.92 :
        e.kind === 'sky_citadel_orrery' ? 1.04 :
        1.0;
      this.audio.playWaybeaconIgnite(0.86, pitch, this.setAudioPos3(e.x, e.y + 3.0, e.z));
    }
    const pCol = WAYBEACON_SPARK_COLOR[e.kind];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const rad = 0.85 + (k % 2) * 0.35;
      this.particles.spawn(
        e.x + Math.cos(a) * rad,
        e.y + 3.15 + (k % 3) * 0.45,
        e.z + Math.sin(a) * rad,
        Math.cos(a) * 1.15,
        1.55 + (k % 3) * 0.45,
        Math.sin(a) * 1.15,
        0.95,
        0.13,
        pCol,
        0.95,
        2,
      );
    }
  }

  private igniteWaybeaconsForBoss(bossKey?: string): void {
    if (!bossKey) return;
    const list = this.waybeaconEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.lit) continue;
      if (this.resolveWaybeaconBossLit(e.id, e.kind)) {
        this.litWaybeaconIds.add(e.id);
        e.lit = true;
        e.snapBeacon = false;
        const inst: WaybeaconInstance = e;
        this.waybeaconsView.setBeacon(inst);
        this.emitWaybeaconIgnitionPulse(e);
      }
    }
  }

  /**
   * Smoothly ignites dormant waybeacons when the player approaches within `WAYBEACONS_PROXIMITY_RADIUS`
   * (12m) or defeats the corresponding domain boss/tier, emitting a one-time spark pulse (zero allocations).
   */
  private checkWaybeaconIgnitions(px: number, py: number, pz: number): void {
    const list = this.waybeaconEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.lit) continue;
      const dx = px - e.x;
      const dz = pz - e.z;
      const inRange = dx * dx + dz * dz <= WAYBEACON_IGNITE_RANGE_SQ && Math.abs(py - e.y) <= 8.5;
      if (!inRange && !this.resolveWaybeaconBossLit(e.id, e.kind)) continue;

      this.litWaybeaconIds.add(e.id);
      e.lit = true;
      e.snapBeacon = false;
      const inst: WaybeaconInstance = e;
      this.waybeaconsView.setBeacon(inst);
      this.emitWaybeaconIgnitionPulse(e);
    }
  }

  private pushWaybeaconEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.waybeaconEntryPool[slotIdx];
    const wasLit = slot.lit;
    const nextLit = this.resolveWaybeaconBossLit(slot.id, slot.kind);
    if (nextLit) this.litWaybeaconIds.add(slot.id);
    const activeIds = this.waybeaconsView.getActiveIds();
    let alreadyMounted = false;
    for (let i = 0; i < activeIds.length; i++) {
      if (activeIds[i] === slot.id) {
        alreadyMounted = true;
        break;
      }
    }
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.lit = nextLit;
    slot.snapBeacon = alreadyMounted && !wasLit && nextLit ? false : undefined;
    this.waybeaconEntries.push(slot);
    if (alreadyMounted && !wasLit && nextLit) {
      this.emitWaybeaconIgnitionPulse(slot);
    }
  }

  /**
   * Zero-allocation deterministic Horizon Signal Waybeacons placement, discovery ignition & culling.
   * Overworld (`dim === 0`, 3 slots): Sanctuary coastal/ridge `dawn_lighthouse_beacon` (starts lit),
   * northern Frostpeak ridge `frost_aurora_spire`, southern/western abyssal scar `eclipse_omen_monolith`.
   * The Hollow (`dim === 1`, 1 slot): `eclipse_omen_monolith` near the Hollow sanctum entrance (`sy >= 31`).
   * Sky Islands (`dim === 2`, 2 slots): `sky_citadel_orrery` on Citadel crown plaza +
   * `dawn_lighthouse_beacon` on outer skyward watch-promontory (`sy >= 24`).
   */
  private updateWaybeacons(vdt: number, px: number, py: number, pz: number): void {
    this.waybeaconSyncT -= vdt;
    const dx = px - this.waybeaconLastX;
    const dz = pz - this.waybeaconLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= WAYBEACON_MOVE_SQ;
    const dimChanged = this.waybeaconLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 7) |
      ((this.portalGatewayEntries.length & 7) << 3) |
      ((this.shrineMonumentEntries.length & 7) << 6) |
      ((this.townMarketEntries.length & 7) << 9) |
      ((this.biomeRuinEntries.length & 7) << 12) |
      ((this.dungeonTrapEntries.length & 7) << 15) |
      ((this.treasureChestEntries.length & 7) << 18) |
      ((this.campShrineEntries.length & 7) << 21) |
      ((this.guildWorkshopEntries.length & 7) << 24) |
      ((this.trophyMonumentEntries.length & 7) << 27);
    const anchorsChanged = anchorSig !== this.waybeaconLastAnchorSig;

    const camPos = this.gfx.camera.position;

    if (!dimChanged && !moved && !anchorsChanged && this.waybeaconSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.waybeaconEntries, WAYBEACON_VISIBILITY_RADIUS);
      this.waybeaconsView.group.visible = vis;
      if (vis) {
        this.checkWaybeaconIgnitions(px, py, pz);
        this.waybeaconsView.update(vdt, this.time, camPos);
      }
      return;
    }

    this.waybeaconSyncT = WAYBEACON_SYNC_INTERVAL;
    this.waybeaconLastX = px;
    this.waybeaconLastZ = pz;
    this.waybeaconLastDim = this.dim;
    this.waybeaconLastAnchorSig = anchorSig;

    this.waybeaconEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldWaybeacons();
    } else if (this.dim === 1) {
      this.rebuildHollowWaybeacons();
    } else if (this.dim === 2) {
      this.rebuildSkyWaybeacons(px, pz);
    }

    if (this.waybeaconEntries.length > 0 || this.waybeaconsView.activeCount() > 0) {
      const entries: readonly WaybeaconInstance[] = this.waybeaconEntries;
      this.waybeaconsView.syncBeacons(entries, vdt, this.time, camPos);
    }
    const vis = this.isWorldPropPoolVisible(this.waybeaconEntries, WAYBEACON_VISIBILITY_RADIUS);
    this.waybeaconsView.group.visible = vis;
    if (vis) {
      this.checkWaybeaconIgnitions(px, py, pz);
    }
  }

  private rebuildOverworldWaybeacons(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Lighthouse Beacon overlooking Sanctuary coast/overlook (starts lit)
    let dawnX = 0;
    let dawnY = -1;
    let dawnZ = 0;
    let dawnBest = -1e9;
    for (let pass = 0; pass < 2 && dawnY < 0; pass++) {
      const minR = pass === 0 ? 18 : 14;
      const maxR = pass === 0 ? 42 : 54;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 12.0 * 12.0) continue;
          if (this.isNearReliquary(wx, wz, 6.0 * 6.0)) continue;
          if (this.isNearTownMarket(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearPortalGateway(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearShrineMonument(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.0 * 6.0)) continue;
          if (this.isNearRitualBanner(wx, wz, 4.8 * 4.8)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.0 * 6.0)) continue;
          if (this.isNearCampShrine(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearTrophyMonument(wx, wz, 7.0 * 7.0)) continue;

          const sy = this.sampleWaybeaconColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);
          const coastal = this.isNearCoastalWater(wx, sy, wz);

          let score = 34 - Math.abs(dist - 27.0) * 0.95;
          score += clamp((sy - spawnY) * 1.45, -8, 16);
          if (coastal) score += 18;
          if (dx >= 0) score += 6; // dawn eastern/coastal overlook bias
          if (slope === 0) score += 15;
          if (flat2) score += 14;
          if (
            surf === B.sand ||
            surf === B.stone ||
            surf === B.stone_bricks ||
            surf === B.grass ||
            surf === B.cobble
          ) {
            score += 8;
          }
          score += hash01(wx, sy, wz, this.seed ^ 8803) * 1.5;
          if (score > dawnBest) {
            dawnBest = score;
            dawnX = wx;
            dawnY = sy;
            dawnZ = wz;
          }
        }
      }
    }
    if (dawnY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (dawnX + 0.5), hsz + 0.5 - (dawnZ + 0.5));
      this.pushWaybeaconEntry(0, dawnX, dawnY, dawnZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frost Aurora Spire & southern/western Eclipse Omen Monolith
    const candX = this.wbCandX;
    const candY = this.wbCandY;
    const candZ = this.wbCandZ;
    const candSurf = this.wbCandSurf;
    const candSlope = this.wbCandSlope;
    const candFlat2 = this.wbCandFlat2;
    let nCand = 0;

    for (let dz = -68; dz <= 68 && nCand < WAYBEACON_MAX_CANDIDATES; dz += 3) {
      for (let dx = -68; dx <= 68 && nCand < WAYBEACON_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 68 * 68) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTownMarket(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWaybeacon(wx, wz, 20.0 * 20.0)) continue;

        const sy = this.sampleWaybeaconColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 22 * 22;
    let pickFrost = -1;
    let pickEclipse = -1;

    // 1. Frost Aurora Spire on northern frozen ridge
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 14.0) * 1.65;
      } else {
        score += (dz <= -12 ? 26 : 4) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dz < 0) score += 12;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone) score += 16;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += clamp((sy - spawnY) * 1.5, -6, 20);
      score += hash01(wx, sy, wz, this.seed ^ 8839) * 1.5;
      if (score > bestScore) { bestScore = score; pickFrost = i; }
    }
    if (pickFrost >= 0) {
      const wx = candX[pickFrost], wz = candZ[pickFrost];
      this.pushWaybeaconEntry(1, wx, candY[pickFrost], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 2. Eclipse Omen Monolith near the southern/western abyssal scar
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickFrost >= 0 && (wx - candX[pickFrost]) ** 2 + (wz - candZ[pickFrost]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 14.0) * 1.65;
      } else {
        score += (dx <= 0 && dz >= 0 ? 28 : dx <= 0 || dz >= 0 ? 14 : 2) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 10;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 15;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 8887) * 1.5;
      if (score > bestScore) { bestScore = score; pickEclipse = i; }
    }
    if (pickEclipse >= 0) {
      const wx = candX[pickEclipse], wz = candZ[pickEclipse];
      this.pushWaybeaconEntry(2, wx, candY[pickEclipse], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }
  }

  private rebuildHollowWaybeacons(): void {
    const w = this.world;
    let ax = Math.floor(this.waybeaconArrivalX);
    let ay = Math.floor(this.waybeaconArrivalY);
    let az = Math.floor(this.waybeaconArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.wbCandX;
    const candY = this.wbCandY;
    const candZ = this.wbCandZ;
    const candSurf = this.wbCandSurf;
    const candFlat2 = this.wbCandFlat2;
    let nCand = 0;

    for (let dz = -36; dz <= 36 && nCand < WAYBEACON_MAX_CANDIDATES; dz += 2) {
      for (let dx = -36; dx <= 36 && nCand < WAYBEACON_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 36 * 36) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearRitualBanner(wx, wz, 4.8 * 4.8)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearTreasureChest(wx, wz, 5.8 * 5.8)) continue;
        if (this.isNearCampShrine(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.5 * 7.5)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        const head6 = w.getBlock(wx, sy + 6, wz);
        const clear6 = !T_SOLID[head6] && !T_LIQUID[head6] ? 1 : 0;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = clear6;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Eclipse Omen Monolith near the Hollow sanctum entrance (`sy >= 31`)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 32 - Math.abs(dist - 19.5) * 1.05 - Math.abs(sy - ay) * 1.6;
      if (candFlat2[i] === 1) score += 20; // strongly prefer 6-block ceiling clearance for 5.3m monolith
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 8923) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], wz = candZ[pick];
      this.pushWaybeaconEntry(3, wx, candY[pick], wz, Math.atan2(ax - wx, az - wz), 1.04);
    }
  }

  private rebuildSkyWaybeacons(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.waybeaconArrivalX);
    let az = Math.floor(this.waybeaconArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.wbCandX;
    const candY = this.wbCandY;
    const candZ = this.wbCandZ;
    const candSurf = this.wbCandSurf;
    const candSlope = this.wbCandSlope;
    const candFlat2 = this.wbCandFlat2;
    let nCand = 0;

    for (let dz = -48; dz <= 48 && nCand < WAYBEACON_MAX_CANDIDATES; dz += 2) {
      for (let dx = -48; dx <= 48 && nCand < WAYBEACON_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 15 * 15 || d2 > 48 * 48) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearCampShrine(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.5 * 7.5)) continue;

        const sy = this.sampleWaybeaconColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 18 * 18;
    let pickOrrery = -1;
    let pickWatch = -1;

    // 4. Sky Citadel Orrery on the Sky Citadel crown plaza (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 22.0) * 1.05 + Math.min(14, (sy - 24) * 0.45);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 8963) * 1.5;
      if (score > bestScore) { bestScore = score; pickOrrery = i; }
    }
    if (pickOrrery >= 0) {
      const wx = candX[pickOrrery], wz = candZ[pickOrrery];
      this.pushWaybeaconEntry(4, wx, candY[pickOrrery], wz, Math.atan2(cx - wx, cz - wz), 1.04);
    }

    // 5. Dawn Lighthouse Beacon on the outer skyward watch-promontory (`sy >= 24`)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickOrrery >= 0 && (wx - candX[pickOrrery]) ** 2 + (wz - candZ[pickOrrery]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 32 - Math.abs(dist - 32.0) * 0.9 + Math.min(12, (sy - 24) * 0.4);
      if (pickOrrery >= 0) {
        const dot = (wx - cx) * (candX[pickOrrery] - cx) + (wz - cz) * (candZ[pickOrrery] - cz);
        if (dot < 0) score += 18;
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 11;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9001) * 1.5;
      if (score > bestScore) { bestScore = score; pickWatch = i; }
    }
    if (pickWatch >= 0) {
      const wx = candX[pickWatch], wz = candZ[pickWatch];
      this.pushWaybeaconEntry(5, wx, candY[pickWatch], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }
  }

  // ---- SkyDocksView (Sculpted Sky-Ship Docks & Siege War-Engines) -------------------------------

  private resetSkyDockSync(ax: number, ay: number, az: number): void {
    this.skyDockEntries.length = 0;
    this.skyDockInProx.fill(0);
    this.skyDockSfxNextAt.fill(0);
    this.skyDockSyncT = 0;
    this.skyDockLastX = NaN;
    this.skyDockLastZ = NaN;
    this.skyDockLastDim = -1;
    this.skyDockLastAnchorSig = -1;
    this.skyDockArrivalX = ax;
    this.skyDockArrivalY = ay;
    this.skyDockArrivalZ = az;
  }

  /**
   * Triggers spatial Sky-Skiff thruster hum and Siege Sun Ballista loose cues on 10m proximity
   * activation (zero allocations, cooldown-throttled so entering/lingering never spams).
   */
  private checkSkyDockProximityAudio(px: number, py: number, pz: number): void {
    if (!this.ready || this.stats.dead) return;
    const list = this.skyDockEntries;
    const now = this.time;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.kind !== 'sky_skiff_mooring' && e.kind !== 'siege_sun_ballista') continue;
      let slotIdx = -1;
      for (let s = 0; s < this.skyDockEntryPool.length; s++) {
        if (this.skyDockEntryPool[s] === e) {
          slotIdx = s;
          break;
        }
      }
      if (slotIdx < 0) continue;
      const dx = px - e.x;
      const dz = pz - e.z;
      const inProx =
        dx * dx + dz * dz <= SKY_DOCK_PROXIMITY_RANGE_SQ &&
        Math.abs(py - e.y) <= 8.5;
      const wasInProx = this.skyDockInProx[slotIdx] !== 0;
      this.skyDockInProx[slotIdx] = inProx ? 1 : 0;
      if (!inProx) continue;

      if (!wasInProx || now >= this.skyDockSfxNextAt[slotIdx]) {
        if (e.kind === 'sky_skiff_mooring') {
          // Respect a minimum 2.5s re-entry throttle so edge jitter never double-fires
          if (wasInProx || now >= this.skyDockSfxNextAt[slotIdx] - 3.0) {
            this.audio.playSkySkiffHum(0.68, 1.0, this.setAudioPos3(e.x, e.y + 1.5, e.z));
            this.skyDockSfxNextAt[slotIdx] = now + 5.5;
          }
        } else if (wasInProx || now >= this.skyDockSfxNextAt[slotIdx] - 3.5) {
          this.audio.playSiegeBallistaLoose(0.76, 1.0, this.setAudioPos3(e.x, e.y + 1.35, e.z));
          this.skyDockSfxNextAt[slotIdx] = now + 6.5;
        }
      }
    }
  }

  private sampleSkyDockColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const head5 = this.world.getBlock(wx, sy + 5, wz);
    if (T_SOLID[head5] || T_LIQUID[head5]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearSkyDock(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.skyDockEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private hasSkyDockDropoff(wx: number, sy: number, wz: number, dropMin: number): boolean {
    const w = this.world;
    const n0 = w.topY(wx + 4, wz);
    if (n0 < 0 || sy - n0 >= dropMin) return true;
    const n1 = w.topY(wx - 4, wz);
    if (n1 < 0 || sy - n1 >= dropMin) return true;
    const n2 = w.topY(wx, wz + 4);
    if (n2 < 0 || sy - n2 >= dropMin) return true;
    const n3 = w.topY(wx, wz - 4);
    return n3 < 0 || sy - n3 >= dropMin;
  }

  private resolveSkyDockDropoffYaw(wx: number, sy: number, wz: number, fallbackYaw: number): number {
    const w = this.world;
    let bestDrop = 2;
    let dirX = 0;
    let dirZ = 0;
    const d0 = sy - w.topY(wx + 5, wz);
    if (d0 > bestDrop) { bestDrop = d0; dirX = 1; dirZ = 0; }
    const d1 = sy - w.topY(wx - 5, wz);
    if (d1 > bestDrop) { bestDrop = d1; dirX = -1; dirZ = 0; }
    const d2 = sy - w.topY(wx, wz + 5);
    if (d2 > bestDrop) { bestDrop = d2; dirX = 0; dirZ = 1; }
    const d3 = sy - w.topY(wx, wz - 5);
    if (d3 > bestDrop) { dirX = 0; dirZ = -1; }
    if (dirX !== 0 || dirZ !== 0) return Math.atan2(dirX, dirZ);
    return fallbackYaw;
  }

  private resolveCoastalWaterYaw(wx: number, sy: number, wz: number, fallbackYaw: number): number {
    const w = this.world;
    let sumX = 0;
    let sumZ = 0;
    for (let dz = -6; dz <= 6; dz += 3) {
      for (let dx = -6; dx <= 6; dx += 3) {
        if (dx === 0 && dz === 0) continue;
        const ty = w.topY(wx + dx, wz + dz);
        if (ty >= 2 && ty <= sy + 1 && w.getBlock(wx + dx, ty, wz + dz) === B.water) {
          sumX += dx;
          sumZ += dz;
        }
      }
    }
    if (sumX * sumX + sumZ * sumZ > 0.25) return Math.atan2(sumX, sumZ);
    return fallbackYaw;
  }

  private pushSkyDockEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.skyDockEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.active = false;
    slot.snapActive = undefined;
    this.skyDockEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic Sky-Ship Docks & Siege War-Engines placement, proximity
   * activation (`10m` smooth ramp inside `SkyDocksView.update`) & distance culling (`110m`).
   * Overworld (`dim === 0`, 3 slots): `harbor_gondola_crane` near Sanctuary harbor/waterfront,
   * `siege_sun_ballista` on elevated Sanctuary bastion ridge, `rift_anchor_winch` overlooking
   * the southern/western abyssal scar.
   * The Hollow (`dim === 1`, 1 slot): `rift_anchor_winch` overlooking the Hollow sanctum chasm.
   * Sky Islands (`dim === 2`, 2 slots): `sky_skiff_mooring` on the Sky Citadel landing quay,
   * `siege_sun_ballista` on the opposite Sky Bastion parapet.
   */
  private updateSkyDocks(vdt: number, px: number, py: number, pz: number): void {
    this.skyDockSyncT -= vdt;
    const dx = px - this.skyDockLastX;
    const dz = pz - this.skyDockLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= SKY_DOCK_MOVE_SQ;
    const dimChanged = this.skyDockLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 7) |
      ((this.portalGatewayEntries.length & 7) << 3) |
      ((this.shrineMonumentEntries.length & 7) << 6) |
      ((this.townMarketEntries.length & 7) << 9) |
      ((this.biomeRuinEntries.length & 7) << 12) |
      ((this.dungeonTrapEntries.length & 7) << 15) |
      ((this.treasureChestEntries.length & 7) << 18) |
      ((this.campShrineEntries.length & 7) << 21) |
      ((this.guildWorkshopEntries.length & 7) << 24) |
      ((this.trophyMonumentEntries.length & 7) << 27) ^
      ((this.waybeaconEntries.length & 7) << 2);
    const anchorsChanged = anchorSig !== this.skyDockLastAnchorSig;

    this.skyDockPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.skyDockSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.skyDockEntries, SKY_DOCK_VISIBILITY_RADIUS);
      this.skyDocksView.group.visible = vis;
      if (vis) {
        this.checkSkyDockProximityAudio(px, py, pz);
        this.skyDocksView.update(vdt, this.time, this.skyDockPlayerPos);
      }
      return;
    }

    this.skyDockSyncT = SKY_DOCK_SYNC_INTERVAL;
    this.skyDockLastX = px;
    this.skyDockLastZ = pz;
    this.skyDockLastDim = this.dim;
    this.skyDockLastAnchorSig = anchorSig;

    this.skyDockEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldSkyDocks();
    } else if (this.dim === 1) {
      this.rebuildHollowSkyDocks();
    } else if (this.dim === 2) {
      this.rebuildSkySkyDocks(px, pz);
    }

    if (this.skyDockEntries.length > 0 || this.skyDocksView.activeCount() > 0) {
      const entries: readonly SkyDockSlot[] = this.skyDockEntries;
      this.skyDocksView.setSlots(entries);
    }
    const vis = this.isWorldPropPoolVisible(this.skyDockEntries, SKY_DOCK_VISIBILITY_RADIUS);
    this.skyDocksView.group.visible = vis;
    if (vis) {
      this.checkSkyDockProximityAudio(px, py, pz);
      this.skyDocksView.update(vdt, this.time, this.skyDockPlayerPos);
    }
  }

  private rebuildOverworldSkyDocks(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Harbor Gondola Crane near Sanctuary harbor / waterfront overlook
    let craneX = 0;
    let craneY = -1;
    let craneZ = 0;
    let craneBest = -1e9;
    for (let pass = 0; pass < 2 && craneY < 0; pass++) {
      const minR = pass === 0 ? 16 : 12;
      const maxR = pass === 0 ? 44 : 56;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 11.5 * 11.5) continue;
          if (this.isNearReliquary(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearTownMarket(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearCampShrine(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTrophyMonument(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.5 * 8.5)) continue;

          const sy = this.sampleSkyDockColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);
          const coastal = this.isNearCoastalWater(wx, sy, wz);

          let score = 34 - Math.abs(dist - 25.0) * 0.95;
          if (coastal) score += 36;
          score -= Math.abs(sy - spawnY) * 0.65;
          if (dx >= 0 && dz >= 0) score += 6; // harbor waterfront bias
          if (slope === 0) score += 16;
          if (flat2) score += 14;
          if (
            surf === B.sand ||
            surf === B.stone ||
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.grass
          ) {
            score += 8;
          }
          score += hash01(wx, sy, wz, this.seed ^ 9103) * 1.5;
          if (score > craneBest) {
            craneBest = score;
            craneX = wx;
            craneY = sy;
            craneZ = wz;
          }
        }
      }
    }
    if (craneY >= 0) {
      const fallbackYaw = Math.atan2(craneX - hsx, craneZ - hsz);
      const yaw = this.resolveCoastalWaterYaw(craneX, craneY, craneZ, fallbackYaw);
      this.pushSkyDockEntry(0, craneX, craneY, craneZ, yaw, 1.0);
    }

    // Outer Overworld candidate pool for elevated Sanctuary bastion ballista & abyssal scar rift winch
    const candX = this.sdCandX;
    const candY = this.sdCandY;
    const candZ = this.sdCandZ;
    const candSurf = this.sdCandSurf;
    const candSlope = this.sdCandSlope;
    const candFlat2 = this.sdCandFlat2;
    let nCand = 0;

    for (let dz = -66; dz <= 66 && nCand < SKY_DOCK_MAX_CANDIDATES; dz += 3) {
      for (let dx = -66; dx <= 66 && nCand < SKY_DOCK_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 20 * 20 || d2 > 66 * 66) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTownMarket(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 18.0 * 18.0)) continue;

        const sy = this.sampleSkyDockColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickBallista = -1;
    let pickWinch = -1;

    // 1. Siege Sun Ballista on elevated Sanctuary bastion ridge
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - hsx, wz - hsz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 30.0) * 0.85;
      score += clamp((sy - spawnY) * 2.4, -8, 28); // strongly prefer elevated bastion ridge
      if (wz <= hsz) score += 10; // northern defensive ridge overlook bias
      if (surf === B.stone || surf === B.stone_bricks || surf === B.cobble || surf === B.grass || surf === B.snowy_grass) {
        score += 10;
      }
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 9137) * 1.5;
      if (score > bestScore) { bestScore = score; pickBallista = i; }
    }
    if (pickBallista >= 0) {
      const wx = candX[pickBallista], wz = candZ[pickBallista];
      // Aim outward from Sanctuary hub across the defensive frontier
      this.pushSkyDockEntry(1, wx, candY[pickBallista], wz, Math.atan2(wx - hsx, wz - hsz), 1.0);
    }

    // 2. Rift Anchor Winch overlooking the southern/western abyssal scar
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickBallista >= 0 && (wx - candX[pickBallista]) ** 2 + (wz - candZ[pickBallista]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 38 - Math.abs(adist - 15.0) * 1.55;
      } else {
        score += (dx <= 0 && dz >= 0 ? 30 : dx <= 0 || dz >= 0 ? 15 : 2) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 10;
      if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 14;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 15;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9181) * 1.5;
      if (score > bestScore) { bestScore = score; pickWinch = i; }
    }
    if (pickWinch >= 0) {
      const wx = candX[pickWinch], sy = candY[pickWinch], wz = candZ[pickWinch];
      const fallbackYaw = voidAnchor
        ? Math.atan2(voidAnchor.x - (wx + 0.5), voidAnchor.z - (wz + 0.5))
        : Math.atan2(wx - sx, wz - sz);
      const yaw = this.resolveSkyDockDropoffYaw(wx, sy, wz, fallbackYaw);
      this.pushSkyDockEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowSkyDocks(): void {
    const w = this.world;
    let ax = Math.floor(this.skyDockArrivalX);
    let ay = Math.floor(this.skyDockArrivalY);
    let az = Math.floor(this.skyDockArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.sdCandX;
    const candY = this.sdCandY;
    const candZ = this.sdCandZ;
    const candSurf = this.sdCandSurf;
    const candFlat2 = this.sdCandFlat2;
    let nCand = 0;

    for (let dz = -38; dz <= 38 && nCand < SKY_DOCK_MAX_CANDIDATES; dz += 2) {
      for (let dx = -38; dx <= 38 && nCand < SKY_DOCK_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 38 * 38) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearCampShrine(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        const head5 = w.getBlock(wx, sy + 5, wz);
        const clear5 = !T_SOLID[head5] && !T_LIQUID[head5] ? 1 : 0;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = clear5;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Rift Anchor Winch overlooking the Hollow sanctum chasm (`sy >= 31`)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 21.0) * 1.0 - Math.abs(sy - ay) * 1.45;
      if (candFlat2[i] === 1) score += 20;
      if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 16; // chasm rim bias
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9221) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      const yaw = this.resolveSkyDockDropoffYaw(wx, sy, wz, Math.atan2(wx - ax, wz - az));
      this.pushSkyDockEntry(3, wx, sy, wz, yaw, 1.02);
    }
  }

  private rebuildSkySkyDocks(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.skyDockArrivalX);
    let az = Math.floor(this.skyDockArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.sdCandX;
    const candY = this.sdCandY;
    const candZ = this.sdCandZ;
    const candSurf = this.sdCandSurf;
    const candSlope = this.sdCandSlope;
    const candFlat2 = this.sdCandFlat2;
    let nCand = 0;

    for (let dz = -48; dz <= 48 && nCand < SKY_DOCK_MAX_CANDIDATES; dz += 2) {
      for (let dx = -48; dx <= 48 && nCand < SKY_DOCK_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 48 * 48) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;

        const sy = this.sampleSkyDockColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 18 * 18;
    let pickSkiff = -1;
    let pickBallista = -1;

    // 4. Sky-Skiff Mooring on the Sky Citadel landing quay (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 23.0) * 1.0;
      if (this.hasSkyDockDropoff(wx, sy, wz, 4)) score += 18; // sky quay edge bias
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 16;
      score += hash01(wx, sy, wz, this.seed ^ 9257) * 1.5;
      if (score > bestScore) { bestScore = score; pickSkiff = i; }
    }
    if (pickSkiff >= 0) {
      const wx = candX[pickSkiff], sy = candY[pickSkiff], wz = candZ[pickSkiff];
      const yaw = this.resolveSkyDockDropoffYaw(wx, sy, wz, Math.atan2(wx - cx, wz - cz));
      this.pushSkyDockEntry(4, wx, sy, wz, yaw, 1.04);
    }

    // 5. Siege Sun Ballista on the opposite Sky Bastion parapet (`sy >= 24`)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickSkiff >= 0 && (wx - candX[pickSkiff]) ** 2 + (wz - candZ[pickSkiff]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 32 - Math.abs(dist - 30.0) * 0.85 + Math.min(14, (sy - 24) * 0.55);
      if (pickSkiff >= 0) {
        const dot = (wx - cx) * (candX[pickSkiff] - cx) + (wz - cz) * (candZ[pickSkiff] - cz);
        if (dot < 0) score += 22; // opposite Sky Bastion parapet
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 11;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9293) * 1.5;
      if (score > bestScore) { bestScore = score; pickBallista = i; }
    }
    if (pickBallista >= 0) {
      const wx = candX[pickBallista], wz = candZ[pickBallista];
      this.pushSkyDockEntry(5, wx, candY[pickBallista], wz, Math.atan2(wx - cx, wz - cz), 1.02);
    }
  }

  // ---- CitadelRelicsView (Sculpted Royal Citadel Sanctum Relics) ---------------------------------

  private resetCitadelRelicSync(ax: number, ay: number, az: number): void {
    this.citadelRelicEntries.length = 0;
    this.citadelRelicSyncT = 0;
    this.citadelRelicLastX = NaN;
    this.citadelRelicLastZ = NaN;
    this.citadelRelicLastDim = -1;
    this.citadelRelicLastAnchorSig = -1;
    this.citadelRelicArrivalX = ax;
    this.citadelRelicArrivalY = ay;
    this.citadelRelicArrivalZ = az;
  }

  private sampleCitadelRelicColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const head5 = this.world.getBlock(wx, sy + 5, wz);
    if (T_SOLID[head5] || T_LIQUID[head5]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearCitadelRelic(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.citadelRelicEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushCitadelRelicEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.citadelRelicEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.active = false;
    slot.snapActive = undefined;
    this.citadelRelicEntries.push(slot);
  }

  /**
   * Zero-allocation deterministic Citadel Sanctum Relics placement, 10m proximity resonance
   * activation (handled smoothly inside `CitadelRelicsView.update`) & distance culling (`110m`).
   * Overworld (`dim === 0`, 3 slots): `sunforged_sovereign_throne` in Sanctuary Citadel plaza,
   * `glacial_astrolabe_lectern` on northern Frostpeak overlook, `nightlord_eclipse_cenotaph` near
   * southern/western Abyssal Threshold.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_eclipse_cenotaph` in the Hollow inner sanctum.
   * Sky Islands (`dim === 2`, 2 slots): `tempest_spire_belltower` on the Sky Citadel crown spire,
   * `sunforged_sovereign_throne` on the opposite elevated Sky Citadel sanctum terrace.
   */
  private updateCitadelRelics(vdt: number, px: number, py: number, pz: number): void {
    this.citadelRelicSyncT -= vdt;
    const dx = px - this.citadelRelicLastX;
    const dz = pz - this.citadelRelicLastZ;
    const moved = !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= CITADEL_RELIC_MOVE_SQ;
    const dimChanged = this.citadelRelicLastDim !== this.dim;
    const anchorSig =
      (this.wayfarerEntries.length & 7) |
      ((this.portalGatewayEntries.length & 7) << 3) |
      ((this.shrineMonumentEntries.length & 7) << 6) |
      ((this.townMarketEntries.length & 7) << 9) |
      ((this.biomeRuinEntries.length & 7) << 12) |
      ((this.dungeonTrapEntries.length & 7) << 15) |
      ((this.treasureChestEntries.length & 7) << 18) |
      ((this.campShrineEntries.length & 7) << 21) |
      ((this.guildWorkshopEntries.length & 7) << 24) |
      ((this.trophyMonumentEntries.length & 7) << 27) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5);
    const anchorsChanged = anchorSig !== this.citadelRelicLastAnchorSig;

    this.citadelRelicPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.citadelRelicSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(this.citadelRelicEntries, CITADEL_RELIC_VISIBILITY_RADIUS);
      this.citadelRelicsView.group.visible = vis;
      if (vis) {
        this.citadelRelicsView.update(vdt, this.time, this.citadelRelicPlayerPos);
      }
      return;
    }

    this.citadelRelicSyncT = CITADEL_RELIC_SYNC_INTERVAL;
    this.citadelRelicLastX = px;
    this.citadelRelicLastZ = pz;
    this.citadelRelicLastDim = this.dim;
    this.citadelRelicLastAnchorSig = anchorSig;

    this.citadelRelicEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldCitadelRelics();
    } else if (this.dim === 1) {
      this.rebuildHollowCitadelRelics();
    } else if (this.dim === 2) {
      this.rebuildSkyCitadelRelics(px, pz);
    }

    if (this.citadelRelicEntries.length > 0 || this.citadelRelicsView.activeCount() > 0) {
      const entries: readonly CitadelRelicSlot[] = this.citadelRelicEntries;
      this.citadelRelicsView.syncRelics(entries, vdt, this.time, this.citadelRelicPlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(this.citadelRelicEntries, CITADEL_RELIC_VISIBILITY_RADIUS);
    this.citadelRelicsView.group.visible = vis;
  }

  private rebuildOverworldCitadelRelics(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Sunforged Sovereign Throne in the Sanctuary Citadel plaza
    let throneX = 0;
    let throneY = -1;
    let throneZ = 0;
    let throneBest = -1e9;
    for (let pass = 0; pass < 2 && throneY < 0; pass++) {
      const minR = pass === 0 ? 11 : 9;
      const maxR = pass === 0 ? 32 : 46;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 9.5 * 9.5) continue;
          if (this.isNearReliquary(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearTownMarket(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearCampShrine(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTrophyMonument(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.2 * 8.2)) continue;
          if (this.isNearSkyDock(wx, wz, 8.5 * 8.5)) continue;

          const sy = this.sampleCitadelRelicColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 36 - Math.abs(dist - 19.0) * 1.15;
          score += clamp((sy - spawnY) * 1.1, -6, 12);
          if (slope === 0) score += 18;
          if (flat2) score += 16;
          if (
            surf === B.stone_bricks ||
            surf === B.sandstone ||
            surf === B.cobble ||
            surf === B.stone ||
            surf === B.grass
          ) {
            score += 10;
          }
          score += hash01(wx, sy, wz, this.seed ^ 9403) * 1.5;
          if (score > throneBest) {
            throneBest = score;
            throneX = wx;
            throneY = sy;
            throneZ = wz;
          }
        }
      }
    }
    if (throneY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (throneX + 0.5), hsz + 0.5 - (throneZ + 0.5));
      this.pushCitadelRelicEntry(0, throneX, throneY, throneZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frostpeak Astrolabe & southern/western Abyssal Cenotaph
    const candX = this.crCandX;
    const candY = this.crCandY;
    const candZ = this.crCandZ;
    const candSurf = this.crCandSurf;
    const candSlope = this.crCandSlope;
    const candFlat2 = this.crCandFlat2;
    let nCand = 0;

    for (let dz = -66; dz <= 66 && nCand < CITADEL_RELIC_MAX_CANDIDATES; dz += 3) {
      for (let dx = -66; dx <= 66 && nCand < CITADEL_RELIC_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 22 * 22 || d2 > 66 * 66) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTownMarket(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 18.0 * 18.0)) continue;

        const sy = this.sampleCitadelRelicColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 22 * 22;
    let pickAstrolabe = -1;
    let pickCenotaph = -1;

    // 1. Glacial Astrolabe Lectern on northern Frostpeak overlook
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 15.0) * 1.55;
      } else {
        score += (dz <= -12 ? 28 : 4) - Math.abs(dist - 42.0) * 0.55;
      }
      if (dz < 0) score += 12;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 13;
      score += clamp((sy - spawnY) * 1.65, -6, 22);
      score += hash01(wx, sy, wz, this.seed ^ 9437) * 1.5;
      if (score > bestScore) { bestScore = score; pickAstrolabe = i; }
    }
    if (pickAstrolabe >= 0) {
      const wx = candX[pickAstrolabe], wz = candZ[pickAstrolabe];
      this.pushCitadelRelicEntry(1, wx, candY[pickAstrolabe], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }

    // 2. Nightlord Eclipse Cenotaph near southern/western Abyssal Threshold
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickAstrolabe >= 0 && (wx - candX[pickAstrolabe]) ** 2 + (wz - candZ[pickAstrolabe]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.55;
      } else {
        score += (dx <= 0 && dz >= 0 ? 30 : dx <= 0 || dz >= 0 ? 15 : 2) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 10;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 15;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9479) * 1.5;
      if (score > bestScore) { bestScore = score; pickCenotaph = i; }
    }
    if (pickCenotaph >= 0) {
      const wx = candX[pickCenotaph], wz = candZ[pickCenotaph];
      this.pushCitadelRelicEntry(2, wx, candY[pickCenotaph], wz, Math.atan2(sx - wx, sz - wz), 1.0);
    }
  }

  private rebuildHollowCitadelRelics(): void {
    const w = this.world;
    let ax = Math.floor(this.citadelRelicArrivalX);
    let ay = Math.floor(this.citadelRelicArrivalY);
    let az = Math.floor(this.citadelRelicArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.crCandX;
    const candY = this.crCandY;
    const candZ = this.crCandZ;
    const candSurf = this.crCandSurf;
    const candFlat2 = this.crCandFlat2;
    let nCand = 0;

    for (let dz = -38; dz <= 38 && nCand < CITADEL_RELIC_MAX_CANDIDATES; dz += 2) {
      for (let dx = -38; dx <= 38 && nCand < CITADEL_RELIC_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 38 * 38) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearCampShrine(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        const head5 = w.getBlock(wx, sy + 5, wz);
        const clear5 = !T_SOLID[head5] && !T_LIQUID[head5] ? 1 : 0;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = clear5;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Eclipse Cenotaph in the Hollow inner sanctum (`sy >= 31`)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 20.0) * 1.0 - Math.abs(sy - ay) * 1.5;
      if (candFlat2[i] === 1) score += 20;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9521) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], wz = candZ[pick];
      this.pushCitadelRelicEntry(3, wx, candY[pick], wz, Math.atan2(ax - wx, az - wz), 1.04);
    }
  }

  private rebuildSkyCitadelRelics(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.citadelRelicArrivalX);
    let az = Math.floor(this.citadelRelicArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.crCandX;
    const candY = this.crCandY;
    const candZ = this.crCandZ;
    const candSurf = this.crCandSurf;
    const candSlope = this.crCandSlope;
    const candFlat2 = this.crCandFlat2;
    let nCand = 0;

    for (let dz = -48; dz <= 48 && nCand < CITADEL_RELIC_MAX_CANDIDATES; dz += 2) {
      for (let dx = -48; dx <= 48 && nCand < CITADEL_RELIC_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 48 * 48) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;

        const sy = this.sampleCitadelRelicColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 18 * 18;
    let pickBelltower = -1;
    let pickThrone = -1;

    // 4. Tempest Spire Belltower on the Sky Citadel crown spire (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 22.0) * 1.0 + Math.min(18, (sy - 24) * 0.65);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 9551) * 1.5;
      if (score > bestScore) { bestScore = score; pickBelltower = i; }
    }
    if (pickBelltower >= 0) {
      const wx = candX[pickBelltower], wz = candZ[pickBelltower];
      this.pushCitadelRelicEntry(4, wx, candY[pickBelltower], wz, Math.atan2(cx - wx, cz - wz), 1.04);
    }

    // 5. Sunforged Sovereign Throne on the opposite elevated Sky Citadel sanctum terrace (`sy >= 24`)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickBelltower >= 0 && (wx - candX[pickBelltower]) ** 2 + (wz - candZ[pickBelltower]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 33 - Math.abs(dist - 28.0) * 0.9 + Math.min(16, (sy - 24) * 0.6);
      if (pickBelltower >= 0) {
        const dot = (wx - cx) * (candX[pickBelltower] - cx) + (wz - cz) * (candZ[pickBelltower] - cz);
        if (dot < 0) score += 22; // opposite elevated Sky Citadel sanctum terrace
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 13;
      score += hash01(wx, sy, wz, this.seed ^ 9587) * 1.5;
      if (score > bestScore) { bestScore = score; pickThrone = i; }
    }
    if (pickThrone >= 0) {
      const wx = candX[pickThrone], wz = candZ[pickThrone];
      this.pushCitadelRelicEntry(5, wx, candY[pickThrone], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }
  }

  // ---- SanctuaryBridgesView (Sculpted Monumental Crossings & Watch-Gatehouses) ------------------

  private resetSanctuaryBridgeSync(ax: number, ay: number, az: number): void {
    this.sanctuaryBridgeEntries.length = 0;
    this.sanctuaryBridgeSyncT = 0;
    this.sanctuaryBridgeLastX = NaN;
    this.sanctuaryBridgeLastZ = NaN;
    this.sanctuaryBridgeLastDim = -1;
    this.sanctuaryBridgeLastAnchorSig = -1;
    this.sanctuaryBridgeArrivalX = ax;
    this.sanctuaryBridgeArrivalY = ay;
    this.sanctuaryBridgeArrivalZ = az;
  }

  private sampleSanctuaryBridgeColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const head6 = this.world.getBlock(wx, sy + 6, wz);
    if (T_SOLID[head6] || T_LIQUID[head6]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearSanctuaryBridge(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.sanctuaryBridgeEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushSanctuaryBridgeEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.sanctuaryBridgeEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.active = false;
    slot.snapActive = undefined;
    this.sanctuaryBridgeEntries.push(slot);
  }

  private syncSanctuaryBridgeProximityActive(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
  ): void {
    const list = this.sanctuaryBridgeEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= SANCTUARY_BRIDGE_PROXIMITY_RANGE_SQ;
      if (!pushToView) {
        e.active = inProx;
      } else if (e.active !== inProx) {
        e.active = inProx;
        this.sanctuaryBridgesView.setBridgeActive(e.id, inProx, false);
      }
    }
  }

  /**
   * Zero-allocation deterministic Sanctuary Bridges placement, 14m proximity deployment
   * (`active: true` so Abyssal Chain Drawbridge cranks & lowers smoothly on approach) &
   * distance culling (`120m`).
   * Overworld (`dim === 0`, 3 slots): `dawn_arch_viaduct` near Sanctuary waterfront/river crossing,
   * `frost_suspension_span` on northern Frostpeak gorge/ridge, `abyssal_chain_drawbridge` at
   * southern/western Abyssal Threshold.
   * The Hollow (`dim === 1`, 1 slot): `abyssal_chain_drawbridge` guarding the Hollow inner chasm
   * approach (`sy >= 31`, 6-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `sky_aether_causeway` on the Sky Citadel approach,
   * `dawn_arch_viaduct` on the outer Sky span (`sy >= 24`, >= 20m separation).
   */
  private updateSanctuaryBridges(vdt: number, px: number, py: number, pz: number): void {
    this.sanctuaryBridgeSyncT -= vdt;
    const dx = px - this.sanctuaryBridgeLastX;
    const dz = pz - this.sanctuaryBridgeLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= SANCTUARY_BRIDGE_MOVE_SQ;
    const dimChanged = this.sanctuaryBridgeLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8);
    const anchorsChanged = anchorSig !== this.sanctuaryBridgeLastAnchorSig;

    this.sanctuaryBridgePlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.sanctuaryBridgeSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(
        this.sanctuaryBridgeEntries,
        SANCTUARY_BRIDGE_VISIBILITY_RADIUS,
      );
      this.sanctuaryBridgesView.group.visible = vis;
      if (vis) {
        this.syncSanctuaryBridgeProximityActive(px, py, pz, true);
        this.sanctuaryBridgesView.update(vdt, this.time, this.sanctuaryBridgePlayerPos);
      }
      return;
    }

    this.sanctuaryBridgeSyncT = SANCTUARY_BRIDGE_SYNC_INTERVAL;
    this.sanctuaryBridgeLastX = px;
    this.sanctuaryBridgeLastZ = pz;
    this.sanctuaryBridgeLastDim = this.dim;
    this.sanctuaryBridgeLastAnchorSig = anchorSig;

    this.sanctuaryBridgeEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldSanctuaryBridges();
    } else if (this.dim === 1) {
      this.rebuildHollowSanctuaryBridges();
    } else if (this.dim === 2) {
      this.rebuildSkySanctuaryBridges(px, pz);
    }

    this.syncSanctuaryBridgeProximityActive(px, py, pz, false);

    if (this.sanctuaryBridgeEntries.length > 0 || this.sanctuaryBridgesView.activeCount() > 0) {
      const entries: readonly SanctuaryBridgeSlot[] = this.sanctuaryBridgeEntries;
      this.sanctuaryBridgesView.syncBridges(entries, vdt, this.time, this.sanctuaryBridgePlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(
      this.sanctuaryBridgeEntries,
      SANCTUARY_BRIDGE_VISIBILITY_RADIUS,
    );
    this.sanctuaryBridgesView.group.visible = vis;
  }

  private rebuildOverworldSanctuaryBridges(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Arch Viaduct near Sanctuary waterfront / river crossing
    let viaductX = 0;
    let viaductY = -1;
    let viaductZ = 0;
    let viaductBest = -1e9;
    let viaductCoastal = false;
    for (let pass = 0; pass < 2 && viaductY < 0; pass++) {
      const minR = pass === 0 ? 14 : 11;
      const maxR = pass === 0 ? 42 : 56;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 11.0 * 11.0) continue;
          if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
          if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;

          const sy = this.sampleSanctuaryBridgeColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);
          const coastal = this.isNearCoastalWater(wx, sy, wz);

          let score = 36 - Math.abs(dist - 23.0) * 0.95;
          if (coastal) score += 38;
          score -= Math.abs(sy - spawnY) * 0.65;
          if (slope === 0) score += 18;
          if (flat2) score += 16;
          if (
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.sand ||
            surf === B.stone ||
            surf === B.grass
          ) {
            score += 10;
          }
          score += hash01(wx, sy, wz, this.seed ^ 9703) * 1.5;
          if (score > viaductBest) {
            viaductBest = score;
            viaductX = wx;
            viaductY = sy;
            viaductZ = wz;
            viaductCoastal = coastal;
          }
        }
      }
    }
    if (viaductY >= 0) {
      const hubYaw = Math.atan2(hsx + 0.5 - (viaductX + 0.5), hsz + 0.5 - (viaductZ + 0.5));
      const yaw = viaductCoastal
        ? this.resolveCoastalWaterYaw(viaductX, viaductY, viaductZ, hubYaw) - Math.PI * 0.5
        : hubYaw;
      this.pushSanctuaryBridgeEntry(0, viaductX, viaductY, viaductZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frostpeak Suspension Span & Abyssal Chain Drawbridge
    const candX = this.sbCandX;
    const candY = this.sbCandY;
    const candZ = this.sbCandZ;
    const candSurf = this.sbCandSurf;
    const candSlope = this.sbCandSlope;
    const candFlat2 = this.sbCandFlat2;
    let nCand = 0;

    for (let dz = -68; dz <= 68 && nCand < SANCTUARY_BRIDGE_MAX_CANDIDATES; dz += 3) {
      for (let dx = -68; dx <= 68 && nCand < SANCTUARY_BRIDGE_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 22 * 22 || d2 > 68 * 68) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearCampShrine(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 20.0 * 20.0)) continue;

        const sy = this.sampleSanctuaryBridgeColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 22 * 22;
    let pickFrost = -1;
    let pickAbyssal = -1;

    // 1. Frost Suspension Span on northern Frostpeak gorge / ridge
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.45;
      } else {
        score += (dz <= -12 ? 30 : 4) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dz < 0) score += 12;
      if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 16; // gorge / ridge rim bias
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 14;
      score += clamp((sy - spawnY) * 1.7, -6, 24);
      score += hash01(wx, sy, wz, this.seed ^ 9739) * 1.5;
      if (score > bestScore) { bestScore = score; pickFrost = i; }
    }
    if (pickFrost >= 0) {
      const wx = candX[pickFrost], sy = candY[pickFrost], wz = candZ[pickFrost];
      const fallbackYaw = Math.atan2(sx - wx, sz - wz);
      const yaw = this.hasSkyDockDropoff(wx, sy, wz, 3)
        ? this.resolveSkyDockDropoffYaw(wx, sy, wz, fallbackYaw) - Math.PI * 0.5
        : fallbackYaw;
      this.pushSanctuaryBridgeEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Abyssal Chain Drawbridge at southern/western Abyssal Threshold
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickFrost >= 0 && (wx - candX[pickFrost]) ** 2 + (wz - candZ[pickFrost]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 17.0) * 1.45;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 15 : 2) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 10;
      if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 14; // threshold chasm rim bias
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 15;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 13;
      score += hash01(wx, sy, wz, this.seed ^ 9781) * 1.5;
      if (score > bestScore) { bestScore = score; pickAbyssal = i; }
    }
    if (pickAbyssal >= 0) {
      const wx = candX[pickAbyssal], sy = candY[pickAbyssal], wz = candZ[pickAbyssal];
      const fallbackYaw = Math.atan2(sx - wx, sz - wz);
      const yaw = this.hasSkyDockDropoff(wx, sy, wz, 3)
        ? this.resolveSkyDockDropoffYaw(wx, sy, wz, fallbackYaw) - Math.PI * 0.5
        : fallbackYaw;
      this.pushSanctuaryBridgeEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowSanctuaryBridges(): void {
    const w = this.world;
    let ax = Math.floor(this.sanctuaryBridgeArrivalX);
    let ay = Math.floor(this.sanctuaryBridgeArrivalY);
    let az = Math.floor(this.sanctuaryBridgeArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.sbCandX;
    const candY = this.sbCandY;
    const candZ = this.sbCandZ;
    const candSurf = this.sbCandSurf;
    const candFlat2 = this.sbCandFlat2;
    let nCand = 0;

    for (let dz = -40; dz <= 40 && nCand < SANCTUARY_BRIDGE_MAX_CANDIDATES; dz += 2) {
      for (let dx = -40; dx <= 40 && nCand < SANCTUARY_BRIDGE_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 40 * 40) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.2 * 9.2)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        // Enforce strict 6-block ceiling clearance for 4.4m Abyssal Chain Drawbridge gatehouse
        const head6 = w.getBlock(wx, sy + 6, wz);
        if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = this.hasSkyDockDropoff(wx, sy, wz, 3) ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Abyssal Chain Drawbridge guarding the Hollow inner chasm approach (`sy >= 31`, 6-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 21.0) * 1.0 - Math.abs(sy - ay) * 1.45;
      if (candFlat2[i] === 1) score += 18; // inner chasm dropoff bias
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9817) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      const fallbackYaw = Math.atan2(ax - wx, az - wz);
      const yaw = candFlat2[pick] === 1
        ? this.resolveSkyDockDropoffYaw(wx, sy, wz, fallbackYaw) - Math.PI * 0.5
        : fallbackYaw;
      this.pushSanctuaryBridgeEntry(3, wx, sy, wz, yaw, 1.02);
    }
  }

  private rebuildSkySanctuaryBridges(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.sanctuaryBridgeArrivalX);
    let az = Math.floor(this.sanctuaryBridgeArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.sbCandX;
    const candY = this.sbCandY;
    const candZ = this.sbCandZ;
    const candSurf = this.sbCandSurf;
    const candSlope = this.sbCandSlope;
    const candFlat2 = this.sbCandFlat2;
    let nCand = 0;

    for (let dz = -52; dz <= 52 && nCand < SANCTUARY_BRIDGE_MAX_CANDIDATES; dz += 2) {
      for (let dx = -52; dx <= 52 && nCand < SANCTUARY_BRIDGE_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 52 * 52) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.2 * 9.2)) continue;

        const sy = this.sampleSanctuaryBridgeColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickCauseway = -1;
    let pickViaduct = -1;

    // 4. Sky Aether Causeway on the Sky Citadel approach (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 35 - Math.abs(dist - 22.0) * 1.0 + Math.min(18, (sy - 24) * 0.65);
      if (this.hasSkyDockDropoff(wx, sy, wz, 4)) score += 12;
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 9851) * 1.5;
      if (score > bestScore) { bestScore = score; pickCauseway = i; }
    }
    if (pickCauseway >= 0) {
      const wx = candX[pickCauseway], wz = candZ[pickCauseway];
      this.pushSanctuaryBridgeEntry(4, wx, candY[pickCauseway], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }

    // 5. Dawn Arch Viaduct on the outer Sky span (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickCauseway >= 0 && (wx - candX[pickCauseway]) ** 2 + (wz - candZ[pickCauseway]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 30.0) * 0.85 + Math.min(16, (sy - 24) * 0.6);
      if (pickCauseway >= 0) {
        const dot = (wx - cx) * (candX[pickCauseway] - cx) + (wz - cz) * (candZ[pickCauseway] - cz);
        if (dot < 0) score += 22; // opposite outer Sky span
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 13;
      score += hash01(wx, sy, wz, this.seed ^ 9887) * 1.5;
      if (score > bestScore) { bestScore = score; pickViaduct = i; }
    }
    if (pickViaduct >= 0) {
      const wx = candX[pickViaduct], wz = candZ[pickViaduct];
      this.pushSanctuaryBridgeEntry(5, wx, candY[pickViaduct], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- AstralObservatoriesView (Sculpted Grand Astral Observatories) ----------------------------

  private resetAstralObservatorySync(ax: number, ay: number, az: number): void {
    this.astralObservatoryEntries.length = 0;
    this.astralObservatorySyncT = 0;
    this.astralObservatoryLastX = NaN;
    this.astralObservatoryLastZ = NaN;
    this.astralObservatoryLastDim = -1;
    this.astralObservatoryLastAnchorSig = -1;
    this.astralObservatoryArrivalX = ax;
    this.astralObservatoryArrivalY = ay;
    this.astralObservatoryArrivalZ = az;
  }

  private sampleAstralObservatoryColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const head6 = this.world.getBlock(wx, sy + 6, wz);
    if (T_SOLID[head6] || T_LIQUID[head6]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearAstralObservatory(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.astralObservatoryEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushAstralObservatoryEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.astralObservatoryEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.aligned = false;
    slot.snapActive = undefined;
    this.astralObservatoryEntries.push(slot);
  }

  private syncAstralObservatoryProximityAligned(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
  ): void {
    const list = this.astralObservatoryEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= ASTRAL_OBSERVATORY_PROXIMITY_RANGE_SQ;
      if (!pushToView) {
        e.aligned = inProx;
      } else if (e.aligned !== inProx) {
        e.aligned = inProx;
        this.astralObservatoriesView.setObservatoryAligned(e.id, inProx, false);
      }
    }
  }

  /**
   * Zero-allocation deterministic Grand Astral Observatories placement, 12m proximity alignment
   * (`aligned: true` so dome shutters part, sextant tracks, anemometer spins, orrery counter-rotates)
   * & distance culling (`120m`).
   * Overworld (`dim === 0`, 3 slots): `solar_heliostat_dome` on Sanctuary Crown Peak overlook,
   * `glacial_star_sextant` on northern Frostpeak Summit ridge, `nightlord_eclipse_orrery`
   * overlooking southern/western Abyssal Threshold.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_eclipse_orrery` inside the Hollow Threshold vault
   * (`sy >= 31`, 6-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `tempest_barometer_spire` on Sky Citadel outer spire,
   * `solar_heliostat_dome` on opposite elevated Sky Observatory peak (`sy >= 24`, >= 20m separation).
   */
  private updateAstralObservatories(vdt: number, px: number, py: number, pz: number): void {
    this.astralObservatorySyncT -= vdt;
    const dx = px - this.astralObservatoryLastX;
    const dz = pz - this.astralObservatoryLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= ASTRAL_OBSERVATORY_MOVE_SQ;
    const dimChanged = this.astralObservatoryLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8) ^
      ((this.sanctuaryBridgeEntries.length & 7) << 11);
    const anchorsChanged = anchorSig !== this.astralObservatoryLastAnchorSig;

    this.astralObservatoryPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.astralObservatorySyncT > 0) {
      const vis = this.isWorldPropPoolVisible(
        this.astralObservatoryEntries,
        ASTRAL_OBSERVATORY_VISIBILITY_RADIUS,
      );
      this.astralObservatoriesView.group.visible = vis;
      if (vis) {
        this.syncAstralObservatoryProximityAligned(px, py, pz, true);
        this.astralObservatoriesView.update(vdt, this.time, this.astralObservatoryPlayerPos);
      }
      return;
    }

    this.astralObservatorySyncT = ASTRAL_OBSERVATORY_SYNC_INTERVAL;
    this.astralObservatoryLastX = px;
    this.astralObservatoryLastZ = pz;
    this.astralObservatoryLastDim = this.dim;
    this.astralObservatoryLastAnchorSig = anchorSig;

    this.astralObservatoryEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldAstralObservatories();
    } else if (this.dim === 1) {
      this.rebuildHollowAstralObservatories();
    } else if (this.dim === 2) {
      this.rebuildSkyAstralObservatories(px, pz);
    }

    this.syncAstralObservatoryProximityAligned(px, py, pz, false);

    if (this.astralObservatoryEntries.length > 0 || this.astralObservatoriesView.activeCount() > 0) {
      const entries: readonly AstralObservatorySlot[] = this.astralObservatoryEntries;
      this.astralObservatoriesView.syncObservatories(entries, vdt, this.time, this.astralObservatoryPlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(
      this.astralObservatoryEntries,
      ASTRAL_OBSERVATORY_VISIBILITY_RADIUS,
    );
    this.astralObservatoriesView.group.visible = vis;
  }

  private rebuildOverworldAstralObservatories(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Solar Heliostat Dome on Sanctuary Crown Peak overlook
    let domeX = 0;
    let domeY = -1;
    let domeZ = 0;
    let domeBest = -1e9;
    for (let pass = 0; pass < 2 && domeY < 0; pass++) {
      const minR = pass === 0 ? 16 : 12;
      const maxR = pass === 0 ? 48 : 60;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 11.5 * 11.5) continue;
          if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
          if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
          if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
          if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;

          const sy = this.sampleAstralObservatoryColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 34 - Math.abs(dist - 28.0) * 0.8;
          score += clamp((sy - spawnY) * 2.4, -8, 34); // Sanctuary Crown Peak overlook elevation bias
          if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 12;
          if (slope === 0) score += 18;
          if (flat2) score += 16;
          if (
            surf === B.stone_bricks ||
            surf === B.sandstone ||
            surf === B.stone ||
            surf === B.cobble ||
            surf === B.grass
          ) {
            score += 10;
          }
          score += hash01(wx, sy, wz, this.seed ^ 9901) * 1.5;
          if (score > domeBest) {
            domeBest = score;
            domeX = wx;
            domeY = sy;
            domeZ = wz;
          }
        }
      }
    }
    if (domeY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (domeX + 0.5), hsz + 0.5 - (domeZ + 0.5));
      this.pushAstralObservatoryEntry(0, domeX, domeY, domeZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frostpeak Summit Sextant & Abyssal Threshold Orrery
    const candX = this.aoCandX;
    const candY = this.aoCandY;
    const candZ = this.aoCandZ;
    const candSurf = this.aoCandSurf;
    const candSlope = this.aoCandSlope;
    const candFlat2 = this.aoCandFlat2;
    let nCand = 0;

    for (let dz = -72; dz <= 72 && nCand < ASTRAL_OBSERVATORY_MAX_CANDIDATES; dz += 3) {
      for (let dx = -72; dx <= 72 && nCand < ASTRAL_OBSERVATORY_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 72 * 72) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearCampShrine(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 22.0 * 22.0)) continue;

        const sy = this.sampleAstralObservatoryColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 24 * 24;
    let pickSextant = -1;
    let pickOrrery = -1;

    // 1. Glacial Star Sextant on northern Frostpeak Summit ridge
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 18.0) * 1.35;
      } else {
        score += (dz <= -14 ? 32 : 4) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dz < 0) score += 14;
      if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 14; // summit ridge rim bias
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 14;
      score += clamp((sy - spawnY) * 2.3, -6, 32);
      score += hash01(wx, sy, wz, this.seed ^ 9929) * 1.5;
      if (score > bestScore) { bestScore = score; pickSextant = i; }
    }
    if (pickSextant >= 0) {
      const wx = candX[pickSextant], sy = candY[pickSextant], wz = candZ[pickSextant];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushAstralObservatoryEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Nightlord Eclipse Orrery overlooking southern/western Abyssal Threshold
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickSextant >= 0 && (wx - candX[pickSextant]) ** 2 + (wz - candZ[pickSextant]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 18.0) * 1.35;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 16 : 2) - Math.abs(dist - 48.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 10;
      if (this.hasSkyDockDropoff(wx, sy, wz, 3)) score += 14; // threshold overlook rim bias
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 15;
      if (candSlope[i] === 0) score += 14;
      if (candFlat2[i] === 1) score += 13;
      score += clamp((sy - spawnY) * 1.8, -6, 26);
      score += hash01(wx, sy, wz, this.seed ^ 9967) * 1.5;
      if (score > bestScore) { bestScore = score; pickOrrery = i; }
    }
    if (pickOrrery >= 0) {
      const wx = candX[pickOrrery], sy = candY[pickOrrery], wz = candZ[pickOrrery];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushAstralObservatoryEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowAstralObservatories(): void {
    const w = this.world;
    let ax = Math.floor(this.astralObservatoryArrivalX);
    let ay = Math.floor(this.astralObservatoryArrivalY);
    let az = Math.floor(this.astralObservatoryArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.aoCandX;
    const candY = this.aoCandY;
    const candZ = this.aoCandZ;
    const candSurf = this.aoCandSurf;
    const candFlat2 = this.aoCandFlat2;
    let nCand = 0;

    for (let dz = -42; dz <= 42 && nCand < ASTRAL_OBSERVATORY_MAX_CANDIDATES; dz += 2) {
      for (let dx = -42; dx <= 42 && nCand < ASTRAL_OBSERVATORY_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 42 * 42) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        // Enforce strict 6-block ceiling clearance for 4.15m Nightlord Eclipse Orrery vault
        const head6 = w.getBlock(wx, sy + 6, wz);
        if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 1) === 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Eclipse Orrery inside the Hollow Threshold vault (`sy >= 31`, 6-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 23.0) * 1.0 - Math.abs(sy - ay) * 1.35;
      if (candFlat2[i] === 1) score += 16;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 9991) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      this.pushAstralObservatoryEntry(3, wx, sy, wz, Math.atan2(ax - wx, az - wz), 1.02);
    }
  }

  private rebuildSkyAstralObservatories(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.astralObservatoryArrivalX);
    let az = Math.floor(this.astralObservatoryArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.aoCandX;
    const candY = this.aoCandY;
    const candZ = this.aoCandZ;
    const candSurf = this.aoCandSurf;
    const candSlope = this.aoCandSlope;
    const candFlat2 = this.aoCandFlat2;
    let nCand = 0;

    for (let dz = -54; dz <= 54 && nCand < ASTRAL_OBSERVATORY_MAX_CANDIDATES; dz += 2) {
      for (let dx = -54; dx <= 54 && nCand < ASTRAL_OBSERVATORY_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 54 * 54) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;

        const sy = this.sampleAstralObservatoryColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickSpire = -1;
    let pickDome = -1;

    // 4. Tempest Barometer Spire on Sky Citadel outer spire (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 25.0) * 0.9 + Math.min(24, (sy - 24) * 0.85);
      if (this.hasSkyDockDropoff(wx, sy, wz, 4)) score += 16; // outer spire cliff edge bias
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 16;
      if (candFlat2[i] === 1) score += 14;
      score += hash01(wx, sy, wz, this.seed ^ 10037) * 1.5;
      if (score > bestScore) { bestScore = score; pickSpire = i; }
    }
    if (pickSpire >= 0) {
      const wx = candX[pickSpire], wz = candZ[pickSpire];
      this.pushAstralObservatoryEntry(4, wx, candY[pickSpire], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }

    // 5. Solar Heliostat Dome on opposite elevated Sky Observatory peak (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickSpire >= 0 && (wx - candX[pickSpire]) ** 2 + (wz - candZ[pickSpire]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 33 - Math.abs(dist - 32.0) * 0.8 + Math.min(24, (sy - 24) * 0.85);
      if (pickSpire >= 0) {
        const dot = (wx - cx) * (candX[pickSpire] - cx) + (wz - cz) * (candZ[pickSpire] - cz);
        if (dot < 0) score += 24; // opposite elevated Sky Observatory peak
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 15;
      if (candFlat2[i] === 1) score += 13;
      score += hash01(wx, sy, wz, this.seed ^ 10069) * 1.5;
      if (score > bestScore) { bestScore = score; pickDome = i; }
    }
    if (pickDome >= 0) {
      const wx = candX[pickDome], wz = candZ[pickDome];
      this.pushAstralObservatoryEntry(5, wx, candY[pickDome], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- CitadelGatesView (Sculpted Monumental Citadel Gates & Portcullises) ----------------------

  private resetCitadelGateSync(ax: number, ay: number, az: number): void {
    this.citadelGateEntries.length = 0;
    this.citadelGateSyncT = 0;
    this.citadelGateLastX = NaN;
    this.citadelGateLastZ = NaN;
    this.citadelGateLastDim = -1;
    this.citadelGateLastAnchorSig = -1;
    this.citadelGateArrivalX = ax;
    this.citadelGateArrivalY = ay;
    this.citadelGateArrivalZ = az;
  }

  private sampleCitadelGateColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const head6 = this.world.getBlock(wx, sy + 6, wz);
    if (T_SOLID[head6] || T_LIQUID[head6]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearCitadelGate(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.citadelGateEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushCitadelGateEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.citadelGateEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.open = false;
    slot.snapActive = undefined;
    this.citadelGateEntries.push(slot);
  }

  private syncCitadelGateProximityOpen(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
  ): void {
    const list = this.citadelGateEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= CITADEL_GATE_PROXIMITY_RANGE_SQ;
      if (!pushToView) {
        e.open = inProx;
      } else if (e.open !== inProx) {
        e.open = inProx;
        this.citadelGatesView.setGateOpen(e.id, inProx, false);
      }
    }
  }

  /**
   * Zero-allocation deterministic Citadel Gates & Portcullises placement, 14m proximity opening
   * (`open: true` so bronze doors swing open, portcullis lifts, aether barrier parts, and
   * eclipse seal splits & ascends) & distance culling (`120m`).
   * Overworld (`dim === 0`, 3 slots): `dawn_triumphal_arch` on Sanctuary Royal Road approach,
   * `frost_iron_portcullis` at northern Frostpeak Keep approach, `nightlord_obsidian_gate`
   * guarding southern/western Abyssal Threshold.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_obsidian_gate` guarding Hollow Threshold Vault
   * (`sy >= 31`, 6-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `tempest_aether_pylon_gate` at Sky Citadel Entry,
   * `dawn_triumphal_arch` on opposite elevated Sky Citadel approach (`sy >= 24`, >= 20m separation).
   */
  private updateCitadelGates(vdt: number, px: number, py: number, pz: number): void {
    this.citadelGateSyncT -= vdt;
    const dx = px - this.citadelGateLastX;
    const dz = pz - this.citadelGateLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= CITADEL_GATE_MOVE_SQ;
    const dimChanged = this.citadelGateLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8) ^
      ((this.sanctuaryBridgeEntries.length & 7) << 11) ^
      ((this.astralObservatoryEntries.length & 7) << 14);
    const anchorsChanged = anchorSig !== this.citadelGateLastAnchorSig;

    this.citadelGatePlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.citadelGateSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(
        this.citadelGateEntries,
        CITADEL_GATE_VISIBILITY_RADIUS,
      );
      this.citadelGatesView.group.visible = vis;
      if (vis) {
        this.syncCitadelGateProximityOpen(px, py, pz, true);
        this.citadelGatesView.update(vdt, this.time, this.citadelGatePlayerPos);
      }
      return;
    }

    this.citadelGateSyncT = CITADEL_GATE_SYNC_INTERVAL;
    this.citadelGateLastX = px;
    this.citadelGateLastZ = pz;
    this.citadelGateLastDim = this.dim;
    this.citadelGateLastAnchorSig = anchorSig;

    this.citadelGateEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldCitadelGates();
    } else if (this.dim === 1) {
      this.rebuildHollowCitadelGates();
    } else if (this.dim === 2) {
      this.rebuildSkyCitadelGates(px, pz);
    }

    this.syncCitadelGateProximityOpen(px, py, pz, false);

    if (this.citadelGateEntries.length > 0 || this.citadelGatesView.activeCount() > 0) {
      const entries: readonly CitadelGateSlot[] = this.citadelGateEntries;
      this.citadelGatesView.syncGates(entries, vdt, this.time, this.citadelGatePlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(
      this.citadelGateEntries,
      CITADEL_GATE_VISIBILITY_RADIUS,
    );
    this.citadelGatesView.group.visible = vis;
  }

  private rebuildOverworldCitadelGates(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Triumphal Arch on Sanctuary Royal Road approach
    let archX = 0;
    let archY = -1;
    let archZ = 0;
    let archBest = -1e9;
    for (let pass = 0; pass < 2 && archY < 0; pass++) {
      const minR = pass === 0 ? 14 : 10;
      const maxR = pass === 0 ? 44 : 58;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 11.0 * 11.0) continue;
          if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
          if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
          if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
          if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;
          if (this.isNearAstralObservatory(wx, wz, 10.5 * 10.5)) continue;

          const sy = this.sampleCitadelGateColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 38 - Math.abs(dist - 22.0) * 0.95;
          score -= Math.abs(sy - spawnY) * 1.4; // Royal Road level approach bias
          if (slope === 0) score += 22;
          if (flat2) score += 18;
          if (
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.sandstone ||
            surf === B.gravel ||
            surf === B.grass
          ) {
            score += 12;
          }
          score += hash01(wx, sy, wz, this.seed ^ 10111) * 1.5;
          if (score > archBest) {
            archBest = score;
            archX = wx;
            archY = sy;
            archZ = wz;
          }
        }
      }
    }
    if (archY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (archX + 0.5), hsz + 0.5 - (archZ + 0.5));
      this.pushCitadelGateEntry(0, archX, archY, archZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frostpeak Keep Portcullis & Abyssal Threshold Gate
    const candX = this.cgCandX;
    const candY = this.cgCandY;
    const candZ = this.cgCandZ;
    const candSurf = this.cgCandSurf;
    const candSlope = this.cgCandSlope;
    const candFlat2 = this.cgCandFlat2;
    let nCand = 0;

    for (let dz = -72; dz <= 72 && nCand < CITADEL_GATE_MAX_CANDIDATES; dz += 3) {
      for (let dx = -72; dx <= 72 && nCand < CITADEL_GATE_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 72 * 72) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearCampShrine(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 10.5 * 10.5)) continue;
        if (this.isNearCitadelGate(wx, wz, 22.0 * 22.0)) continue;

        const sy = this.sampleCitadelGateColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 24 * 24;
    let pickFrost = -1;
    let pickObsidian = -1;

    // 1. Frost Iron Portcullis at northern Frostpeak Keep approach
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.35;
      } else {
        score += (dz <= -14 ? 32 : 4) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dz < 0) score += 16;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += clamp((sy - spawnY) * 1.2, -6, 20);
      score += hash01(wx, sy, wz, this.seed ^ 10141) * 1.5;
      if (score > bestScore) { bestScore = score; pickFrost = i; }
    }
    if (pickFrost >= 0) {
      const wx = candX[pickFrost], sy = candY[pickFrost], wz = candZ[pickFrost];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushCitadelGateEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Nightlord Obsidian Gate guarding southern/western Abyssal Threshold
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickFrost >= 0 && (wx - candX[pickFrost]) ** 2 + (wz - candZ[pickFrost]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.35;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 16 : 2) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 12;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 16;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 10177) * 1.5;
      if (score > bestScore) { bestScore = score; pickObsidian = i; }
    }
    if (pickObsidian >= 0) {
      const wx = candX[pickObsidian], sy = candY[pickObsidian], wz = candZ[pickObsidian];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushCitadelGateEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowCitadelGates(): void {
    const w = this.world;
    let ax = Math.floor(this.citadelGateArrivalX);
    let ay = Math.floor(this.citadelGateArrivalY);
    let az = Math.floor(this.citadelGateArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.cgCandX;
    const candY = this.cgCandY;
    const candZ = this.cgCandZ;
    const candSurf = this.cgCandSurf;
    const candFlat2 = this.cgCandFlat2;
    let nCand = 0;

    for (let dz = -42; dz <= 42 && nCand < CITADEL_GATE_MAX_CANDIDATES; dz += 2) {
      for (let dx = -42; dx <= 42 && nCand < CITADEL_GATE_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 42 * 42) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 10.5 * 10.5)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        // Enforce strict 6-block ceiling clearance for 5.05m Nightlord Obsidian Gate vault
        const head6 = w.getBlock(wx, sy + 6, wz);
        if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 1) === 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Obsidian Gate guarding the Hollow Threshold Vault (`sy >= 31`, 6-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 20.0) * 1.0 - Math.abs(sy - ay) * 1.35;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 10211) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      this.pushCitadelGateEntry(3, wx, sy, wz, Math.atan2(ax - wx, az - wz), 1.02);
    }
  }

  private rebuildSkyCitadelGates(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.citadelGateArrivalX);
    let az = Math.floor(this.citadelGateArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.cgCandX;
    const candY = this.cgCandY;
    const candZ = this.cgCandZ;
    const candSurf = this.cgCandSurf;
    const candSlope = this.cgCandSlope;
    const candFlat2 = this.cgCandFlat2;
    let nCand = 0;

    for (let dz = -54; dz <= 54 && nCand < CITADEL_GATE_MAX_CANDIDATES; dz += 2) {
      for (let dx = -54; dx <= 54 && nCand < CITADEL_GATE_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 54 * 54) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSkyDock(wx, wz, 9.2 * 9.2)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 10.5 * 10.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 10.5 * 10.5)) continue;

        const sy = this.sampleCitadelGateColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickPylon = -1;
    let pickDawn = -1;

    // 4. Tempest Aether Pylon Gate at Sky Citadel Entry (`sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 21.0) * 0.95 + Math.min(20, (sy - 24) * 0.7);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += hash01(wx, sy, wz, this.seed ^ 10247) * 1.5;
      if (score > bestScore) { bestScore = score; pickPylon = i; }
    }
    if (pickPylon >= 0) {
      const wx = candX[pickPylon], wz = candZ[pickPylon];
      this.pushCitadelGateEntry(4, wx, candY[pickPylon], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }

    // 5. Dawn Triumphal Arch on opposite elevated Sky Citadel approach (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickPylon >= 0 && (wx - candX[pickPylon]) ** 2 + (wz - candZ[pickPylon]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 28.0) * 0.85 + Math.min(22, (sy - 24) * 0.75);
      if (pickPylon >= 0) {
        const dot = (wx - cx) * (candX[pickPylon] - cx) + (wz - cz) * (candZ[pickPylon] - cz);
        if (dot < 0) score += 24; // opposite elevated Sky Citadel approach
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 10289) * 1.5;
      if (score > bestScore) { bestScore = score; pickDawn = i; }
    }
    if (pickDawn >= 0) {
      const wx = candX[pickDawn], wz = candZ[pickDawn];
      this.pushCitadelGateEntry(5, wx, candY[pickDawn], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- SanctuaryFountainsView (Sculpted Monumental Sanctuary Fountains & Wellsprings) -----------

  private resetSanctuaryFountainSync(ax: number, ay: number, az: number): void {
    this.sanctuaryFountainEntries.length = 0;
    this.sanctuaryFountainFlowState.fill(0);
    this.sanctuaryFountainSfxNextAt.fill(0);
    this.lastSanctuaryFountainSfxAt = -1e9;
    this.sanctuaryFountainSyncT = 0;
    this.sanctuaryFountainLastX = NaN;
    this.sanctuaryFountainLastZ = NaN;
    this.sanctuaryFountainLastDim = -1;
    this.sanctuaryFountainLastAnchorSig = -1;
    this.sanctuaryFountainArrivalX = ax;
    this.sanctuaryFountainArrivalY = ay;
    this.sanctuaryFountainArrivalZ = az;
  }

  private sampleSanctuaryFountainColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    return sy;
  }

  private isNearSanctuaryFountain(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.sanctuaryFountainEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private pushSanctuaryFountainEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.sanctuaryFountainEntryPool[slotIdx];
    slot.x = wx + 0.5;
    slot.y = sy + 1;
    slot.z = wz + 0.5;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.flowing = slot.baseFlowing;
    slot.snapActive = slot.baseFlowing ? true : undefined;
    this.sanctuaryFountainEntries.push(slot);
  }

  private syncSanctuaryFountainProximityFlow(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
    snap = false,
  ): void {
    const list = this.sanctuaryFountainEntries;
    const now = this.time;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= SANCTUARY_FOUNTAIN_PROXIMITY_RANGE_SQ;
      const shouldFlow = e.baseFlowing || inProx;
      const prevState = this.sanctuaryFountainFlowState[e.slotIdx];
      this.sanctuaryFountainFlowState[e.slotIdx] = shouldFlow ? 2 : 1;
      if (!pushToView) {
        e.flowing = shouldFlow;
      } else if (e.flowing !== shouldFlow) {
        e.flowing = shouldFlow;
        this.sanctuaryFountainsView.setFountainFlowing(e.id, shouldFlow, false);
      }
      if (
        !snap &&
        prevState === 1 &&
        shouldFlow &&
        this.ready &&
        !this.stats.dead &&
        now >= this.sanctuaryFountainSfxNextAt[e.slotIdx] &&
        now - this.lastSanctuaryFountainSfxAt >= 1.4
      ) {
        this.sanctuaryFountainSfxNextAt[e.slotIdx] = now + 5.5;
        this.lastSanctuaryFountainSfxAt = now;
        const pitch =
          e.kind === 'glacial_spring_basin' ? 1.08 :
          e.kind === 'tempest_aether_geyser' ? 1.04 :
          e.kind === 'nightlord_ichor_font' ? 0.88 :
          1.0;
        this.audio?.playSanctuaryFountainShimmer(0.82, pitch, this.setAudioPos3(e.x, e.y + 1.8, e.z));
      }
    }
  }

  /**
   * Zero-allocation deterministic Monumental Sanctuary Fountains & Elemental Wellsprings placement,
   * dynamic 12m player proximity flow boost & distance culling (`110m`).
   * Overworld (`dim === 0`, 3 slots): `dawn_sunbasin_fountain` in Sanctuary Town Square (starts flowing!),
   * `glacial_spring_basin` on northern Frostpeak Terrace, `nightlord_ichor_font` near southern/western
   * Abyssal Courtyard.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_ichor_font` inside the Hollow Sanctum Courtyard
   * (`sy >= 31`, 5-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `tempest_aether_geyser` in the Sky Citadel Garden (starts flowing!),
   * `dawn_sunbasin_fountain` on the opposite Sky Terrace (`sy >= 24`, >= 20m separation).
   */
  private updateSanctuaryFountains(vdt: number, px: number, py: number, pz: number): void {
    this.sanctuaryFountainSyncT -= vdt;
    const dx = px - this.sanctuaryFountainLastX;
    const dz = pz - this.sanctuaryFountainLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= SANCTUARY_FOUNTAIN_MOVE_SQ;
    const dimChanged = this.sanctuaryFountainLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8) ^
      ((this.sanctuaryBridgeEntries.length & 7) << 11) ^
      ((this.astralObservatoryEntries.length & 7) << 14) ^
      ((this.citadelGateEntries.length & 7) << 17);
    const anchorsChanged = anchorSig !== this.sanctuaryFountainLastAnchorSig;

    this.sanctuaryFountainPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.sanctuaryFountainSyncT > 0) {
      const vis = this.isWorldPropPoolVisible(
        this.sanctuaryFountainEntries,
        SANCTUARY_FOUNTAIN_VISIBILITY_RADIUS,
      );
      this.sanctuaryFountainsView.group.visible = vis;
      if (vis) {
        this.syncSanctuaryFountainProximityFlow(px, py, pz, true);
        this.sanctuaryFountainsView.update(vdt, this.time, this.sanctuaryFountainPlayerPos);
      }
      return;
    }

    this.sanctuaryFountainSyncT = SANCTUARY_FOUNTAIN_SYNC_INTERVAL;
    this.sanctuaryFountainLastX = px;
    this.sanctuaryFountainLastZ = pz;
    this.sanctuaryFountainLastDim = this.dim;
    this.sanctuaryFountainLastAnchorSig = anchorSig;

    this.sanctuaryFountainEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldSanctuaryFountains();
    } else if (this.dim === 1) {
      this.rebuildHollowSanctuaryFountains();
    } else if (this.dim === 2) {
      this.rebuildSkySanctuaryFountains(px, pz);
    }

    this.syncSanctuaryFountainProximityFlow(px, py, pz, false, dimChanged);

    if (this.sanctuaryFountainEntries.length > 0 || this.sanctuaryFountainsView.activeCount() > 0) {
      const entries: readonly SanctuaryFountainSlot[] = this.sanctuaryFountainEntries;
      this.sanctuaryFountainsView.syncFountains(entries, vdt, this.time, this.sanctuaryFountainPlayerPos);
    }
    const vis = this.isWorldPropPoolVisible(
      this.sanctuaryFountainEntries,
      SANCTUARY_FOUNTAIN_VISIBILITY_RADIUS,
    );
    this.sanctuaryFountainsView.group.visible = vis;
  }

  private rebuildOverworldSanctuaryFountains(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Sunbasin Fountain in Sanctuary Town Square (starts flowing!)
    let dawnX = 0;
    let dawnY = -1;
    let dawnZ = 0;
    let dawnBest = -1e9;
    for (let pass = 0; pass < 2 && dawnY < 0; pass++) {
      const minR = pass === 0 ? 8 : 6;
      const maxR = pass === 0 ? 36 : 52;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 8.0 * 8.0) continue;
          if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearTownMarket(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.5 * 8.5)) continue;
          if (this.isNearSkyDock(wx, wz, 8.8 * 8.8)) continue;
          if (this.isNearCitadelRelic(wx, wz, 8.8 * 8.8)) continue;
          if (this.isNearSanctuaryBridge(wx, wz, 9.5 * 9.5)) continue;
          if (this.isNearAstralObservatory(wx, wz, 9.5 * 9.5)) continue;
          if (this.isNearCitadelGate(wx, wz, 9.5 * 9.5)) continue;

          const sy = this.sampleSanctuaryFountainColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 40 - Math.abs(dist - 15.0) * 1.05;
          score -= Math.abs(sy - spawnY) * 1.5; // Town Square level plaza bias
          if (slope === 0) score += 22;
          if (flat2) score += 18;
          if (
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.sandstone ||
            surf === B.gravel ||
            surf === B.grass
          ) {
            score += 12;
          }
          score += hash01(wx, sy, wz, this.seed ^ 10313) * 1.5;
          if (score > dawnBest) {
            dawnBest = score;
            dawnX = wx;
            dawnY = sy;
            dawnZ = wz;
          }
        }
      }
    }
    if (dawnY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (dawnX + 0.5), hsz + 0.5 - (dawnZ + 0.5));
      this.pushSanctuaryFountainEntry(0, dawnX, dawnY, dawnZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frostpeak Glacial Spring & southern/western Abyssal Courtyard Font
    const candX = this.sfCandX;
    const candY = this.sfCandY;
    const candZ = this.sfCandZ;
    const candSurf = this.sfCandSurf;
    const candSlope = this.sfCandSlope;
    const candFlat2 = this.sfCandFlat2;
    let nCand = 0;

    for (let dz = -72; dz <= 72 && nCand < SANCTUARY_FOUNTAIN_MAX_CANDIDATES; dz += 3) {
      for (let dx = -72; dx <= 72 && nCand < SANCTUARY_FOUNTAIN_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 22 * 22 || d2 > 72 * 72) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTownMarket(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.5 * 8.5)) continue;
        if (this.isNearSkyDock(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearCitadelRelic(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 22.0 * 22.0)) continue;

        const sy = this.sampleSanctuaryFountainColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 24 * 24;
    let pickGlacial = -1;
    let pickIchor = -1;

    // 1. Glacial Spring Basin on northern Frostpeak Terrace
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 15.0) * 1.35;
      } else {
        score += (dz <= -14 ? 32 : 4) - Math.abs(dist - 42.0) * 0.55;
      }
      if (dz < 0) score += 16;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += clamp((sy - spawnY) * 1.15, -6, 20);
      score += hash01(wx, sy, wz, this.seed ^ 10343) * 1.5;
      if (score > bestScore) { bestScore = score; pickGlacial = i; }
    }
    if (pickGlacial >= 0) {
      const wx = candX[pickGlacial], sy = candY[pickGlacial], wz = candZ[pickGlacial];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushSanctuaryFountainEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Nightlord Ichor Font near southern/western Abyssal Courtyard
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickGlacial >= 0 && (wx - candX[pickGlacial]) ** 2 + (wz - candZ[pickGlacial]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 15.0) * 1.35;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 16 : 2) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 12;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 16;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 10369) * 1.5;
      if (score > bestScore) { bestScore = score; pickIchor = i; }
    }
    if (pickIchor >= 0) {
      const wx = candX[pickIchor], sy = candY[pickIchor], wz = candZ[pickIchor];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushSanctuaryFountainEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowSanctuaryFountains(): void {
    const w = this.world;
    let ax = Math.floor(this.sanctuaryFountainArrivalX);
    let ay = Math.floor(this.sanctuaryFountainArrivalY);
    let az = Math.floor(this.sanctuaryFountainArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.sfCandX;
    const candY = this.sfCandY;
    const candZ = this.sfCandZ;
    const candSurf = this.sfCandSurf;
    const candFlat2 = this.sfCandFlat2;
    let nCand = 0;

    for (let dz = -42; dz <= 42 && nCand < SANCTUARY_FOUNTAIN_MAX_CANDIDATES; dz += 2) {
      for (let dx = -42; dx <= 42 && nCand < SANCTUARY_FOUNTAIN_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 11 * 11 || d2 > 42 * 42) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.0 * 5.0)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 5.8 * 5.8)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearCampShrine(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.5 * 8.5)) continue;
        if (this.isNearSkyDock(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearCitadelRelic(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.5 * 9.5)) continue;

        // `sampleHollowGuardianStatueColumn` enforces `sy >= 31` & 5-block ceiling clearance (`dy = 1..5`)
        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 1) === 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Ichor Font inside the Hollow Sanctum Courtyard (`sy >= 31`, 5-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 18.0) * 1.0 - Math.abs(sy - ay) * 1.35;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 10399) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      this.pushSanctuaryFountainEntry(3, wx, sy, wz, Math.atan2(ax - wx, az - wz), 1.02);
    }
  }

  private rebuildSkySanctuaryFountains(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.sanctuaryFountainArrivalX);
    let az = Math.floor(this.sanctuaryFountainArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 12 * 12;

    const candX = this.sfCandX;
    const candY = this.sfCandY;
    const candZ = this.sfCandZ;
    const candSurf = this.sfCandSurf;
    const candSlope = this.sfCandSlope;
    const candFlat2 = this.sfCandFlat2;
    let nCand = 0;

    for (let dz = -54; dz <= 54 && nCand < SANCTUARY_FOUNTAIN_MAX_CANDIDATES; dz += 2) {
      for (let dx = -54; dx <= 54 && nCand < SANCTUARY_FOUNTAIN_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 13 * 13 || d2 > 54 * 54) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearPortalGateway(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 5.8 * 5.8)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearTrophyMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.5 * 8.5)) continue;
        if (this.isNearSkyDock(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearCitadelRelic(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.5 * 9.5)) continue;

        const sy = this.sampleSanctuaryFountainColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickGeyser = -1;
    let pickDawn = -1;

    // 4. Tempest Aether Geyser in the Sky Citadel Garden (starts flowing!, `sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 19.0) * 0.95 + Math.min(20, (sy - 24) * 0.7);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += hash01(wx, sy, wz, this.seed ^ 10427) * 1.5;
      if (score > bestScore) { bestScore = score; pickGeyser = i; }
    }
    if (pickGeyser >= 0) {
      const wx = candX[pickGeyser], wz = candZ[pickGeyser];
      this.pushSanctuaryFountainEntry(4, wx, candY[pickGeyser], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }

    // 5. Dawn Sunbasin Fountain on the opposite Sky Terrace (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickGeyser >= 0 && (wx - candX[pickGeyser]) ** 2 + (wz - candZ[pickGeyser]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 26.0) * 0.85 + Math.min(22, (sy - 24) * 0.75);
      if (pickGeyser >= 0) {
        const dot = (wx - cx) * (candX[pickGeyser] - cx) + (wz - cz) * (candZ[pickGeyser] - cz);
        if (dot < 0) score += 24; // opposite Sky Terrace
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 10459) * 1.5;
      if (score > bestScore) { bestScore = score; pickDawn = i; }
    }
    if (pickDawn >= 0) {
      const wx = candX[pickDawn], wz = candZ[pickDawn];
      this.pushSanctuaryFountainEntry(5, wx, candY[pickDawn], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- ClockTowersView (Sculpted Monumental Realm Clock-Towers & Sun-Chime Belfries) -----------

  private resetClockTowerSync(ax: number, ay: number, az: number): void {
    this.clockTowerEntries.length = 0;
    this.clockTowerChimeState.fill(0);
    this.clockTowerSfxNextAt.fill(0);
    this.lastClockTowerSfxAt = -1e9;
    this.clockTowerSyncT = 0;
    this.clockTowerLastX = NaN;
    this.clockTowerLastZ = NaN;
    this.clockTowerLastDim = -1;
    this.clockTowerLastAnchorSig = -1;
    this.clockTowerArrivalX = ax;
    this.clockTowerArrivalY = ay;
    this.clockTowerArrivalZ = az;
  }

  private sampleClockTowerColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const w = this.world;
    const head6 = w.getBlock(wx, sy + 6, wz);
    if (T_SOLID[head6] || T_LIQUID[head6]) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    // Keep the 3x3 base ring at `sy + 1` free of crafting stations, doors, chests, or masonry
    for (let dz = -1; dz <= 1; dz += 2) {
      for (let dx = -1; dx <= 1; dx += 2) {
        const corner = w.getBlock(wx + dx, sy + 1, wz + dz);
        if (T_SOLID[corner] || T_LIQUID[corner] || RITUAL_BANNER_DOOR_IDS.has(corner)) return -1;
      }
    }
    return sy;
  }

  private isNearClockTower(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.clockTowerEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private resolveClockTowerProgressionChiming(kind: ClockTowerKind): boolean {
    const flags = this.flags;
    if (flags.has('tower:all') || flags.has('clock:all') || flags.has('tower_chiming:all')) {
      return true;
    }
    const kills = this.bossKillCount;
    switch (kind) {
      case 'dawn_horologium_tower':
        return (
          flags.has('tower:dawn_horologium_tower') ||
          flags.has('clock:dawn_horologium_tower') ||
          flags.has('tower_chiming:dawn_horologium_tower') ||
          flags.has('dawn_horologium_tower') ||
          flags.has('boss_luminarch') ||
          flags.has('b_luminarch') ||
          flags.has('domain_solar_cleared') ||
          flags.has('domain:solar') ||
          flags.has('boss:8') ||
          (kills.get('b_luminarch') ?? 0) > 0 ||
          (kills.get('b_ignis') ?? 0) > 0 ||
          (kills.get('b_sovereign') ?? 0) > 0 ||
          (kills.get('b_seraph') ?? 0) > 0 ||
          (kills.get('b_arbiter') ?? 0) > 0
        );
      case 'glacial_pendulum_spire':
        return (
          flags.has('tower:glacial_pendulum_spire') ||
          flags.has('clock:glacial_pendulum_spire') ||
          flags.has('tower_chiming:glacial_pendulum_spire') ||
          flags.has('glacial_pendulum_spire') ||
          flags.has('boss_glacies') ||
          flags.has('b_glacies') ||
          flags.has('domain_frost_cleared') ||
          flags.has('domain:frost') ||
          flags.has('boss:3') ||
          (kills.get('b_glacies') ?? 0) > 0 ||
          (kills.get('b_warden') ?? 0) > 0
        );
      case 'tempest_gearwork_belfry':
        return (
          flags.has('tower:tempest_gearwork_belfry') ||
          flags.has('clock:tempest_gearwork_belfry') ||
          flags.has('tower_chiming:tempest_gearwork_belfry') ||
          flags.has('tempest_gearwork_belfry') ||
          flags.has('boss_tempest') ||
          flags.has('b_tempest') ||
          flags.has('domain_storm_cleared') ||
          flags.has('domain:tempest') ||
          flags.has('boss:5') ||
          (kills.get('b_tempest') ?? 0) > 0 ||
          (kills.get('b_regent') ?? 0) > 0 ||
          (kills.get('b_harrier') ?? 0) > 0
        );
      case 'nightlord_hourglass_monolith':
        return (
          flags.has('tower:nightlord_hourglass_monolith') ||
          flags.has('clock:nightlord_hourglass_monolith') ||
          flags.has('tower_chiming:nightlord_hourglass_monolith') ||
          flags.has('nightlord_hourglass_monolith') ||
          flags.has('boss_kalanasa') ||
          flags.has('b_kalanasa') ||
          flags.has('kalanasa_slain') ||
          flags.has('domain_void_cleared') ||
          flags.has('domain:void') ||
          flags.has('domain:moonsword') ||
          flags.has('boss:7') ||
          (kills.get('b_kalanasa') ?? 0) > 0 ||
          (kills.get('b_void') ?? 0) > 0 ||
          (kills.get('b_eclipse') ?? 0) > 0 ||
          (kills.get('b_abyssal') ?? 0) > 0 ||
          (kills.get('b_hart') ?? 0) > 0
        );
    }
  }

  private pushClockTowerEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.clockTowerEntryPool[slotIdx];
    const cx = wx + 0.5;
    const cz = wz + 0.5;
    const gy = floorNear(this.world, cx, cz, sy + 1);
    const awakened = slot.baseChiming || this.resolveClockTowerProgressionChiming(slot.kind);
    slot.x = cx;
    slot.y = Number.isFinite(gy) ? gy : sy + 1;
    slot.z = cz;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.chiming = awakened;
    slot.snapActive = awakened ? true : undefined;
    this.clockTowerEntries.push(slot);
  }

  private syncClockTowerChimingState(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
    snap = false,
  ): void {
    const list = this.clockTowerEntries;
    const now = this.time;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= CLOCK_TOWER_PROXIMITY_RANGE_SQ;
      const shouldChime =
        e.baseChiming || this.resolveClockTowerProgressionChiming(e.kind) || inProx;
      const prevState = this.clockTowerChimeState[e.slotIdx];
      this.clockTowerChimeState[e.slotIdx] = shouldChime ? 2 : 1;
      if (!pushToView) {
        e.chiming = shouldChime;
      } else if (e.chiming !== shouldChime) {
        e.chiming = shouldChime;
        this.clockTowersView.setTowerChiming(e.id, shouldChime, false);
      }
      if (
        !snap &&
        prevState === 1 &&
        shouldChime &&
        this.ready &&
        !this.stats.dead &&
        now >= this.clockTowerSfxNextAt[e.slotIdx] &&
        now - this.lastClockTowerSfxAt >= 1.6
      ) {
        this.clockTowerSfxNextAt[e.slotIdx] = now + 6.5;
        this.lastClockTowerSfxAt = now;
        const pitch =
          e.kind === 'glacial_pendulum_spire' ? 1.08 :
          e.kind === 'tempest_gearwork_belfry' ? 1.04 :
          e.kind === 'nightlord_hourglass_monolith' ? 0.86 :
          1.0;
        this.audio?.playClockTowerChime(0.86, pitch, this.setAudioPos3(e.x, e.y + 4.5, e.z));
      }
    }
  }

  /**
   * Zero-allocation deterministic Monumental Realm Clock-Towers & Sun-Chime Belfries placement,
   * progression-flag + 14m proximity chiming activation, strict `floorNear` grounding & distance culling (`120m`).
   * Overworld (`dim === 0`, 3 slots): `dawn_horologium_tower` in Sanctuary Plaza (starts chiming!),
   * `glacial_pendulum_spire` on northern Frostpeak Citadel Terrace, `nightlord_hourglass_monolith` near
   * southern/western Abyssal Bastion Courtyard.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_hourglass_monolith` in Hollow Sanctum (`sy >= 31`, 6-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `tempest_gearwork_belfry` in Sky Citadel Gearwork Plaza (starts chiming!),
   * `dawn_horologium_tower` on opposite elevated Sky Sun-Chime Bastion (`sy >= 24`, >= 20m separation).
   */
  private updateClockTowers(vdt: number, px: number, py: number, pz: number): void {
    this.clockTowerSyncT -= vdt;
    const dx = px - this.clockTowerLastX;
    const dz = pz - this.clockTowerLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= CLOCK_TOWER_MOVE_SQ;
    const dimChanged = this.clockTowerLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8) ^
      ((this.sanctuaryBridgeEntries.length & 7) << 11) ^
      ((this.astralObservatoryEntries.length & 7) << 14) ^
      ((this.citadelGateEntries.length & 7) << 17) ^
      ((this.sanctuaryFountainEntries.length & 7) << 20);
    const anchorsChanged = anchorSig !== this.clockTowerLastAnchorSig;

    this.clockTowerPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.clockTowerSyncT > 0) {
      const vis =
        this.clockTowersView.activeCount() > 0 &&
        this.isWorldPropPoolVisible(
          this.clockTowerEntries,
          CLOCK_TOWER_VISIBILITY_RADIUS,
        );
      this.clockTowersView.group.visible = vis;
      if (vis) {
        this.syncClockTowerChimingState(px, py, pz, true);
        this.clockTowersView.update(vdt, this.time, this.clockTowerPlayerPos);
      }
      return;
    }

    this.clockTowerSyncT = CLOCK_TOWER_SYNC_INTERVAL;
    this.clockTowerLastX = px;
    this.clockTowerLastZ = pz;
    this.clockTowerLastDim = this.dim;
    this.clockTowerLastAnchorSig = anchorSig;

    this.clockTowerEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldClockTowers();
    } else if (this.dim === 1) {
      this.rebuildHollowClockTowers();
    } else if (this.dim === 2) {
      this.rebuildSkyClockTowers(px, pz);
    }

    this.syncClockTowerChimingState(px, py, pz, false, dimChanged);

    if (this.clockTowerEntries.length > 0 || this.clockTowersView.activeCount() > 0) {
      const entries: readonly ClockTowerSlot[] = this.clockTowerEntries;
      this.clockTowersView.syncTowers(entries, vdt, this.time, this.clockTowerPlayerPos);
    }
    const vis =
      this.clockTowersView.activeCount() > 0 &&
      this.isWorldPropPoolVisible(
        this.clockTowerEntries,
        CLOCK_TOWER_VISIBILITY_RADIUS,
      );
    this.clockTowersView.group.visible = vis;
  }

  private rebuildOverworldClockTowers(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Horologium Tower in Sanctuary Plaza (starts chiming!)
    let dawnX = 0;
    let dawnY = -1;
    let dawnZ = 0;
    let dawnBest = -1e9;
    for (let pass = 0; pass < 2 && dawnY < 0; pass++) {
      const minR = pass === 0 ? 11 : 8;
      const maxR = pass === 0 ? 40 : 56;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 9.5 * 9.5) continue;
          if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
          if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;

          const sy = this.sampleClockTowerColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 40 - Math.abs(dist - 19.0) * 1.0;
          score -= Math.abs(sy - spawnY) * 1.45; // Sanctuary Plaza terrace bias
          if (slope === 0) score += 22;
          if (flat2) score += 18;
          if (
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.sandstone ||
            surf === B.gravel ||
            surf === B.grass
          ) {
            score += 12;
          }
          score += hash01(wx, sy, wz, this.seed ^ 10513) * 1.5;
          if (score > dawnBest) {
            dawnBest = score;
            dawnX = wx;
            dawnY = sy;
            dawnZ = wz;
          }
        }
      }
    }
    if (dawnY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (dawnX + 0.5), hsz + 0.5 - (dawnZ + 0.5));
      this.pushClockTowerEntry(0, dawnX, dawnY, dawnZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frostpeak Pendulum Spire & southern/western Abyssal Hourglass Monolith
    const candX = this.ctCandX;
    const candY = this.ctCandY;
    const candZ = this.ctCandZ;
    const candSurf = this.ctCandSurf;
    const candSlope = this.ctCandSlope;
    const candFlat2 = this.ctCandFlat2;
    let nCand = 0;

    for (let dz = -72; dz <= 72 && nCand < CLOCK_TOWER_MAX_CANDIDATES; dz += 3) {
      for (let dx = -72; dx <= 72 && nCand < CLOCK_TOWER_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 72 * 72) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearCampShrine(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 22.0 * 22.0)) continue;

        const sy = this.sampleClockTowerColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 24 * 24;
    let pickGlacial = -1;
    let pickHourglass = -1;

    // 1. Glacial Pendulum Spire on northern Frostpeak Citadel Terrace
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.35;
      } else {
        score += (dz <= -14 ? 32 : 4) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dz < 0) score += 16;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += clamp((sy - spawnY) * 1.2, -6, 20);
      score += hash01(wx, sy, wz, this.seed ^ 10559) * 1.5;
      if (score > bestScore) { bestScore = score; pickGlacial = i; }
    }
    if (pickGlacial >= 0) {
      const wx = candX[pickGlacial], sy = candY[pickGlacial], wz = candZ[pickGlacial];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushClockTowerEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Nightlord Hourglass Monolith near southern/western Abyssal Bastion Courtyard
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickGlacial >= 0 && (wx - candX[pickGlacial]) ** 2 + (wz - candZ[pickGlacial]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.35;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 16 : 2) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 12;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 16;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 10589) * 1.5;
      if (score > bestScore) { bestScore = score; pickHourglass = i; }
    }
    if (pickHourglass >= 0) {
      const wx = candX[pickHourglass], sy = candY[pickHourglass], wz = candZ[pickHourglass];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushClockTowerEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowClockTowers(): void {
    const w = this.world;
    let ax = Math.floor(this.clockTowerArrivalX);
    let ay = Math.floor(this.clockTowerArrivalY);
    let az = Math.floor(this.clockTowerArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.ctCandX;
    const candY = this.ctCandY;
    const candZ = this.ctCandZ;
    const candSurf = this.ctCandSurf;
    const candFlat2 = this.ctCandFlat2;
    let nCand = 0;

    for (let dz = -42; dz <= 42 && nCand < CLOCK_TOWER_MAX_CANDIDATES; dz += 2) {
      for (let dx = -42; dx <= 42 && nCand < CLOCK_TOWER_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 42 * 42) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        // Enforce strict 6-block ceiling clearance for 5.10m Nightlord Hourglass Monolith
        const head6 = w.getBlock(wx, sy + 6, wz);
        if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 1) === 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Hourglass Monolith in the Hollow Sanctum (`sy >= 31`, 6-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 20.0) * 1.0 - Math.abs(sy - ay) * 1.35;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 10613) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      this.pushClockTowerEntry(3, wx, sy, wz, Math.atan2(ax - wx, az - wz), 1.02);
    }
  }

  private rebuildSkyClockTowers(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.clockTowerArrivalX);
    let az = Math.floor(this.clockTowerArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.ctCandX;
    const candY = this.ctCandY;
    const candZ = this.ctCandZ;
    const candSurf = this.ctCandSurf;
    const candSlope = this.ctCandSlope;
    const candFlat2 = this.ctCandFlat2;
    let nCand = 0;

    for (let dz = -54; dz <= 54 && nCand < CLOCK_TOWER_MAX_CANDIDATES; dz += 2) {
      for (let dx = -54; dx <= 54 && nCand < CLOCK_TOWER_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 54 * 54) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;

        const sy = this.sampleClockTowerColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickGearwork = -1;
    let pickDawn = -1;

    // 4. Tempest Gearwork Belfry in Sky Citadel Gearwork Plaza (starts chiming!, `sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 21.0) * 0.95 + Math.min(20, (sy - 24) * 0.7);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += hash01(wx, sy, wz, this.seed ^ 10651) * 1.5;
      if (score > bestScore) { bestScore = score; pickGearwork = i; }
    }
    if (pickGearwork >= 0) {
      const wx = candX[pickGearwork], wz = candZ[pickGearwork];
      this.pushClockTowerEntry(4, wx, candY[pickGearwork], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }

    // 5. Dawn Horologium Tower on opposite elevated Sky Sun-Chime Bastion (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickGearwork >= 0 && (wx - candX[pickGearwork]) ** 2 + (wz - candZ[pickGearwork]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 28.0) * 0.85 + Math.min(22, (sy - 24) * 0.75);
      if (pickGearwork >= 0) {
        const dot = (wx - cx) * (candX[pickGearwork] - cx) + (wz - cz) * (candZ[pickGearwork] - cz);
        if (dot < 0) score += 24; // opposite elevated Sky Sun-Chime Bastion
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 10687) * 1.5;
      if (score > bestScore) { bestScore = score; pickDawn = i; }
    }
    if (pickDawn >= 0) {
      const wx = candX[pickDawn], wz = candZ[pickDawn];
      this.pushClockTowerEntry(5, wx, candY[pickDawn], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- WarMonumentsView (Sculpted Grand Citadel War-Monuments & Oath Cenotaphs) ----------------

  private resetWarMonumentSync(ax: number, ay: number, az: number): void {
    this.warMonumentEntries.length = 0;
    this.warMonumentHonorState.fill(0);
    this.warMonumentSfxNextAt.fill(0);
    this.lastWarMonumentSfxAt = -1e9;
    this.warMonumentSyncT = 0;
    this.warMonumentLastX = NaN;
    this.warMonumentLastZ = NaN;
    this.warMonumentLastDim = -1;
    this.warMonumentLastAnchorSig = -1;
    this.warMonumentArrivalX = ax;
    this.warMonumentArrivalY = ay;
    this.warMonumentArrivalZ = az;
  }

  private sampleWarMonumentColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const w = this.world;
    const head6 = w.getBlock(wx, sy + 6, wz);
    if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    // Keep the entire 3x3 base ring at `sy + 1` free of crafting stations, doors, chests, or masonry
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const ring = w.getBlock(wx + dx, sy + 1, wz + dz);
        if (T_SOLID[ring] || T_LIQUID[ring] || RITUAL_BANNER_DOOR_IDS.has(ring)) return -1;
      }
    }
    return sy;
  }

  private isNearWarMonument(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.warMonumentEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private resolveWarMonumentProgressionHonored(kind: WarMonumentKind): boolean {
    const flags = this.flags;
    if (
      flags.has('monument:all') ||
      flags.has('war_monument:all') ||
      flags.has('citadel_monument:all') ||
      flags.has('monument_honored:all') ||
      flags.has('honored_monument:all') ||
      flags.has('oath_monument:all')
    ) {
      return true;
    }
    const kills = this.bossKillCount;
    switch (kind) {
      case 'dawn_paladin_cenotaph':
        return (
          flags.has('monument:dawn_paladin_cenotaph') ||
          flags.has('war_monument:dawn_paladin_cenotaph') ||
          flags.has('citadel_monument:dawn_paladin_cenotaph') ||
          flags.has('monument_honored:dawn_paladin_cenotaph') ||
          flags.has('monument_dawn_paladin_cenotaph') ||
          flags.has('war_monument_dawn') ||
          flags.has('citadel_monument_dawn') ||
          flags.has('dawn_paladin_cenotaph') ||
          flags.has('boss_ignis') ||
          flags.has('boss_ignis_solar_forge') ||
          flags.has('boss_solar_forge') ||
          flags.has('boss_luminarch') ||
          flags.has('b_luminarch') ||
          flags.has('domain_solar_cleared') ||
          flags.has('domain:solar') ||
          flags.has('boss:8') ||
          (kills.get('b_luminarch') ?? 0) > 0 ||
          (kills.get('b_ignis') ?? 0) > 0 ||
          (kills.get('b_sovereign') ?? 0) > 0 ||
          (kills.get('b_seraph') ?? 0) > 0 ||
          (kills.get('b_arbiter') ?? 0) > 0
        );
      case 'glacial_vanguard_stele':
        return (
          flags.has('monument:glacial_vanguard_stele') ||
          flags.has('war_monument:glacial_vanguard_stele') ||
          flags.has('citadel_monument:glacial_vanguard_stele') ||
          flags.has('monument_honored:glacial_vanguard_stele') ||
          flags.has('monument_glacial_vanguard_stele') ||
          flags.has('war_monument_glacial') ||
          flags.has('war_monument_frost') ||
          flags.has('citadel_monument_glacial') ||
          flags.has('citadel_monument_frost') ||
          flags.has('glacial_vanguard_stele') ||
          flags.has('boss_glacies') ||
          flags.has('boss_glacies_frost_crown') ||
          flags.has('boss_frost_crown') ||
          flags.has('b_glacies') ||
          flags.has('domain_frost_cleared') ||
          flags.has('domain:frost') ||
          flags.has('boss:3') ||
          (kills.get('b_glacies') ?? 0) > 0 ||
          (kills.get('b_warden') ?? 0) > 0
        );
      case 'tempest_valkyrie_obelisk':
        return (
          flags.has('monument:tempest_valkyrie_obelisk') ||
          flags.has('war_monument:tempest_valkyrie_obelisk') ||
          flags.has('citadel_monument:tempest_valkyrie_obelisk') ||
          flags.has('monument_honored:tempest_valkyrie_obelisk') ||
          flags.has('monument_tempest_valkyrie_obelisk') ||
          flags.has('war_monument_tempest') ||
          flags.has('war_monument_storm') ||
          flags.has('citadel_monument_tempest') ||
          flags.has('citadel_monument_storm') ||
          flags.has('tempest_valkyrie_obelisk') ||
          flags.has('boss_tempest') ||
          flags.has('boss_vajra') ||
          flags.has('boss_vajra_jimut') ||
          flags.has('b_tempest') ||
          flags.has('domain_storm_cleared') ||
          flags.has('domain:tempest') ||
          flags.has('boss:5') ||
          (kills.get('b_tempest') ?? 0) > 0 ||
          (kills.get('b_regent') ?? 0) > 0 ||
          (kills.get('b_harrier') ?? 0) > 0
        );
      case 'nightlord_requiem_spire':
        return (
          flags.has('monument:nightlord_requiem_spire') ||
          flags.has('war_monument:nightlord_requiem_spire') ||
          flags.has('citadel_monument:nightlord_requiem_spire') ||
          flags.has('monument_honored:nightlord_requiem_spire') ||
          flags.has('monument_nightlord_requiem_spire') ||
          flags.has('war_monument_nightlord') ||
          flags.has('war_monument_void') ||
          flags.has('citadel_monument_nightlord') ||
          flags.has('citadel_monument_void') ||
          flags.has('nightlord_requiem_spire') ||
          flags.has('boss_kalanasa') ||
          flags.has('boss_nightlord') ||
          flags.has('b_kalanasa') ||
          flags.has('kalanasa_slain') ||
          flags.has('domain_void_cleared') ||
          flags.has('domain:void') ||
          flags.has('domain:moonsword') ||
          flags.has('boss:7') ||
          (kills.get('b_kalanasa') ?? 0) > 0 ||
          (kills.get('b_void') ?? 0) > 0 ||
          (kills.get('b_eclipse') ?? 0) > 0 ||
          (kills.get('b_abyssal') ?? 0) > 0 ||
          (kills.get('b_hart') ?? 0) > 0
        );
    }
  }

  private pushWarMonumentEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.warMonumentEntryPool[slotIdx];
    const cx = wx + 0.5;
    const cz = wz + 0.5;
    const gy = floorNear(this.world, cx, cz, sy + 1);
    const honored = slot.baseHonored || this.resolveWarMonumentProgressionHonored(slot.kind);
    slot.x = cx;
    slot.y = Number.isFinite(gy) ? gy : sy + 1;
    slot.z = cz;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.honored = honored;
    slot.snapActive = honored ? true : undefined;
    this.warMonumentEntries.push(slot);
  }

  private syncWarMonumentHonoredState(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
    snap = false,
  ): void {
    const list = this.warMonumentEntries;
    const now = this.time;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= WAR_MONUMENT_PROXIMITY_RANGE_SQ;
      const shouldHonor =
        e.baseHonored || this.resolveWarMonumentProgressionHonored(e.kind) || inProx;
      const prevState = this.warMonumentHonorState[e.slotIdx];
      this.warMonumentHonorState[e.slotIdx] = shouldHonor ? 2 : 1;
      if (!pushToView) {
        e.honored = shouldHonor;
      } else if (e.honored !== shouldHonor) {
        e.honored = shouldHonor;
        this.warMonumentsView.setHonored(e.id, shouldHonor, false);
      }
      if (
        !snap &&
        prevState === 1 &&
        shouldHonor &&
        this.ready &&
        !this.stats.dead &&
        now >= this.warMonumentSfxNextAt[e.slotIdx] &&
        now - this.lastWarMonumentSfxAt >= 1.5
      ) {
        this.warMonumentSfxNextAt[e.slotIdx] = now + 6.0;
        this.lastWarMonumentSfxAt = now;
        const pitch =
          e.kind === 'glacial_vanguard_stele' ? 1.06 :
          e.kind === 'tempest_valkyrie_obelisk' ? 1.04 :
          e.kind === 'nightlord_requiem_spire' ? 0.88 :
          1.0;
        this.audio?.playWarMonumentOath(0.86, pitch, this.setAudioPos3(e.x, e.y + 3.2, e.z));
      }
    }
  }

  /**
   * Zero-allocation deterministic Grand Citadel War-Monuments & Oath Cenotaphs placement,
   * progression-flag + 16m proximity resonance activation, strict `floorNear` grounding & distance culling (`120m`).
   * Overworld (`dim === 0`, 3 slots): `dawn_paladin_cenotaph` in Sanctuary Royal Court (starts honored!),
   * `glacial_vanguard_stele` on northern Frost Bastion Terrace, `nightlord_requiem_spire` near
   * southern/western Abyssal Vault Approach.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_requiem_spire` in Hollow Vault Sanctum (`sy >= 31`, 6-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `tempest_valkyrie_obelisk` in Sky Plaza (starts honored!),
   * `dawn_paladin_cenotaph` on opposite elevated Sky Bastion Terrace (`sy >= 24`, >= 20m separation).
   */
  private updateWarMonuments(vdt: number, px: number, py: number, pz: number): void {
    this.warMonumentSyncT -= vdt;
    const dx = px - this.warMonumentLastX;
    const dz = pz - this.warMonumentLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= WAR_MONUMENT_MOVE_SQ;
    const dimChanged = this.warMonumentLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8) ^
      ((this.sanctuaryBridgeEntries.length & 7) << 11) ^
      ((this.astralObservatoryEntries.length & 7) << 14) ^
      ((this.citadelGateEntries.length & 7) << 17) ^
      ((this.sanctuaryFountainEntries.length & 7) << 20) ^
      ((this.clockTowerEntries.length & 7) << 23);
    const anchorsChanged = anchorSig !== this.warMonumentLastAnchorSig;

    this.warMonumentPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.warMonumentSyncT > 0) {
      const vis =
        this.warMonumentsView.activeCount() > 0 &&
        this.isWorldPropPoolVisible(
          this.warMonumentEntries,
          WAR_MONUMENT_VISIBILITY_RADIUS,
        );
      this.warMonumentsView.group.visible = vis;
      if (vis) {
        this.syncWarMonumentHonoredState(px, py, pz, true);
        this.warMonumentsView.update(vdt, this.time, this.warMonumentPlayerPos);
      }
      return;
    }

    this.warMonumentSyncT = WAR_MONUMENT_SYNC_INTERVAL;
    this.warMonumentLastX = px;
    this.warMonumentLastZ = pz;
    this.warMonumentLastDim = this.dim;
    this.warMonumentLastAnchorSig = anchorSig;

    this.warMonumentEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldWarMonuments();
    } else if (this.dim === 1) {
      this.rebuildHollowWarMonuments();
    } else if (this.dim === 2) {
      this.rebuildSkyWarMonuments(px, pz);
    }

    this.syncWarMonumentHonoredState(px, py, pz, false, dimChanged);

    if (this.warMonumentEntries.length > 0 || this.warMonumentsView.activeCount() > 0) {
      const entries: readonly WarMonumentSlot[] = this.warMonumentEntries;
      this.warMonumentsView.syncMonuments(entries, vdt, this.time, this.warMonumentPlayerPos);
    }
    const vis =
      this.warMonumentsView.activeCount() > 0 &&
      this.isWorldPropPoolVisible(
        this.warMonumentEntries,
        WAR_MONUMENT_VISIBILITY_RADIUS,
      );
    this.warMonumentsView.group.visible = vis;
  }

  private rebuildOverworldWarMonuments(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Paladin Cenotaph in Sanctuary Royal Court (starts honored!)
    let dawnX = 0;
    let dawnY = -1;
    let dawnZ = 0;
    let dawnBest = -1e9;
    for (let pass = 0; pass < 2 && dawnY < 0; pass++) {
      const minR = pass === 0 ? 11 : 8;
      const maxR = pass === 0 ? 40 : 56;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 9.5 * 9.5) continue;
          if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
          if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
          if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;

          const sy = this.sampleWarMonumentColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 40 - Math.abs(dist - 20.0) * 1.0;
          score -= Math.abs(sy - spawnY) * 1.45; // Royal Court terrace bias
          if (slope === 0) score += 22;
          if (flat2) score += 18;
          if (
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.sandstone ||
            surf === B.gravel ||
            surf === B.grass
          ) {
            score += 12;
          }
          score += hash01(wx, sy, wz, this.seed ^ 11513) * 1.5;
          if (score > dawnBest) {
            dawnBest = score;
            dawnX = wx;
            dawnY = sy;
            dawnZ = wz;
          }
        }
      }
    }
    if (dawnY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (dawnX + 0.5), hsz + 0.5 - (dawnZ + 0.5));
      this.pushWarMonumentEntry(0, dawnX, dawnY, dawnZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frost Bastion Stele & southern/western Abyssal Vault Approach Spire
    const candX = this.wmCandX;
    const candY = this.wmCandY;
    const candZ = this.wmCandZ;
    const candSurf = this.wmCandSurf;
    const candSlope = this.wmCandSlope;
    const candFlat2 = this.wmCandFlat2;
    let nCand = 0;

    for (let dz = -72; dz <= 72 && nCand < WAR_MONUMENT_MAX_CANDIDATES; dz += 3) {
      for (let dx = -72; dx <= 72 && nCand < WAR_MONUMENT_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 72 * 72) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearCampShrine(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearWarMonument(wx, wz, 22.0 * 22.0)) continue;

        const sy = this.sampleWarMonumentColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 24 * 24;
    let pickGlacial = -1;
    let pickRequiem = -1;

    // 1. Glacial Vanguard Stele on northern Frost Bastion Terrace
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.35;
      } else {
        score += (dz <= -14 ? 32 : 4) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dz < 0) score += 16;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += clamp((sy - spawnY) * 1.2, -6, 20);
      score += hash01(wx, sy, wz, this.seed ^ 11559) * 1.5;
      if (score > bestScore) { bestScore = score; pickGlacial = i; }
    }
    if (pickGlacial >= 0) {
      const wx = candX[pickGlacial], sy = candY[pickGlacial], wz = candZ[pickGlacial];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushWarMonumentEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Nightlord Requiem Spire near southern/western Abyssal Vault Approach
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickGlacial >= 0 && (wx - candX[pickGlacial]) ** 2 + (wz - candZ[pickGlacial]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 16.0) * 1.35;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 16 : 2) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 12;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 16;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 11589) * 1.5;
      if (score > bestScore) { bestScore = score; pickRequiem = i; }
    }
    if (pickRequiem >= 0) {
      const wx = candX[pickRequiem], sy = candY[pickRequiem], wz = candZ[pickRequiem];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushWarMonumentEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowWarMonuments(): void {
    const w = this.world;
    let ax = Math.floor(this.warMonumentArrivalX);
    let ay = Math.floor(this.warMonumentArrivalY);
    let az = Math.floor(this.warMonumentArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.wmCandX;
    const candY = this.wmCandY;
    const candZ = this.wmCandZ;
    const candSurf = this.wmCandSurf;
    const candFlat2 = this.wmCandFlat2;
    let nCand = 0;

    for (let dz = -42; dz <= 42 && nCand < WAR_MONUMENT_MAX_CANDIDATES; dz += 2) {
      for (let dx = -42; dx <= 42 && nCand < WAR_MONUMENT_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 42 * 42) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        // Enforce strict 6-block ceiling clearance for 5.05m Nightlord Requiem Spire
        const head6 = w.getBlock(wx, sy + 6, wz);
        if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) continue;

        // Verify unobstructed 3x3 base ring at `sy + 1` and solid cardinal footing
        let ringClear = true;
        for (let rdz = -1; rdz <= 1 && ringClear; rdz++) {
          for (let rdx = -1; rdx <= 1; rdx++) {
            if (rdx === 0 && rdz === 0) continue;
            const b = w.getBlock(wx + rdx, sy + 1, wz + rdz);
            if (T_SOLID[b] || T_LIQUID[b] || RITUAL_BANNER_DOOR_IDS.has(b)) {
              ringClear = false;
              break;
            }
          }
        }
        if (!ringClear) continue;

        let footingOk = true;
        let flatCount = 0;
        for (let k = 0; k < 4; k++) {
          const nx = k === 0 ? wx + 1 : k === 1 ? wx - 1 : wx;
          const nz = k === 2 ? wz + 1 : k === 3 ? wz - 1 : wz;
          const b0 = w.getBlock(nx, sy, nz);
          const b1 = w.getBlock(nx, sy - 1, nz);
          if (T_SOLID[b0] && !T_LIQUID[b0]) {
            flatCount++;
          } else if (!T_SOLID[b1] || T_LIQUID[b1]) {
            footingOk = false;
            break;
          }
        }
        if (!footingOk) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = flatCount === 4 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Requiem Spire in the Hollow Vault Sanctum (`sy >= 31`, 6-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 20.0) * 1.0 - Math.abs(sy - ay) * 1.35;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 11613) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      this.pushWarMonumentEntry(3, wx, sy, wz, Math.atan2(ax - wx, az - wz), 1.02);
    }
  }

  private rebuildSkyWarMonuments(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.warMonumentArrivalX);
    let az = Math.floor(this.warMonumentArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.wmCandX;
    const candY = this.wmCandY;
    const candZ = this.wmCandZ;
    const candSurf = this.wmCandSurf;
    const candSlope = this.wmCandSlope;
    const candFlat2 = this.wmCandFlat2;
    let nCand = 0;

    for (let dz = -54; dz <= 54 && nCand < WAR_MONUMENT_MAX_CANDIDATES; dz += 2) {
      for (let dx = -54; dx <= 54 && nCand < WAR_MONUMENT_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 54 * 54) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;

        const sy = this.sampleWarMonumentColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickValkyrie = -1;
    let pickDawn = -1;

    // 4. Tempest Valkyrie Obelisk in Sky Plaza (starts honored!, `sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 21.0) * 0.95 + Math.min(20, (sy - 24) * 0.7);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += hash01(wx, sy, wz, this.seed ^ 11651) * 1.5;
      if (score > bestScore) { bestScore = score; pickValkyrie = i; }
    }
    if (pickValkyrie >= 0) {
      const wx = candX[pickValkyrie], wz = candZ[pickValkyrie];
      this.pushWarMonumentEntry(4, wx, candY[pickValkyrie], wz, Math.atan2(cx - wx, cz - wz), 1.02);
    }

    // 5. Dawn Paladin Cenotaph on opposite elevated Sky Bastion Terrace (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickValkyrie >= 0 && (wx - candX[pickValkyrie]) ** 2 + (wz - candZ[pickValkyrie]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 28.0) * 0.85 + Math.min(22, (sy - 24) * 0.75);
      if (pickValkyrie >= 0) {
        const dot = (wx - cx) * (candX[pickValkyrie] - cx) + (wz - cz) * (candZ[pickValkyrie] - cz);
        if (dot < 0) score += 24; // opposite elevated Sky Bastion Terrace
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 11687) * 1.5;
      if (score > bestScore) { bestScore = score; pickDawn = i; }
    }
    if (pickDawn >= 0) {
      const wx = candX[pickDawn], wz = candZ[pickDawn];
      this.pushWarMonumentEntry(5, wx, candY[pickDawn], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- SanctuaryPavilionsView (Sculpted Monumental Sanctuary Sun-Pavilions & Rest Rotundas) ----

  private resetSanctuaryPavilionSync(ax: number, ay: number, az: number): void {
    this.sanctuaryPavilionEntries.length = 0;
    this.sanctuaryPavilionWarmState.fill(0);
    this.sanctuaryPavilionSfxNextAt.fill(0);
    this.lastSanctuaryPavilionSfxAt = -1e9;
    this.sanctuaryPavilionSyncT = 0;
    this.sanctuaryPavilionLastX = NaN;
    this.sanctuaryPavilionLastZ = NaN;
    this.sanctuaryPavilionLastDim = -1;
    this.sanctuaryPavilionLastAnchorSig = -1;
    this.sanctuaryPavilionArrivalX = ax;
    this.sanctuaryPavilionArrivalY = ay;
    this.sanctuaryPavilionArrivalZ = az;
  }

  private sampleSanctuaryPavilionColumn(wx: number, wz: number): number {
    const sy = this.sampleShrineMonumentColumn(wx, wz);
    if (sy < 0 || this.hasAdjacentDoor(wx, sy, wz)) return -1;
    const w = this.world;
    const head6 = w.getBlock(wx, sy + 6, wz);
    if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) return -1;
    if (this.sampleShrineMonumentFootprint(wx, sy, wz, 1) < 0) return -1;
    // Keep the entire 3x3 base ring at `sy + 1` free of crafting stations, doors, chests, or masonry
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const ring = w.getBlock(wx + dx, sy + 1, wz + dz);
        if (T_SOLID[ring] || T_LIQUID[ring] || RITUAL_BANNER_DOOR_IDS.has(ring)) return -1;
      }
    }
    return sy;
  }

  private isNearSanctuaryPavilion(wx: number, wz: number, minDistSq: number): boolean {
    const list = this.sanctuaryPavilionEntries;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = wx + 0.5 - e.x;
      const dz = wz + 0.5 - e.z;
      if (dx * dx + dz * dz < minDistSq) return true;
    }
    return false;
  }

  private resolveSanctuaryPavilionProgressionWarmed(kind: SanctuaryPavilionKind): boolean {
    const flags = this.flags;
    if (
      flags.has('pavilion:all') ||
      flags.has('sanctuary_pavilion:all') ||
      flags.has('sun_pavilion:all') ||
      flags.has('pavilion_warmed:all') ||
      flags.has('warmed_pavilion:all') ||
      flags.has('arbor:all') ||
      flags.has('gazebo:all') ||
      flags.has('rotunda:all') ||
      flags.has('town_tier_4')
    ) {
      return true;
    }
    const kills = this.bossKillCount;
    switch (kind) {
      case 'dawn_colonnade_gazebo':
        return (
          flags.has('pavilion:dawn_colonnade_gazebo') ||
          flags.has('sanctuary_pavilion:dawn_colonnade_gazebo') ||
          flags.has('sun_pavilion:dawn_colonnade_gazebo') ||
          flags.has('pavilion_warmed:dawn_colonnade_gazebo') ||
          flags.has('pavilion_dawn_colonnade_gazebo') ||
          flags.has('sanctuary_pavilion_dawn_colonnade_gazebo') ||
          flags.has('sanctuary_pavilion_dawn') ||
          flags.has('sanctuary_pavilion_solar') ||
          flags.has('dawn_colonnade_gazebo') ||
          flags.has('dim:1') ||
          flags.has('boss_ignis') ||
          flags.has('boss_ignis_solar_forge') ||
          flags.has('boss_solar_forge') ||
          flags.has('boss_luminarch') ||
          flags.has('b_luminarch') ||
          flags.has('domain_solar_cleared') ||
          flags.has('domain:solar') ||
          flags.has('boss:8') ||
          (kills.get('b_luminarch') ?? 0) > 0 ||
          (kills.get('b_ignis') ?? 0) > 0 ||
          (kills.get('b_sovereign') ?? 0) > 0 ||
          (kills.get('b_seraph') ?? 0) > 0 ||
          (kills.get('b_arbiter') ?? 0) > 0
        );
      case 'glacial_crystal_arbor':
        return (
          flags.has('pavilion:glacial_crystal_arbor') ||
          flags.has('sanctuary_pavilion:glacial_crystal_arbor') ||
          flags.has('sun_pavilion:glacial_crystal_arbor') ||
          flags.has('pavilion_warmed:glacial_crystal_arbor') ||
          flags.has('pavilion_glacial_crystal_arbor') ||
          flags.has('sanctuary_pavilion_glacial_crystal_arbor') ||
          flags.has('sanctuary_pavilion_glacial') ||
          flags.has('sanctuary_pavilion_frost') ||
          flags.has('glacial_crystal_arbor') ||
          flags.has('dim:2') ||
          flags.has('boss_glacies') ||
          flags.has('boss_glacies_frost_crown') ||
          flags.has('boss_frost_crown') ||
          flags.has('b_glacies') ||
          flags.has('domain_frost_cleared') ||
          flags.has('domain:frost') ||
          flags.has('boss:3') ||
          (kills.get('b_glacies') ?? 0) > 0 ||
          (kills.get('b_warden') ?? 0) > 0
        );
      case 'tempest_wind_pavilion':
        return (
          flags.has('pavilion:tempest_wind_pavilion') ||
          flags.has('sanctuary_pavilion:tempest_wind_pavilion') ||
          flags.has('sun_pavilion:tempest_wind_pavilion') ||
          flags.has('pavilion_warmed:tempest_wind_pavilion') ||
          flags.has('pavilion_tempest_wind_pavilion') ||
          flags.has('sanctuary_pavilion_tempest_wind_pavilion') ||
          flags.has('sanctuary_pavilion_tempest') ||
          flags.has('sanctuary_pavilion_storm') ||
          flags.has('tempest_wind_pavilion') ||
          flags.has('dim:2') ||
          flags.has('boss_tempest') ||
          flags.has('boss_vajra') ||
          flags.has('boss_vajra_jimut') ||
          flags.has('b_tempest') ||
          flags.has('domain_storm_cleared') ||
          flags.has('domain:tempest') ||
          flags.has('boss:5') ||
          (kills.get('b_tempest') ?? 0) > 0 ||
          (kills.get('b_regent') ?? 0) > 0 ||
          (kills.get('b_harrier') ?? 0) > 0
        );
      case 'nightlord_veil_rotunda':
        return (
          flags.has('pavilion:nightlord_veil_rotunda') ||
          flags.has('sanctuary_pavilion:nightlord_veil_rotunda') ||
          flags.has('sun_pavilion:nightlord_veil_rotunda') ||
          flags.has('pavilion_warmed:nightlord_veil_rotunda') ||
          flags.has('pavilion_nightlord_veil_rotunda') ||
          flags.has('sanctuary_pavilion_nightlord_veil_rotunda') ||
          flags.has('sanctuary_pavilion_nightlord') ||
          flags.has('sanctuary_pavilion_void') ||
          flags.has('nightlord_veil_rotunda') ||
          flags.has('dim:3') ||
          flags.has('boss_kalanasa') ||
          flags.has('boss_nightlord') ||
          flags.has('b_kalanasa') ||
          flags.has('kalanasa_slain') ||
          flags.has('domain_void_cleared') ||
          flags.has('domain:void') ||
          flags.has('domain:moonsword') ||
          flags.has('boss:7') ||
          (kills.get('b_kalanasa') ?? 0) > 0 ||
          (kills.get('b_void') ?? 0) > 0 ||
          (kills.get('b_eclipse') ?? 0) > 0 ||
          (kills.get('b_abyssal') ?? 0) > 0 ||
          (kills.get('b_hart') ?? 0) > 0
        );
    }
  }

  private pushSanctuaryPavilionEntry(
    slotIdx: number,
    wx: number,
    sy: number,
    wz: number,
    yaw: number,
    scale = 1.0,
  ): void {
    const slot = this.sanctuaryPavilionEntryPool[slotIdx];
    const cx = wx + 0.5;
    const cz = wz + 0.5;
    const gy = floorNear(this.world, cx, cz, sy + 1);
    const warmed = slot.baseWarmed || this.resolveSanctuaryPavilionProgressionWarmed(slot.kind);
    slot.x = cx;
    slot.y = Number.isFinite(gy) ? gy : sy + 1;
    slot.z = cz;
    slot.yaw = yaw;
    slot.scale = scale;
    slot.warmed = warmed;
    slot.snapActive = warmed ? true : undefined;
    this.sanctuaryPavilionEntries.push(slot);
  }

  private syncSanctuaryPavilionWarmedState(
    px: number,
    py: number,
    pz: number,
    pushToView: boolean,
    snap = false,
  ): void {
    const list = this.sanctuaryPavilionEntries;
    const now = this.time;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const dx = px - e.x;
      const dy = py - e.y;
      const dz = pz - e.z;
      const inProx = dx * dx + dy * dy + dz * dz <= SANCTUARY_PAVILION_PROXIMITY_RANGE_SQ;
      const shouldWarm =
        e.baseWarmed || this.resolveSanctuaryPavilionProgressionWarmed(e.kind) || inProx;
      const prevState = this.sanctuaryPavilionWarmState[e.slotIdx];
      this.sanctuaryPavilionWarmState[e.slotIdx] = shouldWarm ? 2 : 1;
      if (!pushToView) {
        e.warmed = shouldWarm;
      } else if (e.warmed !== shouldWarm) {
        e.warmed = shouldWarm;
        this.sanctuaryPavilionsView.setPavilionWarmed(e.id, shouldWarm, false);
      }
      if (
        !snap &&
        prevState === 1 &&
        shouldWarm &&
        this.ready &&
        !this.stats.dead &&
        now >= this.sanctuaryPavilionSfxNextAt[e.slotIdx] &&
        now - this.lastSanctuaryPavilionSfxAt >= 1.5
      ) {
        this.sanctuaryPavilionSfxNextAt[e.slotIdx] = now + 6.0;
        this.lastSanctuaryPavilionSfxAt = now;
        const pitch =
          e.kind === 'glacial_crystal_arbor' ? 1.08 :
          e.kind === 'tempest_wind_pavilion' ? 1.04 :
          e.kind === 'nightlord_veil_rotunda' ? 0.88 :
          1.0;
        this.audio?.playSanctuaryFountainShimmer(0.76, pitch, this.setAudioPos3(e.x, e.y + 2.2, e.z));
      }
    }
  }

  /**
   * Zero-allocation deterministic Monumental Sanctuary Sun-Pavilions & Rest Rotundas placement,
   * progression-flag + 16m proximity resonance warming, strict `floorNear` grounding & distance culling (`120m`).
   * Overworld (`dim === 0`, 3 slots): `dawn_colonnade_gazebo` in Sanctuary Garden Court (starts warmed!),
   * `glacial_crystal_arbor` on northern Frost Ledge, `nightlord_veil_rotunda` near southern/western Hollow Court.
   * The Hollow (`dim === 1`, 1 slot): `nightlord_veil_rotunda` in Hollow Court (`sy >= 31`, 6-block ceiling clearance).
   * Sky Islands (`dim === 2`, 2 slots): `tempest_wind_pavilion` on Sky Terrace (starts warmed!),
   * `dawn_colonnade_gazebo` on opposite elevated Sky Garden Terrace (`sy >= 24`, >= 20m separation).
   */
  private updateSanctuaryPavilions(vdt: number, px: number, py: number, pz: number): void {
    this.sanctuaryPavilionSyncT -= vdt;
    const dx = px - this.sanctuaryPavilionLastX;
    const dz = pz - this.sanctuaryPavilionLastZ;
    const moved =
      !Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz >= SANCTUARY_PAVILION_MOVE_SQ;
    const dimChanged = this.sanctuaryPavilionLastDim !== this.dim;
    const anchorSig =
      ((this.wayfarerEntries.length & 7) |
        ((this.portalGatewayEntries.length & 7) << 3) |
        ((this.shrineMonumentEntries.length & 7) << 6) |
        ((this.townMarketEntries.length & 7) << 9) |
        ((this.biomeRuinEntries.length & 7) << 12) |
        ((this.dungeonTrapEntries.length & 7) << 15) |
        ((this.treasureChestEntries.length & 7) << 18) |
        ((this.campShrineEntries.length & 7) << 21) |
        ((this.guildWorkshopEntries.length & 7) << 24) |
        ((this.trophyMonumentEntries.length & 7) << 27)) ^
      ((this.waybeaconEntries.length & 7) << 2) ^
      ((this.skyDockEntries.length & 7) << 5) ^
      ((this.citadelRelicEntries.length & 7) << 8) ^
      ((this.sanctuaryBridgeEntries.length & 7) << 11) ^
      ((this.astralObservatoryEntries.length & 7) << 14) ^
      ((this.citadelGateEntries.length & 7) << 17) ^
      ((this.sanctuaryFountainEntries.length & 7) << 20) ^
      ((this.clockTowerEntries.length & 7) << 23) ^
      ((this.warMonumentEntries.length & 7) << 26);
    const anchorsChanged = anchorSig !== this.sanctuaryPavilionLastAnchorSig;

    this.sanctuaryPavilionPlayerPos.set(px, py, pz);

    if (!dimChanged && !moved && !anchorsChanged && this.sanctuaryPavilionSyncT > 0) {
      const vis =
        this.sanctuaryPavilionsView.activeCount() > 0 &&
        this.isWorldPropPoolVisible(
          this.sanctuaryPavilionEntries,
          SANCTUARY_PAVILION_VISIBILITY_RADIUS,
        );
      this.sanctuaryPavilionsView.group.visible = vis;
      if (vis) {
        this.syncSanctuaryPavilionWarmedState(px, py, pz, true);
        this.sanctuaryPavilionsView.update(vdt, this.time, this.sanctuaryPavilionPlayerPos);
      }
      return;
    }

    this.sanctuaryPavilionSyncT = SANCTUARY_PAVILION_SYNC_INTERVAL;
    this.sanctuaryPavilionLastX = px;
    this.sanctuaryPavilionLastZ = pz;
    this.sanctuaryPavilionLastDim = this.dim;
    this.sanctuaryPavilionLastAnchorSig = anchorSig;

    this.sanctuaryPavilionEntries.length = 0;
    if (this.dim === 0) {
      this.rebuildOverworldSanctuaryPavilions();
    } else if (this.dim === 1) {
      this.rebuildHollowSanctuaryPavilions();
    } else if (this.dim === 2) {
      this.rebuildSkySanctuaryPavilions(px, pz);
    }

    this.syncSanctuaryPavilionWarmedState(px, py, pz, false, dimChanged);

    if (this.sanctuaryPavilionEntries.length > 0 || this.sanctuaryPavilionsView.activeCount() > 0) {
      const entries: readonly SanctuaryPavilionSlot[] = this.sanctuaryPavilionEntries;
      this.sanctuaryPavilionsView.syncPavilions(entries, vdt, this.time, this.sanctuaryPavilionPlayerPos);
    }
    const vis =
      this.sanctuaryPavilionsView.activeCount() > 0 &&
      this.isWorldPropPoolVisible(
        this.sanctuaryPavilionEntries,
        SANCTUARY_PAVILION_VISIBILITY_RADIUS,
      );
    this.sanctuaryPavilionsView.group.visible = vis;
  }

  private rebuildOverworldSanctuaryPavilions(): void {
    const w = this.world;
    const hub = this.rpg.town.hub;
    const hsx = Math.floor(hub ? hub[0] : this.worldSpawn[0]);
    const hsz = Math.floor(hub ? hub[2] : this.worldSpawn[1]);
    const sx = Math.floor(this.worldSpawn[0]);
    const sz = Math.floor(this.worldSpawn[1]);
    const spawnTop = w.topY(hsx, hsz);
    const spawnY = spawnTop > 2 ? spawnTop : Math.floor(this.player.y);

    // 0. Dawn Colonnade Gazebo in Sanctuary Garden Court (starts warmed!)
    let dawnX = 0;
    let dawnY = -1;
    let dawnZ = 0;
    let dawnBest = -1e9;
    for (let pass = 0; pass < 2 && dawnY < 0; pass++) {
      const minR = pass === 0 ? 11 : 8;
      const maxR = pass === 0 ? 42 : 58;
      const minR2 = minR * minR;
      const maxR2 = maxR * maxR;
      for (let dz = -maxR; dz <= maxR; dz += 2) {
        for (let dx = -maxR; dx <= maxR; dx += 2) {
          const d2 = dx * dx + dz * dz;
          if (d2 < minR2 || d2 > maxR2) continue;
          const wx = hsx + dx;
          const wz = hsz + dz;
          const wdx = wx - sx;
          const wdz = wz - sz;
          if (wdx * wdx + wdz * wdz < 9.5 * 9.5) continue;
          if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
          if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
          if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
          if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
          if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
          if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
          if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
          if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
          if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
          if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
          if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
          if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
          if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
          if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;
          if (this.isNearWarMonument(wx, wz, 9.8 * 9.8)) continue;

          const sy = this.sampleSanctuaryPavilionColumn(wx, wz);
          if (sy < 0) continue;
          const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
          if (slope < 0) continue;
          const flat2 = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0;
          const dist = Math.sqrt(d2);
          const surf = w.getBlock(wx, sy, wz);

          let score = 40 - Math.abs(dist - 21.0) * 1.0;
          score -= Math.abs(sy - spawnY) * 1.45; // Garden Court terrace bias
          if (slope === 0) score += 22;
          if (flat2) score += 18;
          if (
            surf === B.grass ||
            surf === B.stone_bricks ||
            surf === B.cobble ||
            surf === B.sandstone ||
            surf === B.gravel
          ) {
            score += 12;
          }
          score += hash01(wx, sy, wz, this.seed ^ 12107) * 1.5;
          if (score > dawnBest) {
            dawnBest = score;
            dawnX = wx;
            dawnY = sy;
            dawnZ = wz;
          }
        }
      }
    }
    if (dawnY >= 0) {
      const yaw = Math.atan2(hsx + 0.5 - (dawnX + 0.5), hsz + 0.5 - (dawnZ + 0.5));
      this.pushSanctuaryPavilionEntry(0, dawnX, dawnY, dawnZ, yaw, 1.0);
    }

    // Outer Overworld candidate ring for northern Frost Ledge Crystal Arbor & southern/western Hollow Court Veil Rotunda
    const candX = this.spCandX;
    const candY = this.spCandY;
    const candZ = this.spCandZ;
    const candSurf = this.spCandSurf;
    const candSlope = this.spCandSlope;
    const candFlat2 = this.spCandFlat2;
    let nCand = 0;

    for (let dz = -72; dz <= 72 && nCand < SANCTUARY_PAVILION_MAX_CANDIDATES; dz += 3) {
      for (let dx = -72; dx <= 72 && nCand < SANCTUARY_PAVILION_MAX_CANDIDATES; dx += 3) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 24 * 24 || d2 > 72 * 72) continue;
        const wx = sx + dx;
        const wz = sz + dz;
        if (this.isNearReliquary(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTownMarket(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.2 * 8.2)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearBiomeRuin(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearCampShrine(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearWarMonument(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryPavilion(wx, wz, 22.0 * 22.0)) continue;

        const sy = this.sampleSanctuaryPavilionColumn(wx, wz);
        if (sy < 0) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 24 * 24;
    let pickGlacial = -1;
    let pickVeil = -1;

    // 1. Glacial Crystal Arbor on northern Frost Ledge
    const frostAnchor =
      this.findBiomeRuinByKind('glacial_observatory_dome') ??
      this.findPortalGatewayByKind('skyrift_citadel_gate');
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (frostAnchor) {
        const adist = Math.hypot(wx + 0.5 - frostAnchor.x, wz + 0.5 - frostAnchor.z);
        score += 36 - Math.abs(adist - 17.0) * 1.3;
      } else {
        score += (dz <= -14 ? 32 : 4) - Math.abs(dist - 44.0) * 0.55;
      }
      if (dz < 0) score += 16;
      if (surf === B.snowy_grass || surf === B.snow || surf === B.stone || surf === B.stone_bricks) score += 16;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += clamp((sy - spawnY) * 1.2, -6, 20);
      score += hash01(wx, sy, wz, this.seed ^ 12143) * 1.5;
      if (score > bestScore) { bestScore = score; pickGlacial = i; }
    }
    if (pickGlacial >= 0) {
      const wx = candX[pickGlacial], sy = candY[pickGlacial], wz = candZ[pickGlacial];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushSanctuaryPavilionEntry(1, wx, sy, wz, yaw, 1.0);
    }

    // 2. Nightlord Veil Rotunda near southern/western Hollow Court Approach
    const voidAnchor =
      this.findBiomeRuinByKind('void_spire_obelisk') ??
      this.findPortalGatewayByKind('nightlord_void_rift');
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickGlacial >= 0 && (wx - candX[pickGlacial]) ** 2 + (wz - candZ[pickGlacial]) ** 2 < minSepSq) continue;
      const dx = wx - sx, dz = wz - sz;
      const dist = Math.hypot(dx, dz);
      const surf = candSurf[i];
      let score = 0;
      if (voidAnchor) {
        const adist = Math.hypot(wx + 0.5 - voidAnchor.x, wz + 0.5 - voidAnchor.z);
        score += 36 - Math.abs(adist - 17.0) * 1.3;
      } else {
        score += (dx <= 0 && dz >= 0 ? 32 : dx <= 0 || dz >= 0 ? 16 : 2) - Math.abs(dist - 46.0) * 0.55;
      }
      if (dx <= 0 || dz >= 0) score += 12;
      if (surf === B.stone || surf === B.deepstone || surf === B.gloomstone || surf === B.scoria) score += 16;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 12179) * 1.5;
      if (score > bestScore) { bestScore = score; pickVeil = i; }
    }
    if (pickVeil >= 0) {
      const wx = candX[pickVeil], sy = candY[pickVeil], wz = candZ[pickVeil];
      const yaw = Math.atan2(sx - wx, sz - wz);
      this.pushSanctuaryPavilionEntry(2, wx, sy, wz, yaw, 1.0);
    }
  }

  private rebuildHollowSanctuaryPavilions(): void {
    const w = this.world;
    let ax = Math.floor(this.sanctuaryPavilionArrivalX);
    let ay = Math.floor(this.sanctuaryPavilionArrivalY);
    let az = Math.floor(this.sanctuaryPavilionArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 1) {
        ax = Math.floor(g[2]);
        ay = Math.floor(g[3]);
        az = Math.floor(g[4]);
        break;
      }
    }

    const candX = this.spCandX;
    const candY = this.spCandY;
    const candZ = this.spCandZ;
    const candSurf = this.spCandSurf;
    const candFlat2 = this.spCandFlat2;
    let nCand = 0;

    for (let dz = -44; dz <= 44 && nCand < SANCTUARY_PAVILION_MAX_CANDIDATES; dz += 2) {
      for (let dx = -44; dx <= 44 && nCand < SANCTUARY_PAVILION_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 12 * 12 || d2 > 44 * 44) continue;
        const wx = ax + dx;
        const wz = az + dz;
        if (this.isNearPortalGateway(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.2 * 5.2)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearDungeonTrap(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.2 * 6.2)) continue;
        if (this.isNearCampShrine(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearWarMonument(wx, wz, 9.8 * 9.8)) continue;

        const sy = this.sampleHollowGuardianStatueColumn(wx, wz, ay);
        if (sy < 31) continue;

        // Enforce strict 6-block ceiling clearance for 4.90m Nightlord Veil Rotunda
        const head6 = w.getBlock(wx, sy + 6, wz);
        if (T_SOLID[head6] || T_LIQUID[head6] || RITUAL_BANNER_DOOR_IDS.has(head6)) continue;

        // Verify unobstructed 3x3 base ring at `sy + 1` and solid cardinal footing
        let ringClear = true;
        for (let rdz = -1; rdz <= 1 && ringClear; rdz++) {
          for (let rdx = -1; rdx <= 1; rdx++) {
            if (rdx === 0 && rdz === 0) continue;
            const b = w.getBlock(wx + rdx, sy + 1, wz + rdz);
            if (T_SOLID[b] || T_LIQUID[b] || RITUAL_BANNER_DOOR_IDS.has(b)) {
              ringClear = false;
              break;
            }
          }
        }
        if (!ringClear) continue;

        let footingOk = true;
        let flatCount = 0;
        for (let k = 0; k < 4; k++) {
          const nx = k === 0 ? wx + 1 : k === 1 ? wx - 1 : wx;
          const nz = k === 2 ? wz + 1 : k === 3 ? wz - 1 : wz;
          const b0 = w.getBlock(nx, sy, nz);
          const b1 = w.getBlock(nx, sy - 1, nz);
          if (T_SOLID[b0] && !T_LIQUID[b0]) {
            flatCount++;
          } else if (!T_SOLID[b1] || T_LIQUID[b1]) {
            footingOk = false;
            break;
          }
        }
        if (!footingOk) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candFlat2[nCand] = flatCount === 4 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    // 3. Nightlord Veil Rotunda in Hollow Court (`sy >= 31`, 6-block ceiling clearance)
    let pick = -1;
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - ax, wz - az);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 21.0) * 1.0 - Math.abs(sy - ay) * 1.35;
      if (candFlat2[i] === 1) score += 18;
      if (surf === B.deepstone || surf === B.gloomstone || surf === B.scoria || surf === B.stone_bricks) score += 12;
      score += hash01(wx, sy, wz, this.seed ^ 12211) * 1.5;
      if (score > bestScore) { bestScore = score; pick = i; }
    }
    if (pick >= 0) {
      const wx = candX[pick], sy = candY[pick], wz = candZ[pick];
      this.pushSanctuaryPavilionEntry(3, wx, sy, wz, Math.atan2(ax - wx, az - wz), 1.0);
    }
  }

  private rebuildSkySanctuaryPavilions(px: number, pz: number): void {
    const w = this.world;
    let ax = Math.floor(this.sanctuaryPavilionArrivalX);
    let az = Math.floor(this.sanctuaryPavilionArrivalZ);
    const gates = this.rpg.gates;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g[1] === 2) {
        ax = Math.floor(g[2]);
        az = Math.floor(g[4]);
        break;
      }
    }
    const cx = Math.hypot(px - ax, pz - az) <= 96 ? ax : Math.round(px / 32) * 32;
    const cz = Math.hypot(px - ax, pz - az) <= 96 ? az : Math.round(pz / 32) * 32;
    const padExclSq = 13 * 13;

    const candX = this.spCandX;
    const candY = this.spCandY;
    const candZ = this.spCandZ;
    const candSurf = this.spCandSurf;
    const candSlope = this.spCandSlope;
    const candFlat2 = this.spCandFlat2;
    let nCand = 0;

    for (let dz = -54; dz <= 54 && nCand < SANCTUARY_PAVILION_MAX_CANDIDATES; dz += 2) {
      for (let dx = -54; dx <= 54 && nCand < SANCTUARY_PAVILION_MAX_CANDIDATES; dx += 2) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 14 * 14 || d2 > 54 * 54) continue;
        const wx = cx + dx;
        const wz = cz + dz;
        const adx = wx - ax, adz = wz - az;
        if (adx * adx + adz * adz < padExclSq || wx * wx + wz * wz < padExclSq) continue;
        if (this.isNearWayfarerStructure(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearPortalGateway(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearShrineMonument(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearGuardianStatue(wx, wz, 6.8 * 6.8)) continue;
        if (this.isNearRitualBanner(wx, wz, 5.5 * 5.5)) continue;
        if (this.isNearWorldAwakeningOrb(wx, wz, 6.0 * 6.0)) continue;
        if (this.isNearBiomeRuin(wx, wz, 7.8 * 7.8)) continue;
        if (this.isNearDungeonTrap(wx, wz, 7.0 * 7.0)) continue;
        if (this.isNearTreasureChest(wx, wz, 6.5 * 6.5)) continue;
        if (this.isNearCampShrine(wx, wz, 7.2 * 7.2)) continue;
        if (this.isNearGuildWorkshop(wx, wz, 7.5 * 7.5)) continue;
        if (this.isNearTrophyMonument(wx, wz, 8.0 * 8.0)) continue;
        if (this.isNearWaybeacon(wx, wz, 8.8 * 8.8)) continue;
        if (this.isNearSkyDock(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearCitadelRelic(wx, wz, 9.0 * 9.0)) continue;
        if (this.isNearSanctuaryBridge(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearAstralObservatory(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearCitadelGate(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearSanctuaryFountain(wx, wz, 9.5 * 9.5)) continue;
        if (this.isNearClockTower(wx, wz, 9.8 * 9.8)) continue;
        if (this.isNearWarMonument(wx, wz, 9.8 * 9.8)) continue;

        const sy = this.sampleSanctuaryPavilionColumn(wx, wz);
        if (sy < 24) continue;
        const slope = this.sampleShrineMonumentFootprint(wx, sy, wz, 1);
        if (slope < 0) continue;

        candX[nCand] = wx;
        candY[nCand] = sy;
        candZ[nCand] = wz;
        candSurf[nCand] = w.getBlock(wx, sy, wz);
        candSlope[nCand] = slope;
        candFlat2[nCand] = this.sampleShrineMonumentFootprint(wx, sy, wz, 2) >= 0 ? 1 : 0;
        nCand++;
      }
    }
    if (nCand === 0) return;

    const minSepSq = 20 * 20;
    let pickTempest = -1;
    let pickDawn = -1;

    // 4. Tempest Wind Pavilion on Sky Terrace (starts warmed!, `sy >= 24`)
    let bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 36 - Math.abs(dist - 22.0) * 0.95 + Math.min(20, (sy - 24) * 0.7);
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 18;
      if (candFlat2[i] === 1) score += 16;
      score += hash01(wx, sy, wz, this.seed ^ 12251) * 1.5;
      if (score > bestScore) { bestScore = score; pickTempest = i; }
    }
    if (pickTempest >= 0) {
      const wx = candX[pickTempest], wz = candZ[pickTempest];
      this.pushSanctuaryPavilionEntry(4, wx, candY[pickTempest], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }

    // 5. Dawn Colonnade Gazebo on opposite elevated Sky Garden Terrace (`sy >= 24`, >= 20m separation)
    bestScore = -1e9;
    for (let i = 0; i < nCand; i++) {
      const wx = candX[i], sy = candY[i], wz = candZ[i];
      if (pickTempest >= 0 && (wx - candX[pickTempest]) ** 2 + (wz - candZ[pickTempest]) ** 2 < minSepSq) continue;
      const dist = Math.hypot(wx - cx, wz - cz);
      const surf = candSurf[i];
      let score = 34 - Math.abs(dist - 28.0) * 0.85 + Math.min(22, (sy - 24) * 0.75);
      if (pickTempest >= 0) {
        const dot = (wx - cx) * (candX[pickTempest] - cx) + (wz - cz) * (candZ[pickTempest] - cz);
        if (dot < 0) score += 24; // opposite elevated Sky Garden Terrace
      }
      if (surf === B.skyturf || surf === B.stone_bricks || surf === B.sandstone || surf === B.stone) score += 12;
      if (candSlope[i] === 0) score += 17;
      if (candFlat2[i] === 1) score += 15;
      score += hash01(wx, sy, wz, this.seed ^ 12289) * 1.5;
      if (score > bestScore) { bestScore = score; pickDawn = i; }
    }
    if (pickDawn >= 0) {
      const wx = candX[pickDawn], wz = candZ[pickDawn];
      this.pushSanctuaryPavilionEntry(5, wx, candY[pickDawn], wz, Math.atan2(cx - wx, cz - wz), 1.0);
    }
  }

  // ---- GuardianShieldVfxView (Active Sculpted Elemental Player & Boss Ward Domes) -----------------

  private resetGuardianShieldState(): void {
    this.guardianShieldEntries.length = 0;
    this.bossWardIds.fill(0);
    this.bossWardRem.fill(0);
    this.playerShieldActive = false;
  }

  private grantBossWard(mobId: number, duration: number): void {
    if (mobId <= 0 || !Number.isFinite(duration) || duration <= 0) return;
    let freeIdx = -1;
    let minIdx = 0;
    let minRem = Infinity;
    for (let i = 0; i < BOSS_WARD_TRACK_SLOTS; i++) {
      if (this.bossWardIds[i] === mobId) {
        if (duration > this.bossWardRem[i]) this.bossWardRem[i] = duration;
        return;
      }
      if (this.bossWardRem[i] <= 0 && freeIdx < 0) freeIdx = i;
      if (this.bossWardRem[i] < minRem) {
        minRem = this.bossWardRem[i];
        minIdx = i;
      }
    }
    const idx = freeIdx >= 0 ? freeIdx : minIdx;
    this.bossWardIds[idx] = mobId;
    this.bossWardRem[idx] = duration;
  }

  private clearBossWard(mobId: number): void {
    if (mobId <= 0) return;
    for (let i = 0; i < BOSS_WARD_TRACK_SLOTS; i++) {
      if (this.bossWardIds[i] === mobId) {
        this.bossWardIds[i] = 0;
        this.bossWardRem[i] = 0;
      }
    }
  }

  private getBossWardRemaining(mobId: number): number {
    for (let i = 0; i < BOSS_WARD_TRACK_SLOTS; i++) {
      if (this.bossWardIds[i] === mobId && this.bossWardRem[i] > 0) return this.bossWardRem[i];
    }
    return 0;
  }

  private findNearestBossMob(x: number, z: number, bossKey?: string): MobView | null {
    const mobs = this.ents.mobs;
    let best: MobView | null = null;
    let bestD2 = 24 * 24;
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m.active || !m.def.boss) continue;
      if (bossKey && m.def.key !== bossKey) continue;
      const dx = m.x - x;
      const dz = m.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = m;
      }
    }
    return best;
  }

  private resolvePlayerGuardianShieldKind(): GuardianShieldKind {
    if (this.playerFrostWardT > 0) return 'frost_bastion_shell';
    if (this.playerAegisT > 0) return 'solar_aegis_dome';
    const relicId = this.fpOffhandState.relicId ?? '';
    const heldKey = this.inv.held()?.k ?? '';
    const checkKey = relicId || heldKey;
    if (checkKey) {
      const el = elementOfWeapon(checkKey);
      if (el === 'rift' || VOID_KEY_RE.test(checkKey)) return 'nightlord_eclipse_ward';
      if (el === 'storm' || STORM_INFUSION_RE.test(checkKey)) return 'storm_deflect_lattice';
      if (el === 'frost' || FROST_INFUSION_RE.test(checkKey)) return 'frost_bastion_shell';
      if (el === 'ember' || EMBER_INFUSION_RE.test(checkKey)) return 'solar_aegis_dome';
    }
    if (this.activeSkill) {
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl === 'rift' || VOID_KEY_RE.test(this.activeSkill)) return 'nightlord_eclipse_ward';
      if (sEl === 'storm' || STORM_INFUSION_RE.test(this.activeSkill)) return 'storm_deflect_lattice';
      if (sEl === 'frost' || FROST_INFUSION_RE.test(this.activeSkill)) return 'frost_bastion_shell';
    }
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_eclipse_ward';
    return 'solar_aegis_dome';
  }

  private resolveBossGuardianShieldKind(bossKey?: string): GuardianShieldKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'frost_bastion_shell';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_regent':
      case 'b_seraph':
      case 'b_luminarch':
        return 'storm_deflect_lattice';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_ward';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      default:
        return 'solar_aegis_dome';
    }
  }

  private triggerPlayerShieldRipple(
    dx: number,
    dy: number,
    dz: number,
    strength: number,
    ensureMounted: boolean,
  ): void {
    const p = this.player;
    const kind = this.resolvePlayerGuardianShieldKind();
    this.guardianShieldVfx.group.visible = true;
    if (ensureMounted) {
      this.guardianShieldVfx.setShield('player_ward', kind, p.ex, p.ey - p.eye, p.ez, {
        radius: 1.38,
        height: 2.15,
        yaw: p.yaw + Math.PI,
        intensity: 1.0,
      });
      this.playerShieldActive = true;
    }
    this.shieldHitDir.set(dx, dy, dz);
    if (this.shieldHitDir.lengthSq() < 1e-4) this.shieldHitDir.set(0.35, 0.28, 0.9);
    this.guardianShieldVfx.triggerRipple('player_ward', this.shieldHitDir, undefined, undefined, strength);
  }

  private triggerBossShieldHitFeedback(hx: number, hy: number, hz: number, crit: boolean): void {
    if (this.guardianShieldVfx.activeCount() === 0) return;
    const mobs = this.ents.mobs;
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m.active || m.hp <= 0 || !m.def.boss) continue;
      const dx = hx - m.x;
      const dz = hz - m.z;
      const hitReach = m.hw + 3.4;
      if (dx * dx + dz * dz > hitReach * hitReach) continue;
      if (crit && m.stagger >= 0.72) {
        this.clearBossWard(m.id);
        this.guardianShieldVfx.shatterShield(m.id);
        this.triggerParryBurst(
          this.resolveBossParryBurstKind(m.def.key),
          hx,
          Math.max(hy, m.y + Math.max(1.25, m.h * 0.55)),
          hz,
          this.player.x - hx,
          0.12,
          this.player.z - hz,
          Math.atan2(this.player.x - m.x, this.player.z - m.z),
          0.0,
          1.34,
          1.65,
          undefined,
          undefined,
          undefined,
          0.18,
        );
        const shatterGy = floorNear(this.world, m.x, m.z, m.y);
        this.triggerAstralChain(
          this.resolveBossAstralChainKind(m.def.key),
          m.x,
          shatterGy,
          m.z,
          Math.atan2(this.player.x - m.x, this.player.z - m.z),
          clamp(Math.max(m.hw * 2.2, 2.75), 2.1, 4.5),
          1.24,
          5.0,
          undefined,
          shatterGy,
          0.5,
        );
        this.triggerExecutionBurst(
          this.resolveBossExecutionBurstKind(m.def.key),
          m.x,
          shatterGy,
          m.z,
          Math.atan2(this.player.x - m.x, this.player.z - m.z),
          1.3,
          3.1,
          undefined,
          undefined,
          shatterGy,
          0.45,
        );
      } else {
        this.shieldHitDir.set(dx, Math.max(0.15, hy - (m.y + m.h * 0.5)), dz);
        if (this.shieldHitDir.lengthSq() < 1e-4) this.shieldHitDir.set(0.35, 0.25, 0.9);
        this.guardianShieldVfx.triggerRipple(m.id, this.shieldHitDir, undefined, undefined, crit ? 1.0 : 0.72);
      }
      return;
    }
  }

  private pushGuardianShieldEntry(
    id: string | number,
    kind: GuardianShieldKind,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    yaw: number,
    intensity: number,
    colorHex?: number,
  ): void {
    const n = this.guardianShieldEntries.length;
    if (n >= GUARDIAN_SHIELD_MAX_ENTRIES) return;
    const slot = this.guardianShieldPool[n];
    slot.id = id;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.radius = radius;
    slot.height = height;
    slot.yaw = yaw;
    slot.intensity = intensity;
    slot.colorHex = colorHex;
    this.guardianShieldEntries.push(slot);
  }

  /**
   * Zero-allocation live synchronization of sculpted elemental Guardian Shield ward domes
   * for the local player (parry/block/ward-buff windows) and active bosses (phase-transition,
   * shielded-charge, and armored posture-guard windows).
   */
  private syncGuardianShields(dt: number): void {
    // Decay per-boss phase-transition ward timers
    if (dt > 0) {
      for (let i = 0; i < BOSS_WARD_TRACK_SLOTS; i++) {
        if (this.bossWardRem[i] > 0) {
          this.bossWardRem[i] = Math.max(0, this.bossWardRem[i] - dt);
          if (this.bossWardRem[i] <= 0) this.bossWardIds[i] = 0;
        }
      }
    }

    this.guardianShieldEntries.length = 0;
    this.playerShieldActive = false;

    if (this.ready && !this.stats.dead) {
      const p = this.player;
      const st = this.stats;

      // 1. Player active ward / parry / block dome
      let pIntensity = 0;
      if (p.parryT > 0.01 || this.deflectK > 0.08) {
        pIntensity = Math.max(pIntensity, clamp(Math.max(p.parryT / 0.35, this.deflectK), 0.78, 1.0));
      }
      if (this.playerAegisT > 0) {
        pIntensity = Math.max(pIntensity, clamp(0.72 + this.playerAegisT * 0.12, 0.72, 1.0));
      }
      if (this.playerFrostWardT > 0) {
        pIntensity = Math.max(pIntensity, clamp(0.70 + this.playerFrostWardT * 0.14, 0.70, 1.0));
      }
      if (pIntensity === 0 && (st.buffs.has('flask_aegis') || st.buffs.has('ironbark') || st.buffs.has('flask_voidward'))) {
        pIntensity = 0.68;
      }

      if (pIntensity > 0) {
        const pKind = this.resolvePlayerGuardianShieldKind();
        this.playerShieldActive = true;
        this.pushGuardianShieldEntry(
          'player_ward',
          pKind,
          p.ex,
          p.ey - p.eye,
          p.ez,
          1.38,
          2.15,
          p.yaw + Math.PI,
          pIntensity,
        );
      }

      // 2. Boss invulnerability / phase-shift / shielded-charge / posture-guard ward domes
      const mobs = this.ents.mobs;
      const domCutscene = this.domainShift.phase === 'cutscene';
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (!m.active || m.hp <= 0 || !m.def.boss) continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const dz = m.z - p.z;
        if (dx * dx + dy * dy + dz * dz > GUARDIAN_SHIELD_BOSS_RADIUS_SQ) continue;

        const mask = this.rpg.stateOf(m.id);
        const staggered = m.stun > 0.05 || (mask & MS_DOWN) !== 0 || m.stagger >= 0.9;
        if (staggered) {
          this.clearBossWard(m.id);
          continue;
        }

        const phaseWardRem = this.getBossWardRemaining(m.id);
        const charging = !!(m.boss && m.boss.pose > 0.2 && m.boss.wind > 0.16);
        const domainShielded =
          (this.moonswordView.active && m.id === this.moonswordView.mobId && (domCutscene || this.mswAtk >= 2 || (this.mswPhase >= 2 && m.stagger < 0.3)))
          || (this.tempestView.active && m.id === this.tempestView.mobId && (domCutscene || this.tmpAtk >= 2 || (this.tmpPhase >= 2 && m.stagger < 0.3)))
          || (this.solarView.active && m.id === this.solarView.mobId && (domCutscene || this.solAtk >= 2 || (this.solPhase >= 2 && m.stagger < 0.3)))
          || (this.frostView.active && m.id === this.frostView.mobId && (domCutscene || this.frsAtk >= 2 || (this.frsPhase >= 2 && m.stagger < 0.3)))
          || (this.voidView.active && m.id === this.voidView.mobId && (domCutscene || this.vdbAtk >= 2 || (this.vdbPhase >= 2 && m.stagger < 0.3)));
        const postureGuard = !!(m.boss && m.boss.phase >= 1 && m.stagger < 0.28);

        if (phaseWardRem > 0 || charging || domainShielded || postureGuard) {
          const bKind = this.resolveBossGuardianShieldKind(m.def.key);
          const bRad = clamp(Math.max(m.hw * 1.95, 1.65), 1.55, 4.8);
          const bHeight = clamp(Math.max(m.h * 1.18, 2.4), 2.2, 6.8);
          const bInt = phaseWardRem > 0 || domCutscene
            ? 1.0
            : charging
              ? clamp(0.78 + (m.boss?.wind ?? 0) * 0.22, 0.78, 1.0)
              : 0.74;
          this.pushGuardianShieldEntry(
            m.id,
            bKind,
            m.x,
            m.y,
            m.z,
            bRad,
            bHeight,
            m.yaw,
            bInt,
          );
        }
      }
    }

    if (this.guardianShieldEntries.length === 0 && this.guardianShieldVfx.activeCount() === 0) {
      this.guardianShieldVfx.group.visible = false;
      return;
    }

    this.guardianShieldVfx.group.visible = true;
    this.guardianShieldVfx.syncShields(this.guardianShieldEntries, dt, this.time);
    if (this.guardianShieldVfx.activeCount() === 0) {
      this.guardianShieldVfx.group.visible = false;
    }
  }

  // ---- ArcTetherVfxView (Point-to-Point Sculpted Elemental Tethers, Chain Lightning & Boss Siphons) -

  private resetArcTetherState(): void {
    this.arcTetherCursor = 0;
    for (let i = 0; i < this.arcTetherTracks.length; i++) {
      const t = this.arcTetherTracks[i];
      t.active = false;
      t.isBossTether = false;
      t.age = 0;
      t.startMobId = 0;
      t.endMobId = 0;
      t.colorHex = undefined;
    }
    this.lastHeroTetherAt.solar_radiant_tether = -1e9;
    this.lastHeroTetherAt.glacial_frost_chain = -1e9;
    this.lastHeroTetherAt.tempest_chain_lightning = -1e9;
    this.lastHeroTetherAt.nightlord_void_siphon = -1e9;
  }

  private resolveBossArcTetherKind(bossKey?: string): ArcTetherKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_frost_chain';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_chain_lightning';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_void_siphon';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_radiant_tether';
    }
  }

  private resolveCastElementArcTetherKind(castEl: CastAuraElement): ArcTetherKind {
    if (castEl === 'frost') return 'glacial_frost_chain';
    if (castEl === 'lightning') return 'tempest_chain_lightning';
    if (castEl === 'void') return 'nightlord_void_siphon';
    return 'solar_radiant_tether';
  }

  private resolveInfusionArcTetherKind(inf: WeaponInfusionKind): ArcTetherKind {
    if (inf === 'frost_rime') return 'glacial_frost_chain';
    if (inf === 'storm_arc') return 'tempest_chain_lightning';
    if (inf === 'void_eclipse') return 'nightlord_void_siphon';
    return 'solar_radiant_tether';
  }

  private resolveSkillArcTetherKind(skillKey: string): ArcTetherKind | null {
    if (!skillKey) return null;
    const inf = this.resolveSkillInfusionKind(skillKey);
    if (inf) return this.resolveInfusionArcTetherKind(inf);
    const el = elementOfSkill(skillKey);
    if (el) return this.resolveCastElementArcTetherKind(this.castElementOfKey(skillKey, el));
    return null;
  }

  private findNearestCombatMob(
    x: number,
    z: number,
    maxRange: number,
    excludeId: number,
  ): MobView | null {
    const mobs = this.ents.mobs;
    let best: MobView | null = null;
    let bestD2 = maxRange * maxRange;
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m.active || m.hp <= 0 || m.id === excludeId || m.def.ai === 'npc') continue;
      const dx = m.x - x;
      const dz = m.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = m;
      }
    }
    return best;
  }

  private resolveTetherPlayerAnchor(
    out: THREE.Vector3,
    targetX: number,
    targetZ: number,
    asSource: boolean,
  ): void {
    const p = this.player;
    if (asSource) {
      const dx = targetX - p.ex;
      const dz = targetZ - p.ez;
      const len = Math.hypot(dx, dz);
      const nx = len > 0.1 ? dx / len : Math.sin(p.yaw + Math.PI);
      const nz = len > 0.1 ? dz / len : Math.cos(p.yaw + Math.PI);
      out.set(p.ex + nx * 0.62, p.ey - 0.34, p.ez + nz * 0.62);
    } else {
      out.set(p.ex, p.ey - 0.52, p.ez);
    }
  }

  private resolveBossAltarAnchor(
    bx: number,
    gy: number,
    bz: number,
    out: THREE.Vector3,
  ): void {
    let bestD2 = 18 * 18;
    let found = false;
    const minD2 = 2.2 * 2.2;

    const shrines = this.shrineMonumentEntries;
    for (let i = 0; i < shrines.length; i++) {
      const e = shrines[i];
      const dx = e.x - bx, dz = e.z - bz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD2 && d2 < bestD2) {
        bestD2 = d2;
        out.set(e.x, e.y + 1.85, e.z);
        found = true;
      }
    }
    const portals = this.portalGatewayEntries;
    for (let i = 0; i < portals.length; i++) {
      const e = portals[i];
      const dx = e.x - bx, dz = e.z - bz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD2 && d2 < bestD2) {
        bestD2 = d2;
        out.set(e.x, e.y + 2.2, e.z);
        found = true;
      }
    }
    const camps = this.campShrineEntries;
    for (let i = 0; i < camps.length; i++) {
      const e = camps[i];
      const dx = e.x - bx, dz = e.z - bz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD2 && d2 < bestD2) {
        bestD2 = d2;
        out.set(e.x, e.y + 1.35, e.z);
        found = true;
      }
    }
    if (!found) {
      out.set(bx, gy + 5.4, bz);
    }
  }

  private spawnTrackedArcTether(
    kind: ArcTetherKind,
    startMode: ArcTetherEndpointMode,
    startMobId: number,
    sx: number,
    sy: number,
    sz: number,
    endMode: ArcTetherEndpointMode,
    endMobId: number,
    ex: number,
    ey: number,
    ez: number,
    duration: number,
    thickness: number,
    intensity: number,
    isBossTether: boolean,
    colorHex?: number,
  ): void {
    if (!this.ready) return;
    const tracks = this.arcTetherTracks;
    let slot: TrackedArcTether | null = null;
    for (let i = 0; i < tracks.length; i++) {
      if (!tracks[i].active) {
        slot = tracks[i];
        break;
      }
    }
    if (!slot) {
      slot = tracks[this.arcTetherCursor % tracks.length];
      this.arcTetherCursor = (this.arcTetherCursor + 1) % tracks.length;
    }

    slot.startMode = startMode;
    slot.startMobId = startMobId;
    slot.endMode = endMode;
    slot.endMobId = endMobId;

    if (endMode === 'player') {
      this.resolveTetherPlayerAnchor(slot.endPos, sx, sz, false);
    } else if (endMode === 'mob' && endMobId > 0) {
      const em = this.ents.mob(endMobId);
      if (em && em.active && em.hp > 0) slot.endPos.set(em.x, em.y + em.h * 0.58, em.z);
      else slot.endPos.set(ex, ey, ez);
    } else {
      slot.endPos.set(ex, ey, ez);
    }

    if (startMode === 'player') {
      this.resolveTetherPlayerAnchor(slot.startPos, slot.endPos.x, slot.endPos.z, true);
    } else if (startMode === 'mob' && startMobId > 0) {
      const sm = this.ents.mob(startMobId);
      if (sm && sm.active && sm.hp > 0) slot.startPos.set(sm.x, sm.y + sm.h * 0.58, sm.z);
      else slot.startPos.set(sx, sy, sz);
    } else {
      slot.startPos.set(sx, sy, sz);
    }

    const dSq = slot.startPos.distanceToSquared(slot.endPos);
    if (!Number.isFinite(dSq) || dSq < 0.16 || dSq > ARC_TETHER_BREAK_DIST_SQ) {
      slot.active = false;
      return;
    }

    slot.active = true;
    slot.isBossTether = isBossTether;
    slot.kind = kind;
    slot.age = 0;
    slot.duration = clamp(duration, 0.45, 4.5);
    slot.thickness = clamp(thickness, 0.45, 2.2);
    slot.intensity = clamp(intensity, 0.15, 1.0);
    slot.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;

    this.arcTetherSetOpts.thickness = slot.thickness;
    this.arcTetherSetOpts.intensity = slot.intensity;
    this.arcTetherSetOpts.colorHex = slot.colorHex;
    this.arcTetherVfx.group.visible = true;
    this.arcTetherVfx.setTether(slot.id, slot.kind, slot.startPos, slot.endPos, this.arcTetherSetOpts);
  }

  /** Cleanly severs active boss channel/siphon tethers (on parry, boss stagger/death, or domain exit). */
  private severBossArcTethers(bossMobId?: number): void {
    const tracks = this.arcTetherTracks;
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      if (!t.active || !t.isBossTether) continue;
      if (bossMobId !== undefined && bossMobId > 0 && t.startMobId !== bossMobId && t.endMobId !== bossMobId) {
        continue;
      }
      t.active = false;
      this.arcTetherVfx.severTether(t.id);
    }
  }

  private triggerChainLightningBounce(
    primaryMob: MobView | null,
    tx: number,
    ty: number,
    tz: number,
    duration: number,
    thickness: number,
    colorHex?: number,
  ): void {
    const originX = primaryMob ? primaryMob.x : tx;
    const originY = primaryMob ? primaryMob.y + primaryMob.h * 0.58 : ty;
    const originZ = primaryMob ? primaryMob.z : tz;
    const neighbor = this.findNearestCombatMob(originX, originZ, 14.5, primaryMob?.id ?? -1);
    if (!neighbor) return;
    this.spawnTrackedArcTether(
      'tempest_chain_lightning',
      primaryMob ? 'mob' : 'fixed',
      primaryMob?.id ?? 0,
      originX,
      originY,
      originZ,
      'mob',
      neighbor.id,
      neighbor.x,
      neighbor.y + neighbor.h * 0.58,
      neighbor.z,
      duration,
      thickness,
      0.95,
      false,
      colorHex,
    );
  }

  private triggerHeroHitArcTether(
    hx: number,
    hy: number,
    hz: number,
    crit: boolean,
    hasMobHit: boolean,
  ): void {
    if (!this.ready || this.stats.dead) return;
    if (!hasMobHit && !crit) return;
    const heldKey = this.inv.held()?.k ?? '';
    const hitInf =
      this.resolveWeaponInfusionKind(heldKey) ??
      (this.weaponInfusionBuffT > 0 ? this.weaponInfusionBuffKind : null);
    if (!hitInf) return;

    const kind = this.resolveInfusionArcTetherKind(hitInf);
    if (this.time - this.lastHeroTetherAt[kind] < 0.22) return;
    this.lastHeroTetherAt[kind] = this.time;

    const targetMob = this.findNearestCombatMob(hx, hz, 3.8, -1);
    const dur = crit ? 0.95 : 0.68;
    const thick = crit ? 1.08 : 0.85;
    this.spawnTrackedArcTether(
      kind,
      'player',
      0,
      this.player.ex,
      this.player.ey - 0.34,
      this.player.ez,
      targetMob ? 'mob' : 'fixed',
      targetMob?.id ?? 0,
      targetMob ? targetMob.x : hx,
      targetMob ? targetMob.y + targetMob.h * 0.58 : hy,
      targetMob ? targetMob.z : hz,
      dur,
      thick,
      crit ? 1.0 : 0.88,
      false,
    );

    if (kind === 'tempest_chain_lightning') {
      this.triggerChainLightningBounce(targetMob, hx, hy, hz, crit ? 0.92 : 0.72, crit ? 1.0 : 0.82);
    }
  }

  private triggerHeroSkillArcTether(
    kind: ArcTetherKind,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    fromPlayer: boolean,
    duration: number,
    thickness: number,
    colorHex?: number,
  ): void {
    if (!this.ready) return;
    if (this.time - this.lastHeroTetherAt[kind] < 0.18) return;
    this.lastHeroTetherAt[kind] = this.time;

    const hasDir = dx * dx + dz * dz > 1e-4;
    const aimX = hasDir ? x + dx * 4.8 : x;
    const aimZ = hasDir ? z + dz * 4.8 : z;
    const targetMob = this.findNearestCombatMob(aimX, aimZ, 16.0, -1);
    const tx = targetMob ? targetMob.x : (hasDir ? x + dx * 5.8 : x + Math.sin(this.player.yaw + Math.PI) * 5.5);
    const ty = targetMob ? targetMob.y + targetMob.h * 0.58 : y + 1.1;
    const tz = targetMob ? targetMob.z : (hasDir ? z + dz * 5.8 : z + Math.cos(this.player.yaw + Math.PI) * 5.5);

    this.spawnTrackedArcTether(
      kind,
      fromPlayer ? 'player' : 'fixed',
      0,
      x,
      y + 1.05,
      z,
      targetMob ? 'mob' : 'fixed',
      targetMob?.id ?? 0,
      tx,
      ty,
      tz,
      duration,
      thickness,
      1.0,
      false,
      colorHex,
    );

    if (kind === 'tempest_chain_lightning') {
      this.triggerChainLightningBounce(targetMob, tx, ty, tz, clamp(duration * 0.85, 0.65, 1.15), thickness * 0.9, colorHex);
    }
  }

  private triggerHeroReactionArcTether(
    kind: ArcTetherKind,
    x: number,
    y: number,
    z: number,
    colorHex?: number,
  ): void {
    if (!this.ready || this.stats.dead) return;
    const targetMob = this.findNearestCombatMob(x, z, 4.5, -1);
    const tx = targetMob ? targetMob.x : x;
    const ty = targetMob ? targetMob.y + targetMob.h * 0.58 : y + 0.9;
    const tz = targetMob ? targetMob.z : z;

    this.spawnTrackedArcTether(
      kind,
      'player',
      0,
      this.player.ex,
      this.player.ey - 0.34,
      this.player.ez,
      targetMob ? 'mob' : 'fixed',
      targetMob?.id ?? 0,
      tx,
      ty,
      tz,
      1.12,
      1.15,
      1.0,
      false,
      colorHex,
    );

    if (kind === 'tempest_chain_lightning') {
      this.triggerChainLightningBounce(targetMob, tx, ty, tz, 0.96, 1.02, colorHex);
    }
  }

  private triggerBossAttackArcTether(
    mobId: number,
    bossKey: string | undefined,
    bx: number,
    by: number,
    bz: number,
    hx: number,
    hy: number,
    hz: number,
    toPlayer: boolean,
    colorHex?: number,
  ): void {
    if (!this.ready) return;
    const kind = this.resolveBossArcTetherKind(bossKey);
    const usePlayer = toPlayer && !this.stats.dead;
    this.spawnTrackedArcTether(
      kind,
      mobId > 0 ? 'mob' : 'fixed',
      mobId,
      bx,
      by + 1.85,
      bz,
      usePlayer ? 'player' : 'fixed',
      0,
      usePlayer ? this.player.ex : hx,
      usePlayer ? this.player.ey - 0.52 : hy + 1.1,
      usePlayer ? this.player.ez : hz,
      2.05,
      1.22,
      1.0,
      true,
      colorHex,
    );
  }

  private triggerBossPhaseArcTethers(
    mobId: number,
    bossKey: string | undefined,
    bx: number,
    gy: number,
    bz: number,
    colorHex?: number,
  ): void {
    if (!this.ready) return;
    const kind = this.resolveBossArcTetherKind(bossKey);
    const p = this.player;
    const pDistSq = (p.x - bx) * (p.x - bx) + (p.z - bz) * (p.z - bz);
    if (!this.stats.dead && pDistSq <= 24 * 24) {
      this.spawnTrackedArcTether(
        kind,
        mobId > 0 ? 'mob' : 'fixed',
        mobId,
        bx,
        gy + 1.9,
        bz,
        'player',
        0,
        p.ex,
        p.ey - 0.52,
        p.ez,
        2.75,
        1.32,
        1.0,
        true,
        colorHex,
      );
    }
    this.resolveBossAltarAnchor(bx, gy, bz, this.vfxPos);
    this.spawnTrackedArcTether(
      kind,
      mobId > 0 ? 'mob' : 'fixed',
      mobId,
      bx,
      gy + 1.9,
      bz,
      'fixed',
      0,
      this.vfxPos.x,
      this.vfxPos.y,
      this.vfxPos.z,
      2.85,
      1.24,
      0.95,
      true,
      colorHex,
    );
  }

  private triggerBossSummonArcTethers(
    mobId: number,
    bossKey: string | undefined,
    bx: number,
    gy: number,
    bz: number,
    colorHex?: number,
  ): void {
    if (!this.ready) return;
    const kind = this.resolveBossArcTetherKind(bossKey);
    this.resolveBossAltarAnchor(bx, gy, bz, this.vfxPos);
    this.spawnTrackedArcTether(
      kind,
      mobId > 0 ? 'mob' : 'fixed',
      mobId,
      bx,
      gy + 1.85,
      bz,
      'fixed',
      0,
      this.vfxPos.x,
      this.vfxPos.y,
      this.vfxPos.z,
      3.0,
      1.28,
      1.0,
      true,
      colorHex,
    );
    const p = this.player;
    const pDistSq = (p.x - bx) * (p.x - bx) + (p.z - bz) * (p.z - bz);
    if (!this.stats.dead && pDistSq <= 24 * 24) {
      this.spawnTrackedArcTether(
        kind,
        mobId > 0 ? 'mob' : 'fixed',
        mobId,
        bx,
        gy + 1.85,
        bz,
        'player',
        0,
        p.ex,
        p.ey - 0.52,
        p.ez,
        2.45,
        1.2,
        0.95,
        true,
        colorHex,
      );
    }
  }

  /**
   * Zero-allocation per-frame live tether endpoint tracking, duration & range-break (`> 26m`) severing,
   * boss stagger/death cleanup, and idle-skip when `activeCount() === 0`.
   */
  private updateArcTethers(vdt: number): void {
    const tracks = this.arcTetherTracks;
    let anyTracked = false;
    for (let i = 0; i < tracks.length; i++) {
      if (tracks[i].active) {
        anyTracked = true;
        break;
      }
    }

    if (!anyTracked && this.arcTetherVfx.activeCount() === 0) {
      this.arcTetherVfx.group.visible = false;
      return;
    }

    const dead = this.stats.dead;
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      if (!t.active) continue;

      t.age += vdt;
      let shouldSever = t.age >= t.duration;

      if (!shouldSever && (t.startMode === 'player' || t.endMode === 'player') && dead) {
        shouldSever = true;
      }

      if (!shouldSever && t.endMode === 'mob') {
        const em = this.ents.mob(t.endMobId);
        if (!em || !em.active || em.hp <= 0) {
          shouldSever = true;
        } else {
          t.endPos.set(em.x, em.y + em.h * 0.58, em.z);
        }
      }

      if (!shouldSever && t.startMode === 'mob') {
        const sm = this.ents.mob(t.startMobId);
        if (!sm || !sm.active || sm.hp <= 0) {
          shouldSever = true;
        } else if (
          t.isBossTether &&
          (sm.stun > 0.05 || sm.stagger >= 0.9 || (this.rpg.stateOf(sm.id) & MS_DOWN) !== 0)
        ) {
          shouldSever = true;
        } else {
          t.startPos.set(sm.x, sm.y + sm.h * 0.58, sm.z);
        }
      }

      if (!shouldSever && t.endMode === 'player') {
        this.resolveTetherPlayerAnchor(t.endPos, t.startPos.x, t.startPos.z, false);
      }
      if (!shouldSever && t.startMode === 'player') {
        this.resolveTetherPlayerAnchor(t.startPos, t.endPos.x, t.endPos.z, true);
      }

      if (!shouldSever) {
        const dSq = t.startPos.distanceToSquared(t.endPos);
        if (!Number.isFinite(dSq) || dSq > ARC_TETHER_BREAK_DIST_SQ) {
          shouldSever = true;
        }
      }

      if (shouldSever) {
        t.active = false;
        this.arcTetherVfx.severTether(t.id);
      } else {
        this.arcTetherSetOpts.thickness = t.thickness;
        this.arcTetherSetOpts.intensity = t.intensity;
        this.arcTetherSetOpts.colorHex = t.colorHex;
        this.arcTetherVfx.setTether(t.id, t.kind, t.startPos, t.endPos, this.arcTetherSetOpts);
      }
    }

    if (this.arcTetherVfx.activeCount() > 0) {
      this.arcTetherVfx.update(vdt, this.time);
    }
    this.arcTetherVfx.group.visible = this.arcTetherVfx.activeCount() > 0;
  }

  // ---- SpiritArsenalVfxView (Hovering Hero Phalanx & Awakened Boss Blade-Swarms / Storm Drones) -----

  private resetSpiritArsenalState(): void {
    this.playerArsenalT = 0;
    this.playerArsenalKind = null;
    this.playerArsenalMountedKind = null;
    this.playerArsenalActive = false;
    this.lastPlayerArsenalVolleyAt = -1e9;
    this.bossArsenalIds.fill(0);
    this.bossArsenalRem.fill(0);
    this.bossArsenalActiveIds.fill(0);
    this.bossArsenalSeen.fill(0);
  }

  private resolveInfusionSpiritArsenalKind(inf: WeaponInfusionKind): SpiritArsenalKind {
    if (inf === 'frost_rime') return 'glacial_crystal_swords';
    if (inf === 'storm_arc') return 'tempest_arc_drones';
    if (inf === 'void_eclipse') return 'nightlord_eclipse_daggers';
    return 'solar_phalanx_blades';
  }

  private resolveCastElementSpiritArsenalKind(castEl: CastAuraElement): SpiritArsenalKind {
    if (castEl === 'frost') return 'glacial_crystal_swords';
    if (castEl === 'lightning') return 'tempest_arc_drones';
    if (castEl === 'void') return 'nightlord_eclipse_daggers';
    return 'solar_phalanx_blades';
  }

  private resolveSkillSpiritArsenalKind(skillKey: string): SpiritArsenalKind {
    if (skillKey) {
      const inf = this.resolveSkillInfusionKind(skillKey);
      if (inf) return this.resolveInfusionSpiritArsenalKind(inf);
      const el = elementOfSkill(skillKey);
      if (el) return this.resolveCastElementSpiritArsenalKind(this.castElementOfKey(skillKey, el));
      if (VOID_KEY_RE.test(skillKey)) return 'nightlord_eclipse_daggers';
      if (STORM_INFUSION_RE.test(skillKey)) return 'tempest_arc_drones';
      if (FROST_INFUSION_RE.test(skillKey)) return 'glacial_crystal_swords';
    }
    return this.resolvePlayerSpiritArsenalKind();
  }

  private resolvePlayerSpiritArsenalKind(): SpiritArsenalKind {
    if (this.playerArsenalT > 0 && this.playerArsenalKind) return this.playerArsenalKind;
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionSpiritArsenalKind(this.weaponInfusionBuffKind);
    }
    const heldKey = this.inv.held()?.k ?? '';
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionSpiritArsenalKind(wInf);
      const wEl = elementOfWeapon(heldKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(heldKey)) return 'nightlord_eclipse_daggers';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(heldKey)) return 'tempest_arc_drones';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(heldKey)) return 'glacial_crystal_swords';
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(heldKey)) return 'solar_phalanx_blades';
    }
    const relicId = this.fpOffhandState.relicId ?? '';
    if (relicId) {
      const rEl = elementOfWeapon(relicId);
      if (rEl === 'rift' || VOID_KEY_RE.test(relicId)) return 'nightlord_eclipse_daggers';
      if (rEl === 'storm' || STORM_INFUSION_RE.test(relicId)) return 'tempest_arc_drones';
      if (rEl === 'frost' || FROST_INFUSION_RE.test(relicId)) return 'glacial_crystal_swords';
      if (rEl === 'ember' || EMBER_INFUSION_RE.test(relicId)) return 'solar_phalanx_blades';
    }
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionSpiritArsenalKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementSpiritArsenalKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_crystal_swords';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_eclipse_daggers';
    return 'solar_phalanx_blades';
  }

  private resolveBossSpiritArsenalKind(bossKey?: string): SpiritArsenalKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_crystal_swords';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_regent':
      case 'b_seraph':
      case 'b_luminarch':
        return 'tempest_arc_drones';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_daggers';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_phalanx_blades';
    }
  }

  private grantBossArsenal(mobId: number, duration: number): void {
    if (mobId <= 0 || !Number.isFinite(duration) || duration <= 0) return;
    let freeIdx = -1;
    let minIdx = 0;
    let minRem = Infinity;
    for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
      if (this.bossArsenalIds[i] === mobId) {
        if (duration > this.bossArsenalRem[i]) this.bossArsenalRem[i] = duration;
        return;
      }
      if (this.bossArsenalRem[i] <= 0 && freeIdx < 0) freeIdx = i;
      if (this.bossArsenalRem[i] < minRem) {
        minRem = this.bossArsenalRem[i];
        minIdx = i;
      }
    }
    const idx = freeIdx >= 0 ? freeIdx : minIdx;
    this.bossArsenalIds[idx] = mobId;
    this.bossArsenalRem[idx] = duration;
  }

  private clearBossArsenalTimer(mobId: number): void {
    if (mobId <= 0) return;
    for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
      if (this.bossArsenalIds[i] === mobId) {
        this.bossArsenalIds[i] = 0;
        this.bossArsenalRem[i] = 0;
      }
    }
  }

  private getBossArsenalRemaining(mobId: number): number {
    for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
      if (this.bossArsenalIds[i] === mobId && this.bossArsenalRem[i] > 0) return this.bossArsenalRem[i];
    }
    return 0;
  }

  private markBossArsenalActive(mobId: number): void {
    if (mobId <= 0) return;
    let freeIdx = -1;
    for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
      if (this.bossArsenalActiveIds[i] === mobId) {
        this.bossArsenalSeen[i] = 1;
        return;
      }
      if (this.bossArsenalActiveIds[i] === 0 && freeIdx < 0) freeIdx = i;
    }
    if (freeIdx >= 0) {
      this.bossArsenalActiveIds[freeIdx] = mobId;
      this.bossArsenalSeen[freeIdx] = 1;
    }
  }

  private dissolveBossSpiritArsenal(bossMobId?: number): void {
    if (bossMobId !== undefined && bossMobId > 0) {
      this.clearBossArsenalTimer(bossMobId);
      for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
        if (this.bossArsenalActiveIds[i] === bossMobId) {
          this.bossArsenalActiveIds[i] = 0;
          this.bossArsenalSeen[i] = 0;
        }
      }
      this.spiritArsenalVfx.dissolveFormation(bossMobId);
      return;
    }
    for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
      const id = this.bossArsenalActiveIds[i];
      if (id > 0) {
        this.spiritArsenalVfx.dissolveFormation(id);
        this.bossArsenalActiveIds[i] = 0;
        this.bossArsenalSeen[i] = 0;
      }
      this.bossArsenalIds[i] = 0;
      this.bossArsenalRem[i] = 0;
    }
  }

  private activatePlayerSpiritArsenal(kind: SpiritArsenalKind, duration: number): void {
    if (!Number.isFinite(duration) || duration <= 0) return;
    this.playerArsenalKind = kind;
    this.playerArsenalT = Math.max(this.playerArsenalT, duration);
  }

  private triggerPlayerArsenalVolley(
    dx: number,
    dy: number,
    dz: number,
    ensureKind?: SpiritArsenalKind,
    ensureDuration = 0,
  ): void {
    if (!this.ready || this.stats.dead) return;
    if (ensureKind && ensureDuration > 0) {
      this.activatePlayerSpiritArsenal(ensureKind, ensureDuration);
    }
    if (!this.playerArsenalActive && ensureDuration <= 0) return;
    if (this.time - this.lastPlayerArsenalVolleyAt < 0.28) return;

    const p = this.player;
    const kind = ensureKind ?? this.resolvePlayerSpiritArsenalKind();
    if (!this.playerArsenalActive || (ensureKind !== undefined && ensureKind !== this.playerArsenalMountedKind)) {
      const opts = this.spiritArsenalSetOpts;
      opts.yaw = p.yaw + Math.PI;
      opts.scale = 0.94;
      opts.intensity = 1.0;
      opts.colorHex = undefined;
      this.spiritArsenalVfx.setFormation('player_phalanx', kind, p.ex, p.ey - p.eye, p.ez, opts);
      this.playerArsenalActive = true;
      this.playerArsenalMountedKind = kind;
    }

    this.spiritArsenalDir.set(dx, dy, dz);
    if (this.spiritArsenalDir.lengthSq() < 1e-4) {
      p.dir(this.spiritArsenalDir);
    } else {
      this.spiritArsenalDir.normalize();
    }
    this.spiritArsenalVfx.group.visible = true;
    this.spiritArsenalVfx.triggerVolley('player_phalanx', this.spiritArsenalDir);
    this.lastPlayerArsenalVolleyAt = this.time;
  }

  private triggerBossArsenalVolley(
    mobId: number,
    bossKey: string | undefined,
    bx: number,
    by: number,
    bz: number,
    yaw: number,
    duration: number,
    targetX: number,
    targetY: number,
    targetZ: number,
    scaleOverride?: number,
  ): void {
    if (!this.ready || mobId <= 0) return;
    this.grantBossArsenal(mobId, duration);
    const kind = this.resolveBossSpiritArsenalKind(bossKey);
    const mob = this.ents.mob(mobId);
    const scale = mob && mob.active
      ? clamp(Math.max(mob.h / 2.25, 1.08), 1.05, 2.35)
      : clamp(scaleOverride ?? 1.35, 1.05, 2.35);

    const opts = this.spiritArsenalSetOpts;
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.scale = scale;
    opts.intensity = 1.0;
    opts.colorHex = undefined;
    this.spiritArsenalVfx.group.visible = true;
    this.spiritArsenalVfx.setFormation(mobId, kind, bx, by, bz, opts);
    this.markBossArsenalActive(mobId);

    this.spiritArsenalDir.set(targetX - bx, targetY - (by + 1.8), targetZ - bz);
    if (this.spiritArsenalDir.lengthSq() < 1e-4) {
      this.spiritArsenalDir.set(Math.sin(opts.yaw), -0.06, Math.cos(opts.yaw)).normalize();
    } else {
      this.spiritArsenalDir.normalize();
    }
    this.spiritArsenalVfx.triggerVolley(mobId, this.spiritArsenalDir);
  }

  /**
   * Zero-allocation per-frame synchronization for Hero Hovering Weapon Phalanx (`'player_phalanx'`)
   * and Awakened Boss Blade-Swarms / Storm Drones (numeric `m.id`), with clean dissolve on boss
   * death/despawn and full idle-skip when `activeCount() === 0`.
   */
  private syncSpiritArsenals(vdt: number): void {
    if (vdt > 0) {
      if (this.playerArsenalT > 0) {
        this.playerArsenalT = Math.max(0, this.playerArsenalT - vdt);
        if (this.playerArsenalT <= 0) this.playerArsenalKind = null;
      }
      for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
        if (this.bossArsenalRem[i] > 0) {
          this.bossArsenalRem[i] = Math.max(0, this.bossArsenalRem[i] - vdt);
          if (this.bossArsenalRem[i] <= 0) this.bossArsenalIds[i] = 0;
        }
      }
    }

    const opts = this.spiritArsenalSetOpts;
    this.bossArsenalSeen.fill(0);

    if (this.ready && !this.stats.dead) {
      const p = this.player;
      const st = this.stats;
      const heldKey = this.inv.held()?.k ?? '';
      const heldDef = heldKey ? ITEMS.get(heldKey) : undefined;
      const mythicHeld = !!(heldDef?.weapon && (heldDef.rarity >= 4 || (heldDef.tier ?? 0) >= 7));
      const hasElemBuff =
        this.weaponInfusionBuffT > 0
        || this.playerAegisT > 0
        || this.playerFrostWardT > 0
        || st.buffs.has('flask_voidward')
        || st.buffs.has('flask_aegis');
      const ultCharged = this.resCharge >= 85;
      const wantPlayer = this.playerArsenalT > 0 || hasElemBuff || ultCharged || mythicHeld;

      if (wantPlayer) {
        const pKind = this.resolvePlayerSpiritArsenalKind();
        opts.yaw = p.yaw + Math.PI;
        opts.scale = 0.94;
        opts.intensity = this.playerArsenalT > 0 || this.weaponInfusionBuffT > 0
          ? 1.0
          : ultCharged
            ? 0.92
            : 0.84;
        opts.colorHex = undefined;
        this.spiritArsenalVfx.setFormation('player_phalanx', pKind, p.ex, p.ey - p.eye, p.ez, opts);
        this.playerArsenalActive = true;
        this.playerArsenalMountedKind = pKind;
      } else if (this.playerArsenalActive) {
        this.spiritArsenalVfx.dissolveFormation('player_phalanx');
        this.playerArsenalActive = false;
        this.playerArsenalMountedKind = null;
      }

      // Awakened Story Bosses & Domain Bosses (Phase 2+ combat or summon/attack channels)
      const mobs = this.ents.mobs;
      const domCutscene = this.domainShift.phase === 'cutscene';
      for (let i = 0; i < mobs.length; i++) {
        const m = mobs[i];
        if (!m.active || m.hp <= 0 || !m.def.boss) continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const dz = m.z - p.z;
        if (dx * dx + dy * dy + dz * dz > SPIRIT_ARSENAL_BOSS_RADIUS_SQ) continue;

        const bossChannelRem = this.getBossArsenalRemaining(m.id);
        const storyP2 = !!(m.boss && m.boss.phase >= 1);
        const storyChannel = !!(m.boss && m.boss.pose > 0.2 && m.boss.wind > 0.14);
        const domAwakened =
          (this.moonswordView.active && m.id === this.moonswordView.mobId && (domCutscene || this.mswPhase >= 2 || this.mswAtk >= 2))
          || (this.tempestView.active && m.id === this.tempestView.mobId && (domCutscene || this.tmpPhase >= 2 || this.tmpAtk >= 2))
          || (this.solarView.active && m.id === this.solarView.mobId && (domCutscene || this.solPhase >= 2 || this.solAtk >= 2))
          || (this.frostView.active && m.id === this.frostView.mobId && (domCutscene || this.frsPhase >= 2 || this.frsAtk >= 2))
          || (this.voidView.active && m.id === this.voidView.mobId && (domCutscene || this.vdbPhase >= 2 || this.vdbAtk >= 2));

        if (bossChannelRem > 0 || storyP2 || storyChannel || domAwakened) {
          const bKind = this.resolveBossSpiritArsenalKind(m.def.key);
          opts.yaw = m.yaw;
          opts.scale = clamp(Math.max(m.h / 2.25, 1.08), 1.05, 2.35);
          opts.intensity = bossChannelRem > 0 || domAwakened ? 1.0 : 0.88;
          opts.colorHex = undefined;
          this.spiritArsenalVfx.setFormation(m.id, bKind, m.x, m.y, m.z, opts);
          this.markBossArsenalActive(m.id);
        }
      }
    } else if (this.playerArsenalActive) {
      this.spiritArsenalVfx.dissolveFormation('player_phalanx');
      this.playerArsenalActive = false;
      this.playerArsenalMountedKind = null;
    }

    // Dissolve any boss formation whose boss died, despawned, left range, or ended its channel
    for (let i = 0; i < SPIRIT_ARSENAL_BOSS_TRACK_SLOTS; i++) {
      const trackedId = this.bossArsenalActiveIds[i];
      if (trackedId > 0 && this.bossArsenalSeen[i] === 0) {
        this.spiritArsenalVfx.dissolveFormation(trackedId);
        this.clearBossArsenalTimer(trackedId);
        this.bossArsenalActiveIds[i] = 0;
      }
    }

    if (this.spiritArsenalVfx.activeCount() === 0) {
      this.spiritArsenalVfx.group.visible = false;
      return;
    }

    this.spiritArsenalVfx.group.visible = true;
    this.spiritArsenalVfx.update(vdt, this.time);
    if (this.spiritArsenalVfx.activeCount() === 0) {
      this.spiritArsenalVfx.group.visible = false;
    }
  }

  // ---- BladeWaveVfxView (Traveling Sculpted Elemental Blade-Wave Crescents & Boss Cleave Waves) ---

  private resetBladeWaveState(): void {
    this.bladeWaveComboIdx = 0;
    this.lastHeroBladeWaveAt = -1e9;
    this.lastBossBladeWaveAt = -1e9;
    this.lastBladeWaveSfxAt = -1e9;
  }

  private nextHeroBladeWaveRoll(beatOverride?: number): number {
    if (beatOverride !== undefined) {
      const idx = ((beatOverride % BLADE_WAVE_COMBO_ROLLS.length) + BLADE_WAVE_COMBO_ROLLS.length)
        % BLADE_WAVE_COMBO_ROLLS.length;
      this.bladeWaveComboIdx = (idx + 1) % BLADE_WAVE_COMBO_ROLLS.length;
      return BLADE_WAVE_COMBO_ROLLS[idx];
    }
    const roll = BLADE_WAVE_COMBO_ROLLS[this.bladeWaveComboIdx % BLADE_WAVE_COMBO_ROLLS.length];
    this.bladeWaveComboIdx = (this.bladeWaveComboIdx + 1) % BLADE_WAVE_COMBO_ROLLS.length;
    return roll;
  }

  private resolveInfusionBladeWaveKind(inf: WeaponInfusionKind): BladeWaveKind {
    if (inf === 'frost_rime') return 'glacial_moonlight_arc';
    if (inf === 'storm_arc') return 'tempest_gale_crescent';
    if (inf === 'void_eclipse') return 'nightlord_destined_cleave';
    return 'solar_dawn_wave';
  }

  private resolveCastElementBladeWaveKind(castEl: CastAuraElement): BladeWaveKind {
    if (castEl === 'frost') return 'glacial_moonlight_arc';
    if (castEl === 'lightning') return 'tempest_gale_crescent';
    if (castEl === 'void') return 'nightlord_destined_cleave';
    return 'solar_dawn_wave';
  }

  private resolvePlayerBladeWaveKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): BladeWaveKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionBladeWaveKind(this.weaponInfusionBuffKind);
    }
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionBladeWaveKind(wInf);
      const wEl = elementOfWeapon(heldKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(heldKey)) return 'nightlord_destined_cleave';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(heldKey)) return 'tempest_gale_crescent';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(heldKey) || MOONLIGHT_WAVE_RE.test(heldKey)) {
        return 'glacial_moonlight_arc';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(heldKey)) return 'solar_dawn_wave';
    }
    if (fallbackInf) return this.resolveInfusionBladeWaveKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionBladeWaveKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementBladeWaveKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_moonlight_arc';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_destined_cleave';
    return 'solar_dawn_wave';
  }

  private resolveHeavyBladeWaveKind(
    heavyKind: string,
    heldKey: string,
    heavyInf: WeaponInfusionKind,
  ): BladeWaveKind {
    if (heavyKind === 'dim_sheath' || heavyKind === 'abyssal_reel' || heavyKind === 'mirror_ambush') {
      return 'nightlord_destined_cleave';
    }
    if (heavyKind === 'soul_guillotine' || heavyKind === 'prism_rail') {
      return 'glacial_moonlight_arc';
    }
    if (heavyKind === 'tailwind_jump' || STORM_INFUSION_RE.test(heavyKind)) {
      return 'tempest_gale_crescent';
    }
    if (heavyKind === 'ember_draw' || heavyKind === 'solar_whirl' || heavyKind === 'meteor_joust') {
      return 'solar_dawn_wave';
    }
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionBladeWaveKind(wInf);
      if (MOONLIGHT_WAVE_RE.test(heldKey)) return 'glacial_moonlight_arc';
    }
    return this.resolveInfusionBladeWaveKind(heavyInf);
  }

  private resolveSkillBladeWaveKind(skillKey: string): BladeWaveKind {
    if (skillKey) {
      const inf = this.resolveSkillInfusionKind(skillKey);
      if (inf) return this.resolveInfusionBladeWaveKind(inf);
      const el = elementOfSkill(skillKey);
      if (el) return this.resolveCastElementBladeWaveKind(this.castElementOfKey(skillKey, el));
      if (VOID_KEY_RE.test(skillKey)) return 'nightlord_destined_cleave';
      if (STORM_INFUSION_RE.test(skillKey)) return 'tempest_gale_crescent';
      if (FROST_INFUSION_RE.test(skillKey) || MOONLIGHT_WAVE_RE.test(skillKey)) {
        return 'glacial_moonlight_arc';
      }
      if (EMBER_INFUSION_RE.test(skillKey)) return 'solar_dawn_wave';
    }
    return this.resolvePlayerBladeWaveKind(this.inv.held()?.k ?? '');
  }

  private resolveUltBladeWaveKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): BladeWaveKind {
    if (castEl === 'frost') return 'glacial_moonlight_arc';
    if (castEl === 'lightning') return 'tempest_gale_crescent';
    if (castEl === 'void') return 'nightlord_destined_cleave';
    if (castEl === 'solar') return 'solar_dawn_wave';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionBladeWaveKind(inf);
    }
    if (kind === 2) return 'nightlord_destined_cleave';
    if (kind === 3 || castEl === 'verdant') return 'tempest_gale_crescent';
    return 'solar_dawn_wave';
  }

  private resolveBossBladeWaveKind(bossKey?: string): BladeWaveKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_moonlight_arc';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_regent':
      case 'b_seraph':
      case 'b_luminarch':
        return 'tempest_gale_crescent';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_destined_cleave';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_dawn_wave';
    }
  }

  private triggerHeroBladeWave(
    kind: BladeWaveKind,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    opts?: {
      speed?: number;
      duration?: number;
      scale?: number;
      roll?: number;
      colorHex?: number;
      groundY?: number;
      cooldown?: number;
    },
  ): void {
    if (!this.ready || this.stats.dead) return;
    const cd = opts?.cooldown ?? 0.16;
    if (cd > 0 && this.time - this.lastHeroBladeWaveAt < cd) return;
    this.lastHeroBladeWaveAt = this.time;

    this.bladeWaveDir.set(dx, dy, dz);
    if (this.bladeWaveDir.lengthSq() < 1e-4) {
      this.player.dir(this.bladeWaveDir);
    } else {
      this.bladeWaveDir.normalize();
    }

    const gy = opts?.groundY !== undefined ? opts.groundY : floorNear(this.world, ox, oz, oy);
    const spawnY = Math.max(oy, gy + 1.15);
    this.bladeWaveOrigin.set(
      ox + this.bladeWaveDir.x * 0.85,
      spawnY,
      oz + this.bladeWaveDir.z * 0.85,
    );

    const wOpts = this.bladeWaveOpts;
    wOpts.speed = clamp(opts?.speed ?? 13.5, 4.0, 32.0);
    wOpts.duration = clamp(opts?.duration ?? 1.45, 0.5, 4.0);
    wOpts.scale = clamp(opts?.scale ?? 1.0, 0.55, 2.4);
    wOpts.roll = opts?.roll !== undefined && Number.isFinite(opts.roll)
      ? opts.roll
      : this.nextHeroBladeWaveRoll();
    wOpts.colorHex = opts?.colorHex !== undefined && opts.colorHex > 0 ? opts.colorHex : undefined;
    wOpts.initialProgress = 0;

    this.bladeWaveVfxView.group.visible = true;
    this.bladeWaveVfxView.spawnWave(kind, this.bladeWaveOrigin, this.bladeWaveDir, wOpts);
    if (this.time - this.lastBladeWaveSfxAt >= 0.14) {
      this.lastBladeWaveSfxAt = this.time;
      const pitch =
        kind === 'glacial_moonlight_arc' ? 1.08 :
        kind === 'tempest_gale_crescent' ? 1.12 :
        kind === 'nightlord_destined_cleave' ? 0.9 :
        1.0;
      this.audio.playBladeWaveLaunch(
        0.76,
        pitch,
        this.setAudioPos3(this.bladeWaveOrigin.x, this.bladeWaveOrigin.y, this.bladeWaveOrigin.z),
      );
    }
  }

  private triggerBossBladeWave(
    bossKey: string | undefined,
    bx: number,
    by: number,
    bz: number,
    bossHeight: number,
    yaw: number,
    targetX: number,
    targetY: number,
    targetZ: number,
    opts?: {
      kind?: BladeWaveKind;
      speed?: number;
      duration?: number;
      scale?: number;
      roll?: number;
      colorHex?: number;
      cooldown?: number;
    },
  ): void {
    if (!this.ready) return;
    const cd = opts?.cooldown ?? 0.35;
    if (cd > 0 && this.time - this.lastBossBladeWaveAt < cd) return;
    this.lastBossBladeWaveAt = this.time;

    const kind = opts?.kind ?? this.resolveBossBladeWaveKind(bossKey);
    const torsoY = by + clamp((bossHeight > 0 ? bossHeight : 2.6) * 0.56, 1.35, 2.95);
    this.bladeWaveDir.set(targetX - bx, targetY - torsoY, targetZ - bz);
    if (this.bladeWaveDir.lengthSq() < 1e-4) {
      const fy = Number.isFinite(yaw) ? yaw : 0;
      this.bladeWaveDir.set(Math.sin(fy), -0.04, Math.cos(fy)).normalize();
    } else {
      this.bladeWaveDir.normalize();
    }

    this.bladeWaveOrigin.set(
      bx + this.bladeWaveDir.x * 1.15,
      torsoY,
      bz + this.bladeWaveDir.z * 1.15,
    );

    const wOpts = this.bladeWaveOpts;
    wOpts.speed = clamp(opts?.speed ?? 13.8, 4.0, 32.0);
    wOpts.duration = clamp(opts?.duration ?? 1.6, 0.5, 4.0);
    wOpts.scale = clamp(opts?.scale ?? 1.35, 0.65, 2.6);
    wOpts.roll = opts?.roll !== undefined && Number.isFinite(opts.roll) ? opts.roll : 0.0;
    wOpts.colorHex = opts?.colorHex !== undefined && opts.colorHex > 0 ? opts.colorHex : undefined;
    wOpts.initialProgress = 0;

    this.bladeWaveVfxView.group.visible = true;
    this.bladeWaveVfxView.spawnWave(kind, this.bladeWaveOrigin, this.bladeWaveDir, wOpts);
    if (this.time - this.lastBladeWaveSfxAt >= 0.18) {
      this.lastBladeWaveSfxAt = this.time;
      const pitch =
        kind === 'nightlord_destined_cleave' ? 0.84 :
        kind === 'glacial_moonlight_arc' ? 0.96 :
        kind === 'tempest_gale_crescent' ? 1.02 :
        0.9;
      this.audio.playBladeWaveLaunch(
        0.84,
        pitch,
        this.setAudioPos3(this.bladeWaveOrigin.x, this.bladeWaveOrigin.y, this.bladeWaveOrigin.z),
      );
    }
  }

  // ---- CelestialSummonVfxView (Limit-Break & Boss Climax Astral Summon Manifestations) ----------

  private resetCelestialSummonState(): void {
    this.lastCelestialSummonAt.solar_phoenix_avatar = -1e9;
    this.lastCelestialSummonAt.glacial_leviathan_coil = -1e9;
    this.lastCelestialSummonAt.tempest_wyrm_spiral = -1e9;
    this.lastCelestialSummonAt.nightlord_astral_hand = -1e9;
    this.lastCelestialSummonSfxAt = -1e9;
  }

  private resolveInfusionCelestialSummonKind(inf: WeaponInfusionKind): CelestialSummonKind {
    if (inf === 'frost_rime') return 'glacial_leviathan_coil';
    if (inf === 'storm_arc') return 'tempest_wyrm_spiral';
    if (inf === 'void_eclipse') return 'nightlord_astral_hand';
    return 'solar_phoenix_avatar';
  }

  private resolvePlayerCelestialSummonKind(heldKey: string): CelestialSummonKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionCelestialSummonKind(this.weaponInfusionBuffKind);
    }
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionCelestialSummonKind(wInf);
      const wEl = elementOfWeapon(heldKey);
      if (wEl === 'frost' || FROST_INFUSION_RE.test(heldKey) || MOONLIGHT_WAVE_RE.test(heldKey)) {
        return 'glacial_leviathan_coil';
      }
      if (wEl === 'storm' || STORM_INFUSION_RE.test(heldKey)) return 'tempest_wyrm_spiral';
      if (wEl === 'rift' || VOID_KEY_RE.test(heldKey)) return 'nightlord_astral_hand';
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(heldKey)) return 'solar_phoenix_avatar';
    }
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionCelestialSummonKind(sInf);
    }
    if (this.playerFrostWardT > 0) return 'glacial_leviathan_coil';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_astral_hand';
    return 'solar_phoenix_avatar';
  }

  private resolveUltCelestialSummonKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): CelestialSummonKind {
    if (castEl === 'frost') return 'glacial_leviathan_coil';
    if (castEl === 'lightning') return 'tempest_wyrm_spiral';
    if (castEl === 'void') return 'nightlord_astral_hand';
    if (castEl === 'solar') return 'solar_phoenix_avatar';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionCelestialSummonKind(inf);
    }
    if (kind === 2) return 'nightlord_astral_hand';
    if (kind === 3 || castEl === 'verdant') return 'tempest_wyrm_spiral';
    return 'solar_phoenix_avatar';
  }

  private resolveApexSkillCelestialSummonKind(skillKey: string): CelestialSummonKind | null {
    switch (skillKey) {
      case 'solar_pillar':
      case 'iron_meteor':
      case 'volcanic_spire':
      case 'crimson_blossom':
        return 'solar_phoenix_avatar';
      case 'glacial_lance':
      case 'frost_ring':
      case 'star_chorus':
      case 'prism_beam':
        return 'glacial_leviathan_coil';
      case 'sky_breaker':
      case 'tempest_spear':
      case 'jade_tempest':
      case 'comet_barrage':
        return 'tempest_wyrm_spiral';
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'void_rift_cut':
      case 'gravity_well':
      case 'astral_well':
        return 'nightlord_astral_hand';
      default:
        return null;
    }
  }

  private resolveDomainCelestialSummonKind(domainId: number): CelestialSummonKind {
    if (domainId === 3) return 'solar_phoenix_avatar';
    if (domainId === 4) return 'glacial_leviathan_coil';
    if (domainId === 2) return 'tempest_wyrm_spiral';
    return 'nightlord_astral_hand';
  }

  private resolveBossCelestialSummonKind(bossKey?: string): CelestialSummonKind {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
        return 'solar_phoenix_avatar';
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_leviathan_coil';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_wyrm_spiral';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_astral_hand';
      default:
        return 'solar_phoenix_avatar';
    }
  }

  private triggerCelestialSummon(
    kind: CelestialSummonKind,
    x: number,
    y: number,
    z: number,
    fwdX: number,
    fwdZ: number,
    fallbackYaw = 0,
    scale = 1.0,
    duration = 3.8,
    colorHex?: number,
    grounded = false,
    cooldown = 1.2,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastCelestialSummonAt[kind] < cooldown) return;
    this.lastCelestialSummonAt[kind] = this.time;

    const gy = grounded ? y : floorNear(this.world, x, z, y);
    this.celestialSummonOrigin.set(x, gy, z);
    const opts = this.celestialSummonOpts;
    opts.scale = clamp(scale, 0.55, 2.2);
    opts.duration = clamp(duration, 1.8, 8.0);
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.celestialSummonVfx.group.visible = true;
    if (Number.isFinite(fwdX) && Number.isFinite(fwdZ) && fwdX * fwdX + fwdZ * fwdZ > 1e-4) {
      this.celestialSummonFwd.set(fwdX, 0, fwdZ);
      this.celestialSummonVfx.spawn(kind, this.celestialSummonOrigin, this.celestialSummonFwd, opts);
    } else {
      const safeYaw = Number.isFinite(fallbackYaw) ? fallbackYaw : 0;
      this.celestialSummonVfx.spawn(kind, this.celestialSummonOrigin, safeYaw, opts);
    }
    if (this.time - this.lastCelestialSummonSfxAt >= 0.55) {
      this.lastCelestialSummonSfxAt = this.time;
      const pitch =
        kind === 'solar_phoenix_avatar' ? 1.06 :
        kind === 'tempest_wyrm_spiral' ? 1.02 :
        kind === 'glacial_leviathan_coil' ? 0.92 :
        0.84;
      this.audio.playCelestialSummonRoar(0.86, pitch, this.setAudioPos3(x, gy + 1.5, z));
    }
  }

  // ---- SigilFieldVfxView (Elemental Consecration & Resonance Pylon Zones) ------------------------

  private resetSigilFieldState(): void {
    this.lastSigilFieldAt.solar_sanctuary_sigil = -1e9;
    this.lastSigilFieldAt.glacial_permafrost_field = -1e9;
    this.lastSigilFieldAt.tempest_conduit_grid = -1e9;
    this.lastSigilFieldAt.nightlord_eclipse_mire = -1e9;
  }

  private resolveInfusionSigilFieldKind(inf: WeaponInfusionKind): SigilFieldKind {
    if (inf === 'frost_rime') return 'glacial_permafrost_field';
    if (inf === 'storm_arc') return 'tempest_conduit_grid';
    if (inf === 'void_eclipse') return 'nightlord_eclipse_mire';
    return 'solar_sanctuary_sigil';
  }

  private resolveSkillSigilFieldKind(
    skillKey: string,
    scKind: SpellCircleKind | null,
  ): SigilFieldKind | null {
    if (!skillKey) return null;
    switch (skillKey) {
      case 'solar_aegis':
      case 'mirror_aegis':
      case 'stone_bulwark':
      case 'solar_pillar':
      case 'volcanic_spire':
      case 'crimson_blossom':
        return 'solar_sanctuary_sigil';
      case 'frost_ring':
      case 'aurora_shroud':
      case 'star_chorus':
      case 'glacial_lance':
        return 'glacial_permafrost_field';
      case 'sky_breaker':
      case 'jade_tempest':
      case 'tempest_spear':
      case 'storm_dash':
      case 'thunder_step':
        return 'tempest_conduit_grid';
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'gravity_well':
      case 'astral_well':
      case 'lunar_rift':
        return 'nightlord_eclipse_mire';
      default:
        break;
    }
    if (scKind === 'solar_sanctum') return 'solar_sanctuary_sigil';
    if (scKind === 'frost_domain') return 'glacial_permafrost_field';
    if (scKind === 'storm_conduit') return 'tempest_conduit_grid';
    if (scKind === 'eclipse_rift_seal') return 'nightlord_eclipse_mire';
    return null;
  }

  private resolveUltSigilFieldKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): SigilFieldKind {
    if (castEl === 'frost') return 'glacial_permafrost_field';
    if (castEl === 'lightning') return 'tempest_conduit_grid';
    if (castEl === 'void') return 'nightlord_eclipse_mire';
    if (castEl === 'solar') return 'solar_sanctuary_sigil';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionSigilFieldKind(inf);
    }
    if (kind === 2) return 'nightlord_eclipse_mire';
    if (kind === 3 || castEl === 'verdant') return 'tempest_conduit_grid';
    return 'solar_sanctuary_sigil';
  }

  private resolveDomainSigilFieldKind(domainId: number): SigilFieldKind {
    if (domainId === 3) return 'solar_sanctuary_sigil';
    if (domainId === 4) return 'glacial_permafrost_field';
    if (domainId === 2) return 'tempest_conduit_grid';
    return 'nightlord_eclipse_mire';
  }

  private resolveBossSigilFieldKind(bossKey?: string): SigilFieldKind {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
        return 'solar_sanctuary_sigil';
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_permafrost_field';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_conduit_grid';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_mire';
      default:
        return 'solar_sanctuary_sigil';
    }
  }

  private triggerSigilField(
    kind: SigilFieldKind,
    x: number,
    y: number,
    z: number,
    radius = 2.7,
    duration = 6.2,
    yaw = 0,
    scale = 1.0,
    colorHex?: number,
    grounded = false,
    cooldown = 1.4,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastSigilFieldAt[kind] < cooldown) return;
    this.lastSigilFieldAt[kind] = this.time;

    const gy = grounded ? y : floorNear(this.world, x, z, y);
    this.sigilFieldOrigin.set(x, gy, z);
    const opts = this.sigilFieldOpts;
    opts.radius = clamp(radius, 1.4, 8.5);
    opts.duration = clamp(duration, 2.0, 12.0);
    opts.scale = clamp(scale, 0.55, 2.2);
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.sigilFieldVfx.group.visible = true;
    this.sigilFieldVfx.spawn(kind, this.sigilFieldOrigin, opts);
  }

  // ---- MeteorBarrageVfxView (Sky-Fall Elemental Meteor & Astral Bombardments) -------------------

  private resetMeteorBarrageState(): void {
    this.lastMeteorBarrageAt.solar_crucible_meteor = -1e9;
    this.lastMeteorBarrageAt.glacial_comet_hail = -1e9;
    this.lastMeteorBarrageAt.tempest_thunderbolt_lance = -1e9;
    this.lastMeteorBarrageAt.nightlord_eclipse_star = -1e9;
  }

  private resolveInfusionMeteorBarrageKind(inf: WeaponInfusionKind): MeteorBarrageKind {
    if (inf === 'frost_rime') return 'glacial_comet_hail';
    if (inf === 'storm_arc') return 'tempest_thunderbolt_lance';
    if (inf === 'void_eclipse') return 'nightlord_eclipse_star';
    return 'solar_crucible_meteor';
  }

  private resolveSkillMeteorBarrageKind(skillKey: string): MeteorBarrageKind | null {
    switch (skillKey) {
      case 'iron_meteor':
      case 'solar_pillar':
      case 'volcanic_spire':
        return 'solar_crucible_meteor';
      case 'comet_barrage':
      case 'star_chorus':
      case 'glacial_lance':
        return 'glacial_comet_hail';
      case 'tempest_spear':
      case 'sky_breaker':
        return 'tempest_thunderbolt_lance';
      case 'abyssal_crown':
      case 'eclipse_domain':
      case 'gravity_well':
      case 'astral_well':
        return 'nightlord_eclipse_star';
      default:
        return null;
    }
  }

  private resolveUltMeteorBarrageKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): MeteorBarrageKind {
    if (castEl === 'frost') return 'glacial_comet_hail';
    if (castEl === 'lightning') return 'tempest_thunderbolt_lance';
    if (castEl === 'void') return 'nightlord_eclipse_star';
    if (castEl === 'solar') return 'solar_crucible_meteor';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionMeteorBarrageKind(inf);
    }
    if (kind === 2) return 'nightlord_eclipse_star';
    if (kind === 3 || castEl === 'verdant') return 'tempest_thunderbolt_lance';
    return 'solar_crucible_meteor';
  }

  private resolveDomainMeteorBarrageKind(domainId: number): MeteorBarrageKind {
    if (domainId === 3) return 'solar_crucible_meteor';
    if (domainId === 4) return 'glacial_comet_hail';
    if (domainId === 2) return 'tempest_thunderbolt_lance';
    return 'nightlord_eclipse_star';
  }

  private resolveBossMeteorBarrageKind(bossKey?: string): MeteorBarrageKind {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
        return 'solar_crucible_meteor';
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_comet_hail';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_thunderbolt_lance';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_star';
      default:
        return 'solar_crucible_meteor';
    }
  }

  private triggerMeteorBarrage(
    kind: MeteorBarrageKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale = 1.0,
    duration = 2.3,
    colorHex?: number,
    grounded = false,
    cooldown = 0.65,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastMeteorBarrageAt[kind] < cooldown) return;
    this.lastMeteorBarrageAt[kind] = this.time;

    const gy = grounded ? y : floorNear(this.world, x, z, y);
    this.meteorBarrageOrigin.set(x, gy, z);
    const opts = this.meteorBarrageOpts;
    opts.scale = clamp(scale, 0.55, 2.4);
    opts.duration = clamp(duration, 1.2, 6.0);
    opts.angle = undefined;
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.startDist = undefined;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.meteorBarrageVfx.group.visible = true;
    this.meteorBarrageVfx.spawn(kind, this.meteorBarrageOrigin, opts);
  }

  // ---- RiftTearVfxView (Dimensional Spatial Slash Reality-Tears) --------------------------------

  private resetRiftTearState(): void {
    this.lastRiftTearAt.solar_corona_rent = -1e9;
    this.lastRiftTearAt.glacial_mirror_fracture = -1e9;
    this.lastRiftTearAt.tempest_void_slipstream = -1e9;
    this.lastRiftTearAt.nightlord_destined_fissure = -1e9;
  }

  private resolveInfusionRiftTearKind(inf: WeaponInfusionKind): RiftTearKind {
    if (inf === 'frost_rime') return 'glacial_mirror_fracture';
    if (inf === 'storm_arc') return 'tempest_void_slipstream';
    if (inf === 'void_eclipse') return 'nightlord_destined_fissure';
    return 'solar_corona_rent';
  }

  private resolveCastElementRiftTearKind(castEl: CastAuraElement): RiftTearKind {
    if (castEl === 'frost') return 'glacial_mirror_fracture';
    if (castEl === 'lightning') return 'tempest_void_slipstream';
    if (castEl === 'void') return 'nightlord_destined_fissure';
    return 'solar_corona_rent';
  }

  private resolvePlayerRiftTearKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): RiftTearKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionRiftTearKind(this.weaponInfusionBuffKind);
    }
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionRiftTearKind(wInf);
      const wEl = elementOfWeapon(heldKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(heldKey)) return 'nightlord_destined_fissure';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(heldKey)) return 'tempest_void_slipstream';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(heldKey) || MOONLIGHT_WAVE_RE.test(heldKey)) {
        return 'glacial_mirror_fracture';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(heldKey)) return 'solar_corona_rent';
    }
    if (fallbackInf) return this.resolveInfusionRiftTearKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionRiftTearKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementRiftTearKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_mirror_fracture';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_destined_fissure';
    return 'solar_corona_rent';
  }

  private resolveHeavyRiftTearKind(
    heavyKind: string,
    heldKey: string,
    heavyInf: WeaponInfusionKind,
  ): RiftTearKind {
    if (heavyKind === 'dim_sheath' || heavyKind === 'abyssal_reel' || heavyKind === 'mirror_ambush') {
      return 'nightlord_destined_fissure';
    }
    if (heavyKind === 'soul_guillotine' || heavyKind === 'prism_rail') {
      return 'glacial_mirror_fracture';
    }
    if (heavyKind === 'tailwind_jump' || STORM_INFUSION_RE.test(heavyKind)) {
      return 'tempest_void_slipstream';
    }
    if (heavyKind === 'ember_draw' || heavyKind === 'solar_whirl' || heavyKind === 'meteor_joust') {
      return 'solar_corona_rent';
    }
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionRiftTearKind(wInf);
      if (MOONLIGHT_WAVE_RE.test(heldKey)) return 'glacial_mirror_fracture';
    }
    return this.resolveInfusionRiftTearKind(heavyInf);
  }

  private resolveSkillRiftTearKind(skillKey: string): RiftTearKind | null {
    switch (skillKey) {
      case 'void_rift_cut':
      case 'lunar_rift':
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'gravity_well':
      case 'astral_well':
        return 'nightlord_destined_fissure';
      case 'glacial_lance':
      case 'star_chorus':
      case 'comet_barrage':
        return 'glacial_mirror_fracture';
      case 'jade_tempest':
      case 'tempest_spear':
      case 'sky_breaker':
        return 'tempest_void_slipstream';
      case 'crimson_blossom':
      case 'solar_pillar':
      case 'iron_meteor':
      case 'volcanic_spire':
        return 'solar_corona_rent';
      default:
        return null;
    }
  }

  private resolveUltRiftTearKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): RiftTearKind {
    if (castEl === 'frost') return 'glacial_mirror_fracture';
    if (castEl === 'lightning') return 'tempest_void_slipstream';
    if (castEl === 'void') return 'nightlord_destined_fissure';
    if (castEl === 'solar') return 'solar_corona_rent';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionRiftTearKind(inf);
    }
    if (kind === 2) return 'nightlord_destined_fissure';
    if (kind === 3 || castEl === 'verdant') return 'tempest_void_slipstream';
    return 'solar_corona_rent';
  }

  private resolveDomainRiftTearKind(domainId: number): RiftTearKind {
    if (domainId === 3) return 'solar_corona_rent';
    if (domainId === 4) return 'glacial_mirror_fracture';
    if (domainId === 2) return 'tempest_void_slipstream';
    return 'nightlord_destined_fissure';
  }

  private resolveBossRiftTearKind(bossKey?: string): RiftTearKind {
    switch (bossKey) {
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
        return 'solar_corona_rent';
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_mirror_fracture';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_void_slipstream';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_destined_fissure';
      default:
        return 'solar_corona_rent';
    }
  }

  private triggerRiftTear(
    kind: RiftTearKind,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    fallbackYaw = 0,
    forwardOffset = 2.2,
    scale = 1.0,
    duration = 2.7,
    roll?: number,
    colorHex?: number,
    groundY?: number,
    cooldown = 0.35,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastRiftTearAt[kind] < cooldown) return;
    this.lastRiftTearAt[kind] = this.time;

    this.riftTearForward.set(dx, dy, dz);
    if (this.riftTearForward.lengthSq() < 1e-4) {
      const fy = Number.isFinite(fallbackYaw) ? fallbackYaw : 0;
      this.riftTearForward.set(Math.sin(fy), 0, Math.cos(fy));
    } else {
      this.riftTearForward.normalize();
    }

    const ox = x + this.riftTearForward.x * forwardOffset;
    const oz = z + this.riftTearForward.z * forwardOffset;
    const gy = groundY !== undefined && Number.isFinite(groundY)
      ? groundY
      : floorNear(this.world, ox, oz, y);
    const oy = Math.max(y + this.riftTearForward.y * forwardOffset * 0.35, gy + 1.35);
    this.riftTearOrigin.set(ox, oy, oz);

    const opts = this.riftTearOpts;
    opts.scale = clamp(scale, 0.5, 2.4);
    opts.duration = clamp(duration, 0.8, 6.0);
    opts.roll = roll !== undefined && Number.isFinite(roll) ? roll : undefined;
    opts.pitch = undefined;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.riftTearVfx.group.visible = true;
    this.riftTearVfx.spawn(kind, this.riftTearOrigin, this.riftTearForward, opts);
  }

  // ---- ParryBurstVfxView (Sculpted Elemental Perfect-Parry Counter-Clash Bursts) ----------------

  private resetParryBurstState(): void {
    this.lastParryBurstAt.solar_aegis_clash = -1e9;
    this.lastParryBurstAt.glacial_mirror_riposte = -1e9;
    this.lastParryBurstAt.tempest_gale_deflect = -1e9;
    this.lastParryBurstAt.nightlord_eclipse_parry = -1e9;
  }

  private resolveInfusionParryBurstKind(inf: WeaponInfusionKind): ParryBurstKind {
    if (inf === 'frost_rime') return 'glacial_mirror_riposte';
    if (inf === 'storm_arc') return 'tempest_gale_deflect';
    if (inf === 'void_eclipse') return 'nightlord_eclipse_parry';
    return 'solar_aegis_clash';
  }

  private resolveCastElementParryBurstKind(castEl: CastAuraElement): ParryBurstKind {
    if (castEl === 'frost') return 'glacial_mirror_riposte';
    if (castEl === 'lightning') return 'tempest_gale_deflect';
    if (castEl === 'void') return 'nightlord_eclipse_parry';
    return 'solar_aegis_clash';
  }

  private resolvePlayerParryBurstKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): ParryBurstKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionParryBurstKind(this.weaponInfusionBuffKind);
    }
    const relicId = this.fpOffhandState.relicId ?? '';
    const checkKey = heldKey || relicId;
    if (checkKey) {
      const wInf = this.resolveWeaponInfusionKind(checkKey);
      if (wInf) return this.resolveInfusionParryBurstKind(wInf);
      const wEl = elementOfWeapon(checkKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(checkKey)) return 'nightlord_eclipse_parry';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(checkKey)) return 'tempest_gale_deflect';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(checkKey) || MOONLIGHT_WAVE_RE.test(checkKey)) {
        return 'glacial_mirror_riposte';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(checkKey)) return 'solar_aegis_clash';
    }
    if (fallbackInf) return this.resolveInfusionParryBurstKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionParryBurstKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementParryBurstKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_mirror_riposte';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_eclipse_parry';
    return 'solar_aegis_clash';
  }

  private resolveBossParryBurstKind(bossKey?: string): ParryBurstKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_mirror_riposte';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_gale_deflect';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_eclipse_parry';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_aegis_clash';
    }
  }

  private triggerParryBurst(
    kind: ParryBurstKind,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    fallbackYaw = 0,
    forwardOffset = 0.0,
    scale = 1.0,
    duration = 1.55,
    roll?: number,
    colorHex?: number,
    groundY?: number,
    cooldown = 0.14,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastParryBurstAt[kind] < cooldown) return;
    this.lastParryBurstAt[kind] = this.time;

    this.parryBurstForward.set(dx, dy, dz);
    if (this.parryBurstForward.lengthSq() < 1e-4) {
      const fy = Number.isFinite(fallbackYaw) ? fallbackYaw : 0;
      this.parryBurstForward.set(Math.sin(fy), 0, Math.cos(fy));
    } else {
      this.parryBurstForward.normalize();
    }

    const ox = x + this.parryBurstForward.x * forwardOffset;
    const oz = z + this.parryBurstForward.z * forwardOffset;
    const gy = groundY !== undefined && Number.isFinite(groundY)
      ? groundY
      : floorNear(this.world, ox, oz, y);
    const oy = Math.max(y + this.parryBurstForward.y * forwardOffset * 0.35, gy + 1.15);
    this.parryBurstOrigin.set(ox, oy, oz);

    const opts = this.parryBurstOpts;
    opts.scale = clamp(scale, 0.55, 2.2);
    opts.duration = clamp(duration, 0.75, 3.0);
    opts.roll = roll !== undefined && Number.isFinite(roll) ? roll : undefined;
    opts.pitch = undefined;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.parryBurstVfx.group.visible = true;
    this.parryBurstVfx.spawn(kind, this.parryBurstOrigin, this.parryBurstForward, opts);
  }

  // ---- AstralChainVfxView (Sculpted 3D Astral Binding-Chain & Posture-Lock Seals) ---------------

  private resetAstralChainState(): void {
    this.lastAstralChainAt.solar_oath_shackles = -1e9;
    this.lastAstralChainAt.glacial_rime_fetters = -1e9;
    this.lastAstralChainAt.tempest_arc_tethers = -1e9;
    this.lastAstralChainAt.nightlord_destined_chains = -1e9;
    this.lastAstralChainSfxAt = -1e9;
  }

  private resolveInfusionAstralChainKind(inf: WeaponInfusionKind): AstralChainKind {
    if (inf === 'frost_rime') return 'glacial_rime_fetters';
    if (inf === 'storm_arc') return 'tempest_arc_tethers';
    if (inf === 'void_eclipse') return 'nightlord_destined_chains';
    return 'solar_oath_shackles';
  }

  private resolveCastElementAstralChainKind(castEl: CastAuraElement): AstralChainKind {
    if (castEl === 'frost') return 'glacial_rime_fetters';
    if (castEl === 'lightning' || castEl === 'verdant') return 'tempest_arc_tethers';
    if (castEl === 'void') return 'nightlord_destined_chains';
    return 'solar_oath_shackles';
  }

  private resolvePlayerAstralChainKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): AstralChainKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionAstralChainKind(this.weaponInfusionBuffKind);
    }
    const relicId = this.fpOffhandState.relicId ?? '';
    const checkKey = heldKey || relicId;
    if (checkKey) {
      const wInf = this.resolveWeaponInfusionKind(checkKey);
      if (wInf) return this.resolveInfusionAstralChainKind(wInf);
      const wEl = elementOfWeapon(checkKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(checkKey)) return 'nightlord_destined_chains';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(checkKey)) return 'tempest_arc_tethers';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(checkKey) || MOONLIGHT_WAVE_RE.test(checkKey)) {
        return 'glacial_rime_fetters';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(checkKey)) return 'solar_oath_shackles';
    }
    if (fallbackInf) return this.resolveInfusionAstralChainKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionAstralChainKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementAstralChainKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_rime_fetters';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_destined_chains';
    return 'solar_oath_shackles';
  }

  private resolveSkillAstralChainKind(
    skillKey: string,
    scKind: SpellCircleKind | null,
  ): AstralChainKind | null {
    if (!skillKey) return null;
    switch (skillKey) {
      case 'solar_pillar':
      case 'solar_aegis':
      case 'stone_bulwark':
      case 'volcanic_spire':
      case 'iron_meteor':
      case 'crimson_blossom':
        return 'solar_oath_shackles';
      case 'frost_ring':
      case 'aurora_shroud':
      case 'glacial_lance':
      case 'star_chorus':
      case 'comet_barrage':
      case 'mirror_aegis':
        return 'glacial_rime_fetters';
      case 'sky_breaker':
      case 'jade_tempest':
      case 'tempest_spear':
      case 'storm_dash':
      case 'thunder_step':
        return 'tempest_arc_tethers';
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'gravity_well':
      case 'astral_well':
      case 'lunar_rift':
      case 'void_rift_cut':
        return 'nightlord_destined_chains';
      default:
        break;
    }
    if (scKind === 'solar_sanctum') return 'solar_oath_shackles';
    if (scKind === 'frost_domain') return 'glacial_rime_fetters';
    if (scKind === 'storm_conduit') return 'tempest_arc_tethers';
    if (scKind === 'eclipse_rift_seal') return 'nightlord_destined_chains';
    return null;
  }

  private resolveUltAstralChainKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): AstralChainKind {
    if (castEl === 'frost') return 'glacial_rime_fetters';
    if (castEl === 'lightning') return 'tempest_arc_tethers';
    if (castEl === 'void') return 'nightlord_destined_chains';
    if (castEl === 'solar') return 'solar_oath_shackles';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionAstralChainKind(inf);
    }
    if (kind === 2) return 'nightlord_destined_chains';
    if (kind === 3 || castEl === 'verdant') return 'tempest_arc_tethers';
    return 'solar_oath_shackles';
  }

  private resolveDomainAstralChainKind(domainId: number): AstralChainKind {
    if (domainId === 3) return 'solar_oath_shackles';
    if (domainId === 4) return 'glacial_rime_fetters';
    if (domainId === 2) return 'tempest_arc_tethers';
    return 'nightlord_destined_chains';
  }

  private resolveBossAstralChainKind(bossKey?: string): AstralChainKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_rime_fetters';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_arc_tethers';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_destined_chains';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_oath_shackles';
    }
  }

  private triggerAstralChain(
    kind: AstralChainKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    radius = 2.35,
    scale = 1.0,
    duration = 4.6,
    colorHex?: number,
    groundY?: number,
    cooldown = 0.55,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastAstralChainAt[kind] < cooldown) return;
    this.lastAstralChainAt[kind] = this.time;

    const gy = groundY !== undefined && Number.isFinite(groundY)
      ? groundY
      : floorNear(this.world, x, z, y);
    this.astralChainPos.set(x, gy, z);

    const opts = this.astralChainOpts;
    opts.scale = clamp(scale, 0.55, 2.2);
    opts.radius = clamp(radius, 1.15, 6.5);
    opts.duration = clamp(duration, 1.4, 8.5);
    opts.yaw = Number.isFinite(yaw) ? yaw : 0;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.astralChainVfx.group.visible = true;
    this.astralChainVfx.spawn(kind, this.astralChainPos, opts);
    if (this.time - this.lastAstralChainSfxAt >= 0.45) {
      this.lastAstralChainSfxAt = this.time;
      const pitch =
        kind === 'glacial_rime_fetters' ? 1.08 :
        kind === 'tempest_arc_tethers' ? 1.04 :
        kind === 'nightlord_destined_chains' ? 0.88 :
        1.0;
      this.audio?.playAstralChainLock(0.82, pitch, this.setAudioPos3(x, gy + 1.1, z));
    }
  }

  // ---- ExecutionBurstVfxView (Sculpted 3D Soul-Shatter Execution Finisher Bursts) ---------------

  private resetExecutionBurstState(): void {
    this.lastExecutionBurstAt.solar_verdict_cleave = -1e9;
    this.lastExecutionBurstAt.glacial_shatter_judgment = -1e9;
    this.lastExecutionBurstAt.tempest_thunder_verdict = -1e9;
    this.lastExecutionBurstAt.nightlord_destined_end = -1e9;
    this.lastExecutionBurstSfxAt = -1e9;
  }

  private resolveInfusionExecutionBurstKind(inf: WeaponInfusionKind): ExecutionBurstKind {
    if (inf === 'frost_rime') return 'glacial_shatter_judgment';
    if (inf === 'storm_arc') return 'tempest_thunder_verdict';
    if (inf === 'void_eclipse') return 'nightlord_destined_end';
    return 'solar_verdict_cleave';
  }

  private resolveCastElementExecutionBurstKind(castEl: CastAuraElement): ExecutionBurstKind {
    if (castEl === 'frost') return 'glacial_shatter_judgment';
    if (castEl === 'lightning' || castEl === 'verdant') return 'tempest_thunder_verdict';
    if (castEl === 'void') return 'nightlord_destined_end';
    return 'solar_verdict_cleave';
  }

  private resolvePlayerExecutionBurstKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): ExecutionBurstKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionExecutionBurstKind(this.weaponInfusionBuffKind);
    }
    const relicId = this.fpOffhandState.relicId ?? '';
    const checkKey = heldKey || relicId;
    if (checkKey) {
      const wInf = this.resolveWeaponInfusionKind(checkKey);
      if (wInf) return this.resolveInfusionExecutionBurstKind(wInf);
      const wEl = elementOfWeapon(checkKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(checkKey)) return 'nightlord_destined_end';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(checkKey)) return 'tempest_thunder_verdict';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(checkKey) || MOONLIGHT_WAVE_RE.test(checkKey)) {
        return 'glacial_shatter_judgment';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(checkKey)) return 'solar_verdict_cleave';
    }
    if (fallbackInf) return this.resolveInfusionExecutionBurstKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionExecutionBurstKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementExecutionBurstKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_shatter_judgment';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_destined_end';
    return 'solar_verdict_cleave';
  }

  private resolveUltExecutionBurstKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): ExecutionBurstKind {
    if (castEl === 'frost') return 'glacial_shatter_judgment';
    if (castEl === 'lightning') return 'tempest_thunder_verdict';
    if (castEl === 'void') return 'nightlord_destined_end';
    if (castEl === 'solar') return 'solar_verdict_cleave';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionExecutionBurstKind(inf);
    }
    if (kind === 2) return 'nightlord_destined_end';
    if (kind === 3 || castEl === 'verdant') return 'tempest_thunder_verdict';
    return 'solar_verdict_cleave';
  }

  private resolveDomainExecutionBurstKind(domainId: number): ExecutionBurstKind {
    if (domainId === 3) return 'solar_verdict_cleave';
    if (domainId === 4) return 'glacial_shatter_judgment';
    if (domainId === 2) return 'tempest_thunder_verdict';
    return 'nightlord_destined_end';
  }

  private resolveBossExecutionBurstKind(bossKey?: string): ExecutionBurstKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_shatter_judgment';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_thunder_verdict';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_destined_end';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_verdict_cleave';
    }
  }

  private triggerExecutionBurst(
    kind: ExecutionBurstKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale = 1.0,
    duration = 3.1,
    roll?: number,
    colorHex?: number,
    groundY?: number,
    cooldown = 0.55,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastExecutionBurstAt[kind] < cooldown) return;
    this.lastExecutionBurstAt[kind] = this.time;

    const gy = groundY !== undefined && Number.isFinite(groundY)
      ? groundY
      : floorNear(this.world, x, z, y);
    this.executionBurstPos.set(x, gy, z);

    const opts = this.executionBurstOpts;
    opts.scale = clamp(scale, 0.55, 2.4);
    opts.duration = clamp(duration, 1.2, 5.0);
    opts.roll = roll !== undefined && Number.isFinite(roll) ? roll : undefined;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.executionBurstVfx.group.visible = true;
    this.executionBurstVfx.spawn(kind, this.executionBurstPos, Number.isFinite(yaw) ? yaw : 0, opts);
    if (this.time - this.lastExecutionBurstSfxAt >= 0.55) {
      this.lastExecutionBurstSfxAt = this.time;
      const pitch =
        kind === 'glacial_shatter_judgment' ? 1.06 :
        kind === 'tempest_thunder_verdict' ? 1.04 :
        kind === 'nightlord_destined_end' ? 0.86 :
        0.98;
      this.audio?.playExecutionVerdictCleave(0.88, pitch, this.setAudioPos3(x, gy + 1.35, z));
    }
  }

  // ---- ResonancePulseVfxView (Sculpted 3D Elemental Resonance Pulse-Wave Combat Arts) -----------

  private resetResonancePulseState(): void {
    this.lastResonancePulseAt.solar_flare_ripple = -1e9;
    this.lastResonancePulseAt.glacial_frost_nova = -1e9;
    this.lastResonancePulseAt.tempest_sonic_boom = -1e9;
    this.lastResonancePulseAt.nightlord_abyssal_toll = -1e9;
    this.lastResonancePulseSfxAt = -1e9;
  }

  private resolveInfusionResonancePulseKind(inf: WeaponInfusionKind): ResonancePulseKind {
    if (inf === 'frost_rime') return 'glacial_frost_nova';
    if (inf === 'storm_arc') return 'tempest_sonic_boom';
    if (inf === 'void_eclipse') return 'nightlord_abyssal_toll';
    return 'solar_flare_ripple';
  }

  private resolveCastElementResonancePulseKind(castEl: CastAuraElement): ResonancePulseKind {
    if (castEl === 'frost') return 'glacial_frost_nova';
    if (castEl === 'lightning' || castEl === 'verdant') return 'tempest_sonic_boom';
    if (castEl === 'void') return 'nightlord_abyssal_toll';
    return 'solar_flare_ripple';
  }

  private resolvePlayerResonancePulseKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): ResonancePulseKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionResonancePulseKind(this.weaponInfusionBuffKind);
    }
    const relicId = this.fpOffhandState.relicId ?? '';
    const checkKey = heldKey || relicId;
    if (checkKey) {
      const wInf = this.resolveWeaponInfusionKind(checkKey);
      if (wInf) return this.resolveInfusionResonancePulseKind(wInf);
      const wEl = elementOfWeapon(checkKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(checkKey)) return 'nightlord_abyssal_toll';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(checkKey)) return 'tempest_sonic_boom';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(checkKey) || MOONLIGHT_WAVE_RE.test(checkKey)) {
        return 'glacial_frost_nova';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(checkKey)) return 'solar_flare_ripple';
    }
    if (fallbackInf) return this.resolveInfusionResonancePulseKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionResonancePulseKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementResonancePulseKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_frost_nova';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_abyssal_toll';
    return 'solar_flare_ripple';
  }

  private resolveSkillResonancePulseKind(
    skillKey: string,
    scKind: SpellCircleKind | null,
  ): ResonancePulseKind | null {
    if (!skillKey) return null;
    switch (skillKey) {
      case 'solar_pillar':
      case 'solar_aegis':
      case 'stone_bulwark':
      case 'volcanic_spire':
      case 'iron_meteor':
      case 'crimson_blossom':
      case 'ember_brand':
        return 'solar_flare_ripple';
      case 'frost_ring':
      case 'aurora_shroud':
      case 'glacial_lance':
      case 'star_chorus':
      case 'comet_barrage':
      case 'mirror_aegis':
      case 'tidal_surge':
        return 'glacial_frost_nova';
      case 'sky_breaker':
      case 'jade_tempest':
      case 'tempest_spear':
      case 'storm_dash':
      case 'thunder_step':
      case 'gale_vault':
      case 'briar_whip':
        return 'tempest_sonic_boom';
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'gravity_well':
      case 'astral_well':
      case 'lunar_rift':
      case 'void_rift_cut':
        return 'nightlord_abyssal_toll';
      default:
        break;
    }
    if (scKind === 'solar_sanctum') return 'solar_flare_ripple';
    if (scKind === 'frost_domain') return 'glacial_frost_nova';
    if (scKind === 'storm_conduit') return 'tempest_sonic_boom';
    if (scKind === 'eclipse_rift_seal') return 'nightlord_abyssal_toll';
    if (WAVE_ACTIVE_SKILLS.has(skillKey)) {
      return this.resolveCastElementResonancePulseKind(this.castElementOfKey(skillKey, elementOfSkill(skillKey)));
    }
    return null;
  }

  private resolveUltResonancePulseKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): ResonancePulseKind {
    if (castEl === 'frost') return 'glacial_frost_nova';
    if (castEl === 'lightning') return 'tempest_sonic_boom';
    if (castEl === 'void') return 'nightlord_abyssal_toll';
    if (castEl === 'solar') return 'solar_flare_ripple';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionResonancePulseKind(inf);
    }
    if (kind === 2) return 'nightlord_abyssal_toll';
    if (kind === 3 || castEl === 'verdant') return 'tempest_sonic_boom';
    return 'solar_flare_ripple';
  }

  private resolveDomainResonancePulseKind(domainId: number): ResonancePulseKind {
    if (domainId === 3) return 'solar_flare_ripple';
    if (domainId === 4) return 'glacial_frost_nova';
    if (domainId === 2) return 'tempest_sonic_boom';
    return 'nightlord_abyssal_toll';
  }

  private resolveBossResonancePulseKind(bossKey?: string): ResonancePulseKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_frost_nova';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_sonic_boom';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
        return 'nightlord_abyssal_toll';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_flare_ripple';
    }
  }

  private resolveSlamResonancePulseKind(): ResonancePulseKind {
    if (this.voidView.active || this.moonswordView.active) return 'nightlord_abyssal_toll';
    if (this.frostView.active) return 'glacial_frost_nova';
    if (this.tempestView.active) return 'tempest_sonic_boom';
    if (this.solarView.active) return 'solar_flare_ripple';
    const boss = this.ents.boss();
    if (boss) return this.resolveBossResonancePulseKind(boss.def.key);
    return this.resolvePlayerResonancePulseKind(this.inv.held()?.k ?? '');
  }

  private triggerResonancePulse(
    kind: ResonancePulseKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale = 1.0,
    radiusM?: number,
    duration = 2.85,
    colorHex?: number,
    groundY?: number,
    cooldown = 0.55,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastResonancePulseAt[kind] < cooldown) return;
    this.lastResonancePulseAt[kind] = this.time;

    const gy = groundY !== undefined && Number.isFinite(groundY)
      ? groundY
      : floorNear(this.world, x, z, y);
    this.resonancePulsePos.set(x, gy, z);

    const opts = this.resonancePulseOpts;
    opts.scale = clamp(scale, 0.55, 2.2);
    opts.radiusM = radiusM !== undefined && Number.isFinite(radiusM) ? clamp(radiusM, 2.5, 16.0) : undefined;
    opts.duration = clamp(duration, 1.2, 5.0);
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.resonancePulseVfx.group.visible = true;
    this.resonancePulseVfx.spawn(kind, this.resonancePulsePos, Number.isFinite(yaw) ? yaw : 0, opts);
    if (this.time - this.lastResonancePulseSfxAt >= 0.45) {
      this.lastResonancePulseSfxAt = this.time;
      const pitch =
        kind === 'glacial_frost_nova' ? 1.06 :
        kind === 'tempest_sonic_boom' ? 1.08 :
        kind === 'nightlord_abyssal_toll' ? 0.86 :
        0.98;
      this.audio?.playResonancePulseBoom(0.84, pitch, this.setAudioPos3(x, gy + 1.0, z));
    }
  }

  // ---- PhantomSlashVfxView (Sculpted 3D Phantom Judgement-Slash & Afterimage Iaido Arts) --------

  private resetPhantomSlashState(): void {
    this.lastPhantomSlashAt.solar_radiant_draw = -1e9;
    this.lastPhantomSlashAt.glacial_mirror_sever = -1e9;
    this.lastPhantomSlashAt.tempest_gale_judgement = -1e9;
    this.lastPhantomSlashAt.nightlord_void_sever = -1e9;
    this.lastPhantomSlashSfxAt = -1e9;
  }

  private resolveInfusionPhantomSlashKind(inf: WeaponInfusionKind): PhantomSlashKind {
    if (inf === 'frost_rime') return 'glacial_mirror_sever';
    if (inf === 'storm_arc') return 'tempest_gale_judgement';
    if (inf === 'void_eclipse') return 'nightlord_void_sever';
    return 'solar_radiant_draw';
  }

  private resolveCastElementPhantomSlashKind(castEl: CastAuraElement): PhantomSlashKind {
    if (castEl === 'frost') return 'glacial_mirror_sever';
    if (castEl === 'lightning' || castEl === 'verdant') return 'tempest_gale_judgement';
    if (castEl === 'void') return 'nightlord_void_sever';
    return 'solar_radiant_draw';
  }

  private resolvePlayerPhantomSlashKind(
    heldKey: string,
    fallbackInf?: WeaponInfusionKind | null,
  ): PhantomSlashKind {
    if (this.weaponInfusionBuffT > 0 && this.weaponInfusionBuffKind) {
      return this.resolveInfusionPhantomSlashKind(this.weaponInfusionBuffKind);
    }
    const relicId = this.fpOffhandState.relicId ?? '';
    const checkKey = heldKey || relicId;
    if (checkKey) {
      const wInf = this.resolveWeaponInfusionKind(checkKey);
      if (wInf) return this.resolveInfusionPhantomSlashKind(wInf);
      const wEl = elementOfWeapon(checkKey);
      if (wEl === 'rift' || VOID_KEY_RE.test(checkKey)) return 'nightlord_void_sever';
      if (wEl === 'storm' || STORM_INFUSION_RE.test(checkKey)) return 'tempest_gale_judgement';
      if (wEl === 'frost' || FROST_INFUSION_RE.test(checkKey) || MOONLIGHT_WAVE_RE.test(checkKey)) {
        return 'glacial_mirror_sever';
      }
      if (wEl === 'ember' || EMBER_INFUSION_RE.test(checkKey)) return 'solar_radiant_draw';
    }
    if (fallbackInf) return this.resolveInfusionPhantomSlashKind(fallbackInf);
    if (this.activeSkill) {
      const sInf = this.resolveSkillInfusionKind(this.activeSkill);
      if (sInf) return this.resolveInfusionPhantomSlashKind(sInf);
      const sEl = elementOfSkill(this.activeSkill);
      if (sEl) return this.resolveCastElementPhantomSlashKind(this.castElementOfKey(this.activeSkill, sEl));
    }
    if (this.playerFrostWardT > 0) return 'glacial_mirror_sever';
    if (this.stats.buffs.has('flask_voidward')) return 'nightlord_void_sever';
    return 'solar_radiant_draw';
  }

  private resolveHeavyPhantomSlashKind(
    heavyKind: string,
    heldKey: string,
    heavyInf: WeaponInfusionKind,
  ): PhantomSlashKind {
    if (heavyKind === 'dim_sheath' || heavyKind === 'abyssal_reel' || heavyKind === 'mirror_ambush') {
      return 'nightlord_void_sever';
    }
    if (heavyKind === 'soul_guillotine' || heavyKind === 'prism_rail') {
      return 'glacial_mirror_sever';
    }
    if (heavyKind === 'tailwind_jump' || STORM_INFUSION_RE.test(heavyKind)) {
      return 'tempest_gale_judgement';
    }
    if (heavyKind === 'ember_draw' || heavyKind === 'solar_whirl' || heavyKind === 'meteor_joust') {
      return 'solar_radiant_draw';
    }
    if (heldKey) {
      const wInf = this.resolveWeaponInfusionKind(heldKey);
      if (wInf) return this.resolveInfusionPhantomSlashKind(wInf);
      if (MOONLIGHT_WAVE_RE.test(heldKey)) return 'glacial_mirror_sever';
    }
    return this.resolveInfusionPhantomSlashKind(heavyInf);
  }

  private resolveSkillPhantomSlashKind(skillKey: string): PhantomSlashKind | null {
    if (!skillKey) return null;
    switch (skillKey) {
      case 'void_rift_cut':
      case 'lunar_rift':
      case 'eclipse_domain':
      case 'abyssal_crown':
      case 'shadow_step':
      case 'shadow_swap':
        return 'nightlord_void_sever';
      case 'glacial_lance':
      case 'star_chorus':
      case 'tidal_surge':
      case 'mirror_aegis':
      case 'frost_ring':
        return 'glacial_mirror_sever';
      case 'jade_tempest':
      case 'tempest_spear':
      case 'sky_breaker':
      case 'thunder_step':
      case 'storm_dash':
      case 'briar_whip':
        return 'tempest_gale_judgement';
      case 'crimson_blossom':
      case 'ember_brand':
      case 'solar_pillar':
      case 'volcanic_spire':
      case 'iron_meteor':
        return 'solar_radiant_draw';
      default:
        break;
    }
    if (WAVE_ACTIVE_SKILLS.has(skillKey)) {
      return this.resolveCastElementPhantomSlashKind(this.castElementOfKey(skillKey, elementOfSkill(skillKey)));
    }
    return null;
  }

  private resolveUltPhantomSlashKind(
    kind: UltKind,
    castEl: CastAuraElement,
    isLocal: boolean,
  ): PhantomSlashKind {
    if (castEl === 'frost') return 'glacial_mirror_sever';
    if (castEl === 'lightning') return 'tempest_gale_judgement';
    if (castEl === 'void') return 'nightlord_void_sever';
    if (castEl === 'solar') return 'solar_radiant_draw';
    if (isLocal) {
      const heldKey = this.inv.held()?.k ?? '';
      const inf = this.resolveWeaponInfusionKind(heldKey)
        ?? (this.activeSkill ? this.resolveSkillInfusionKind(this.activeSkill) : null);
      if (inf) return this.resolveInfusionPhantomSlashKind(inf);
    }
    if (kind === 2) return 'nightlord_void_sever';
    if (kind === 3 || castEl === 'verdant') return 'tempest_gale_judgement';
    return 'solar_radiant_draw';
  }

  private resolveDomainPhantomSlashKind(domainId: number): PhantomSlashKind {
    if (domainId === 3) return 'solar_radiant_draw';
    if (domainId === 4) return 'glacial_mirror_sever';
    if (domainId === 2) return 'tempest_gale_judgement';
    return 'nightlord_void_sever';
  }

  private resolveBossPhantomSlashKind(bossKey?: string): PhantomSlashKind {
    switch (bossKey) {
      case 'b_glacies':
      case 'b_warden':
      case 'b_sporemother':
        return 'glacial_mirror_sever';
      case 'b_tempest':
      case 'b_harrier':
      case 'b_seraph':
      case 'b_regent':
      case 'b_luminarch':
        return 'tempest_gale_judgement';
      case 'b_void':
      case 'b_eclipse':
      case 'b_abyssal':
      case 'b_hart':
      case 'b_kalanasa':
        return 'nightlord_void_sever';
      case 'b_ignis':
      case 'b_arbiter':
      case 'b_sovereign':
      case 'b_maw':
      case 'b_colossus':
      default:
        return 'solar_radiant_draw';
    }
  }

  private triggerPhantomSlash(
    kind: PhantomSlashKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale = 1.0,
    radiusM?: number,
    duration = 2.75,
    roll?: number,
    colorHex?: number,
    groundY?: number,
    cooldown = 0.45,
  ): void {
    if (!this.ready) return;
    if (cooldown > 0 && this.time - this.lastPhantomSlashAt[kind] < cooldown) return;
    this.lastPhantomSlashAt[kind] = this.time;

    const gy = groundY !== undefined && Number.isFinite(groundY)
      ? groundY
      : floorNear(this.world, x, z, y);
    this.phantomSlashPos.set(x, gy, z);

    const opts = this.phantomSlashOpts;
    opts.scale = clamp(scale, 0.55, 2.2);
    opts.radiusM = radiusM !== undefined && Number.isFinite(radiusM) ? clamp(radiusM, 2.5, 16.0) : undefined;
    opts.duration = clamp(duration, 1.1, 4.8);
    opts.roll = roll !== undefined && Number.isFinite(roll) ? roll : undefined;
    opts.colorHex = colorHex !== undefined && colorHex > 0 ? colorHex : undefined;
    opts.initialProgress = 0;

    this.phantomSlashVfx.group.visible = true;
    this.phantomSlashVfx.spawn(kind, this.phantomSlashPos, Number.isFinite(yaw) ? yaw : 0, opts);
    if (this.time - this.lastPhantomSlashSfxAt >= 0.42) {
      this.lastPhantomSlashSfxAt = this.time;
      const pitch =
        kind === 'glacial_mirror_sever' ? 1.12 :
        kind === 'tempest_gale_judgement' ? 1.08 :
        kind === 'nightlord_void_sever' ? 0.88 :
        1.02;
      this.audio?.playBladeWaveLaunch(0.76, pitch, this.setAudioPos3(x, gy + 1.25, z));
    }
  }

  private pushStatusAura(
    id: string | number,
    kind: StatusAuraKind,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    intensity: number,
  ): void {
    const n = this.statusAuraEntries.length;
    if (n >= STATUS_AURA_MAX_ENTRIES) return;
    const kIdx = kind === 'burn' ? 0 : kind === 'frost' ? 1 : kind === 'shock' ? 2 : kind === 'venom' ? 3 : kind === 'void_mark' ? 4 : 5;
    if (this.statusKindCounts[kIdx] >= 6) return;
    this.statusKindCounts[kIdx]++;
    const slot = this.statusAuraPool[n];
    slot.id = id;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.radius = radius;
    slot.height = height;
    slot.intensity = intensity;
    this.statusAuraEntries.push(slot);
  }

  private emitMobStatusAuras(m: MobView, px: number, py: number, pz: number, nowMs: number): void {
    const dx = m.x - px, dy = m.y - py, dz = m.z - pz;
    if (dx * dx + dy * dy + dz * dz > STATUS_AURA_RADIUS_SQ) return;

    const r = clamp(Math.max(m.hw * 1.15, 0.48), 0.4, 4.5);
    const h = clamp(Math.max(m.h, 0.9), 0.8, 7.5);
    const mask = this.rpg.stateOf(m.id);
    let emitted = 0;

    if ((mask & MS_BURN) !== 0) {
      this.pushStatusAura(m.id, 'burn', m.x, m.y, m.z, r, h, 0.95);
      emitted |= 1;
    }
    if ((mask & MS_PIN) !== 0) {
      this.pushStatusAura(m.id, 'frost', m.x, m.y, m.z, r, h, 0.88);
      emitted |= 2;
      this.seenPinnedIds.add(m.id);
      if (!this.pinnedMobIds.has(m.id)) {
        this.pinnedMobIds.add(m.id);
        const pinGy = floorNear(this.world, m.x, m.z, m.y);
        const pinChainKind = m.def.boss
          ? this.resolveBossAstralChainKind(m.def.key)
          : this.resolvePlayerAstralChainKind(this.inv.held()?.k ?? '', 'frost_rime');
        this.triggerAstralChain(
          pinChainKind,
          m.x,
          pinGy,
          m.z,
          Math.atan2(px - m.x, pz - m.z),
          clamp(Math.max(m.hw * 1.95, m.def.boss ? 2.65 : 1.95), 1.75, 4.2),
          m.def.boss ? 1.18 : 0.92,
          4.4,
          undefined,
          pinGy,
          0.55,
        );
      }
    }
    if (m.stun > 0.05 || (mask & MS_DOWN) !== 0 || m.stagger >= 0.85) {
      this.pushStatusAura(m.id, 'shock', m.x, m.y, m.z, r, h, clamp(Math.max(m.stun, m.stagger, 0.82), 0.62, 1.0));
      emitted |= 4;
    }
    if (m.stun > 0.05 || (mask & MS_DOWN) !== 0 || m.stagger >= 0.95) {
      this.seenStaggeredIds.add(m.id);
      if (!this.staggeredMobIds.has(m.id)) {
        this.staggeredMobIds.add(m.id);
        if (m.def.boss) {
          this.clearBossWard(m.id);
          this.guardianShieldVfx.shatterShield(m.id);
          this.severBossArcTethers(m.id);
        }
        const gy = floorNear(this.world, m.x, m.z, m.y);
        this.triggerCombatFinisher('riposte_break', m.x, gy, m.z, undefined, m.def.boss ? 2.1 : 1.55, 0xffe27a);
        const staggerParryKind = m.def.boss
          ? this.resolveBossParryBurstKind(m.def.key)
          : this.resolvePlayerParryBurstKind(this.inv.held()?.k ?? '');
        this.triggerParryBurst(
          staggerParryKind,
          m.x,
          Math.max(m.y + Math.max(1.25, m.h * 0.55), gy + 1.25),
          m.z,
          px - m.x,
          0.12,
          pz - m.z,
          Math.atan2(px - m.x, pz - m.z),
          0.0,
          m.def.boss ? 1.38 : 1.05,
          m.def.boss ? 1.7 : 1.45,
          undefined,
          undefined,
          gy,
          0.2,
        );
        const riposteEcho = m.def.boss
          ? this.resolveBossEchoResonanceKind(m.def.key)
          : this.resolvePlayerEchoResonanceKind('nightlord_reaper_echo');
        this.triggerEchoResonance(riposteEcho, m.x, gy, m.z, Math.atan2(px - m.x, pz - m.z), m.def.boss ? 1.32 : 1.08, 2.35, undefined, true, 1.15);
        const staggerChainKind = m.def.boss
          ? this.resolveBossAstralChainKind(m.def.key)
          : this.resolvePlayerAstralChainKind(this.inv.held()?.k ?? '');
        this.triggerAstralChain(
          staggerChainKind,
          m.x,
          gy,
          m.z,
          Math.atan2(px - m.x, pz - m.z),
          clamp(Math.max(m.hw * 2.1, m.def.boss ? 2.85 : 2.1), 1.85, 4.4),
          m.def.boss ? 1.28 : 0.96,
          m.def.boss ? 5.2 : 4.2,
          undefined,
          gy,
          0.45,
        );
        const staggerExecKind = m.def.boss
          ? this.resolveBossExecutionBurstKind(m.def.key)
          : this.resolvePlayerExecutionBurstKind(this.inv.held()?.k ?? '');
        this.triggerExecutionBurst(
          staggerExecKind,
          m.x,
          gy,
          m.z,
          Math.atan2(px - m.x, pz - m.z),
          m.def.boss ? 1.32 : 1.02,
          m.def.boss ? 3.15 : 2.85,
          undefined,
          undefined,
          gy,
          0.65,
        );
        this.recordTelemetryEvent('stagger');
      }
    }
    if ((mask & MS_GRIP) !== 0) {
      this.pushStatusAura(m.id, 'venom', m.x, m.y, m.z, r, h, 0.88);
      emitted |= 8;
    }
    if ((mask & (MS_LOOSE | MS_TURNED)) !== 0 || (this.rpg.spots.get(m.id) ?? 0) > nowMs) {
      this.pushStatusAura(m.id, 'void_mark', m.x, m.y, m.z, r, h, 0.92);
      emitted |= 16;
    }

    const domainP2 =
      (this.moonswordView.active && m.id === this.moonswordView.mobId && this.mswPhase >= 2)
      || (this.tempestView.active && m.id === this.tempestView.mobId && this.tmpPhase >= 2)
      || (this.solarView.active && m.id === this.solarView.mobId && this.solPhase >= 2)
      || (this.frostView.active && m.id === this.frostView.mobId && this.frsPhase >= 2)
      || (this.voidView.active && m.id === this.voidView.mobId && this.vdbPhase >= 2);
    if ((m.def.boss && m.boss && m.boss.phase >= 1) || domainP2) {
      const pKind = bossPhaseAuraKind(m.def.key);
      if (pKind) {
        const bit = pKind === 'burn' ? 1 : pKind === 'frost' ? 2 : pKind === 'shock' ? 4 : pKind === 'venom' ? 8 : pKind === 'void_mark' ? 16 : 32;
        if ((emitted & bit) === 0) {
          this.pushStatusAura(m.id, pKind, m.x, m.y, m.z, r, h, 0.86);
        }
      }
    }
  }

  /** Syncs zero-allocation live 3D status auras for the local player and nearby mobs/bosses. */
  private syncStatusAuras(dt: number): void {
    if (this.playerAegisT > 0) this.playerAegisT = Math.max(0, this.playerAegisT - dt);
    if (this.playerFrostWardT > 0) this.playerFrostWardT = Math.max(0, this.playerFrostWardT - dt);

    this.statusAuraEntries.length = 0;
    this.statusKindCounts.fill(0);

    if (!this.ready) {
      this.statusAuras.syncEntries(this.statusAuraEntries, dt, this.time);
      return;
    }

    const p = this.player;
    const st = this.stats;
    if (!st.dead) {
      const px = p.ex, py = p.ey - p.eye, pz = p.ez;
      const pr = 0.82, ph = 1.72;
      const nowTick = this.rpg.nowTick();
      const ps = this.rpg.ps;
      let pBurn = st.burnT > 0 ? 0.92 : 0;
      let pVenom = 0;
      let pShock = 0;
      let pVoid = 0;
      for (let i = 0; i < ps.length; i++) {
        const row = ps[i];
        const key = row[0];
        const val = row[1];
        const endTick = row[2];
        if (endTick > 0 && endTick < nowTick) continue;
        if (key === 'burn') pBurn = Math.max(pBurn, 0.95);
        else if (key === 'spore') pVenom = Math.max(pVenom, clamp(0.55 + val * 0.45, 0.55, 1.0));
        else if (key === 'overdrive') pShock = Math.max(pShock, clamp(0.62 + val * 0.12, 0.62, 1.0));
        else if (key === 'loose' || key === 'draw') pVoid = Math.max(pVoid, key === 'loose' ? 0.92 : 0.80);
      }
      if (pVoid === 0 && st.buffs.has('flask_voidward')) pVoid = 0.62;
      const pFrost = this.playerFrostWardT > 0 ? clamp(0.45 + this.playerFrostWardT * 0.5, 0.45, 0.95) : 0;
      let pWard = 0;
      if (this.playerAegisT > 0) pWard = Math.max(pWard, clamp(0.65 + this.playerAegisT * 0.15, 0.65, 1.0));
      if (p.parryT > 0.01 || this.deflectK > 0.12) {
        pWard = Math.max(pWard, clamp(Math.max(p.parryT / 0.35, this.deflectK), 0.72, 1.0));
      }
      if (pWard === 0 && (st.buffs.has('flask_aegis') || st.buffs.has('ironbark'))) pWard = 0.65;

      if (pBurn > 0) this.pushStatusAura('player', 'burn', px, py, pz, pr, ph, pBurn);
      if (pFrost > 0) this.pushStatusAura('player', 'frost', px, py, pz, pr, ph, pFrost);
      if (pShock > 0) this.pushStatusAura('player', 'shock', px, py, pz, pr, ph, pShock);
      if (pVenom > 0) this.pushStatusAura('player', 'venom', px, py, pz, pr, ph, pVenom);
      if (pVoid > 0) this.pushStatusAura('player', 'void_mark', px, py, pz, pr, ph, pVoid);
      if (pWard > 0) this.pushStatusAura('player', 'ward_aegis', px, py, pz, pr, ph, pWard);
    }

    const mobs = this.ents.mobs;
    const nowMs = performance.now();
    this.seenStaggeredIds.clear();
    this.seenPinnedIds.clear();
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (m.active && m.hp > 0 && m.def.boss) this.emitMobStatusAuras(m, p.x, p.y, p.z, nowMs);
    }
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (m.active && m.hp > 0 && !m.def.boss) this.emitMobStatusAuras(m, p.x, p.y, p.z, nowMs);
    }
    if (this.staggeredMobIds.size > 0) {
      for (const id of this.staggeredMobIds) {
        if (!this.seenStaggeredIds.has(id)) this.staggeredMobIds.delete(id);
      }
    }
    if (this.pinnedMobIds.size > 0) {
      for (const id of this.pinnedMobIds) {
        if (!this.seenPinnedIds.has(id)) this.pinnedMobIds.delete(id);
      }
    }

    this.statusAuras.syncEntries(this.statusAuraEntries, dt, this.time);
  }

  private syncStudioState(): PhotoModeState {
    const rev = getStudioRev();
    if (rev !== this.lastStudioRev) {
      const pm = getPhotoModeState();
      const prev = this.lastPhotoState;
      const presetChanged = pm.preset !== prev.preset;
      const fovChanged = pm.fov !== prev.fov;
      if (presetChanged) this.photoPresetActive = true;
      if (fovChanged) this.photoFovActive = true;
      const jk = getJukeboxState();
      const allDefaults =
        jk.playbackMode === 'auto' && jk.pinnedTrackId === null &&
        pm.preset === 'dawn_crest' && pm.fov === 62 &&
        !pm.cleanFrame && !pm.freeOrbit && !pm.pausedFrame;
      const multiReset = allDefaults && (
        (presetChanged ? 1 : 0) + (fovChanged ? 1 : 0) +
        (prev.cleanFrame ? 1 : 0) + (prev.freeOrbit ? 1 : 0) + (prev.pausedFrame ? 1 : 0) >= 2
      );
      if (multiReset) {
        this.photoPresetActive = false;
        this.photoFovActive = false;
      }
      this.lastPhotoState = pm;
      this.lastStudioRev = rev;
    }
    return this.lastPhotoState;
  }

  private effectiveClockFrac(): number {
    if (!this.photoPresetActive) return this.clock % 1;
    const todFrac = PHOTO_PRESET_CLOCK_FRAC[this.lastPhotoState.preset] ?? 0.24;
    return (todFrac + 0.75) % 1;
  }

  private domAudio(): DomainAudio {
    return {
      play: (name: string, vol?: number, pitch?: number): void => {
        const id = this.domainShift.domainId;
        if (name === 'moon_charge') {
          this.audio.play(id === 5 ? 'void_rift_tear' : id === 4 ? 'boss_frost_domain' : id === 3 ? 'solar_charge' : id === 2 ? 'tempest_charge' : 'moon_charge', vol, pitch);
        } else if (name === 'moon_cleave') {
          this.audio.play(id === 5 ? 'void_cleave' : id === 4 ? 'boss_frost_nova' : id === 3 ? 'solar_shatter' : id === 2 ? 'tempest_strike' : 'moon_cleave', vol, pitch);
        } else {
          this.audio.play(name, vol, pitch);
        }
      },
    };
  }

  private computeMood(boss: MobView | null, cave: number): Mood {
    if (!this.ready) return 'none';
    const jk = getJukeboxState();
    if (jk.playbackMode === 'muted') return 'none';
    if (jk.playbackMode === 'pinned' && jk.pinnedTrackId) {
      const pinnedMood = JUKEBOX_TRACK_TO_MOOD[jk.pinnedTrackId];
      if (pinnedMood) return pinnedMood;
    }
    const domActive = this.domainShift.phase === 'cutscene' || this.domainShift.phase === 'active';
    const domId = domActive ? this.domainShift.domainId : 0;
    if (this.moonswordView.active) return (this.mswPhase >= 2 || domId === 1) ? 'boss_moonsword_p2' : 'boss_moonsword_p1';
    if (this.tempestView.active) return (this.tmpPhase >= 2 || domId === 2) ? 'boss_tempest_p2' : 'boss_tempest_p1';
    if (this.solarView.active) return (this.solPhase >= 2 || domId === 3) ? 'boss_solar_p2' : 'boss_solar_p1';
    if (this.frostView.active) return (this.frsPhase >= 2 || domId === 4) ? 'boss_frost_p2' : 'boss_frost_p1';
    if (this.voidView.active) return (this.vdbPhase >= 2 || domId === 5) ? 'boss_void_p2' : 'boss_void_p1';
    if (domId === 1) return 'boss_moonsword_p2';
    if (domId === 2) return 'boss_tempest_p2';
    if (domId === 3) return 'boss_solar_p2';
    if (domId === 4) return 'boss_frost_p2';
    if (domId === 5) return 'boss_void_p2';
    if (boss) {
      if (boss.def.key === 'b_harrier') return 'boss_harrier';
      if (boss.def.key === 'b_seraph') return 'boss_seraph';
      if (boss.def.key === 'b_abyssal') return 'boss_abyssal';
      if (boss.def.key === 'b_arbiter') return 'boss_arbiter';
      return 'boss';
    }
    if (this.trialActive) return 'crucible_trial';
    if (this.dim === 1) return 'biome_hollows';
    if (this.dim === 2) return 'biome_sky';
    if (
      this.dim === 0
      && !this.event.a
      && !this.eventSkyView.active
      && (this.player.y >= 106 || (this.player.y >= 92 && (this.skyShrineView.activeAstrolabeCount() > 0 || this.skyShrineView.activeUpdraftCount() > 0)))
    ) {
      return 'sky_citadel';
    }
    if (cave > 0.5) return 'cave';
    return isNight(this.clock) ? 'night' : 'day';
  }
}
