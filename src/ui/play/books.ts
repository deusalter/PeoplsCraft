// The journal and Known (lane B, docs/ui/WIRING.md 2.1, 3.1 to 3.3), drawn by the kit from the game's mirrors.
import { hasText, tx } from '../../core/text';
import { realmName } from '../../client/social';
import { bountyOf } from '../../data/bounties';
import { SUBJECT, SUBJECTS, type Subject, cxFlag } from '../../data/codex';
import { GREAT_REMAINS } from '../../data/harm';
import { ITEMS, item, itemName } from '../../data/items';
import { BOSSES, MOBS } from '../../data/mobs';
import { QUESTS } from '../../data/quests';
import { PF_AWAY } from '../../net/protocol';
import type { Node, Ui } from '../kit/node';
import type { Colour } from '../kit/palette';
import {
  AWAKENING_LIST_VISIBLE,
  AWAKENING_SPREADS,
  type AwakeningCompendiumView,
  type CompendiumBossTab,
  type CompendiumElement,
  type CompendiumElementFilter,
  awakeningRowCount,
} from '../kit/screens/books/awakening';
import {
  type AskedRowView,
  type AtlasSpreadView,
  type BestiaryView,
  type BountyRowView,
  type BuildPresetsSpreadView,
  type CrewMode,
  type CrewPageView,
  type CrucibleBriefingSpreadView,
  type EncounterGuideView,
  type ExpeditionsSpreadView,
  type ForgePlannerSpreadView,
  type GuideChapterView,
  type GuideMode,
  type InfusionGrimoireSpreadView,
  type JournalSection,
  type JournalView,
  type JukeboxPhotoView,
  type LoadoutSpreadView,
  type LoreCodexView,
  type MarketReliquarySpreadView,
  type MilestonesSpreadView,
  type RecipeCodexView,
  type SanctumSpreadView,
  type ShrinesPortalsSpreadView,
  type StandingMode,
  type TownBoardView,
  type TownRosterSpreadView,
  type VaultsWardsSpreadView,
  JUKEBOX_LIST_VISIBLE,
  LORE_LIST_VISIBLE,
  RELIQUARY_LIST_VISIBLE,
  journalScreen,
} from '../kit/screens/books/journal';
import { ATLAS_LIST_VISIBLE } from '../kit/screens/books/atlas';
import type { ArmorySpreadView } from '../kit/screens/books/armory';
import type { AtelierSpreadView } from '../kit/screens/books/atelier';
import type { HorizonSpreadView } from '../kit/screens/books/horizon';
import type { VanguardSpreadView } from '../kit/screens/books/vanguard';
import type { ZenithSpreadView } from '../kit/screens/books/zenith';
import type { DominionSpreadView } from '../kit/screens/books/dominion';
import type { FirmamentSpreadView } from '../kit/screens/books/firmament';
import type { BastionSpreadView } from '../kit/screens/books/bastion';
import type { WellspringSpreadView } from '../kit/screens/books/wellspring';
import type { ChronicleSpreadView } from '../kit/screens/books/chronicle';
import type { RequiemSpreadView } from '../kit/screens/books/requiem';
import type { SolsticeSpreadView } from '../kit/screens/books/solstice';
import type { VesperSpreadView } from '../kit/screens/books/vesper';
import type { AegisSpreadView } from '../kit/screens/books/aegis';
import type { BeaconSpreadView } from '../kit/screens/books/beacon';
import type { EclipseSpreadView } from '../kit/screens/books/eclipse';
import type { HalcyonSpreadView } from '../kit/screens/books/halcyon';
import type { SolariumSpreadView } from '../kit/screens/books/solarium';
import type { MeridianSpreadView } from '../kit/screens/books/meridian';
import type { AstrolabeSpreadView } from '../kit/screens/books/astrolabe';
import type { PrismariumSpreadView } from '../kit/screens/books/prismarium';
import type { ReliquariumSpreadView } from '../kit/screens/books/reliquarium';
import { MILESTONE_LIST_VISIBLE } from '../kit/screens/books/milestones';
import { TOWN_LIST_VISIBLE } from '../kit/screens/books/town';
import { BESTIARY_DROPS_VISIBLE, BESTIARY_LIST_VISIBLE } from '../kit/screens/books/bestiary';
import { ENCOUNTER_LIST_VISIBLE } from '../kit/screens/books/encounters';
import { RECIPE_LIST_VISIBLE } from '../kit/screens/books/recipes';
import { type KnownEntry, type KnownSection, type KnownView, knownScreen } from '../kit/screens/books/codex';
import { NONE_YET, carryLine } from '../models/asks';
import { ICONS as CODEX_ICONS } from '../kit/sample/codex-icons';
import { awakeningModel } from '../models/awakening';
import { type BestiaryFilter, bossBestiaryModel } from '../models/bossBestiary';
import {
  type BuildArchetypeId,
  buildPresetsModel,
  clearBuildPresetSlot,
  combatTelemetryModel,
  equipBuildPresetSlot,
  getBuildPresetsRev,
  getBuildPresetsState,
  getCombatTelemetryState,
  resetCombatTelemetryState,
  saveBuildPresetSlot,
} from '../models/buildPresets';
import { codexModel } from '../models/codex';
import {
  campShrinesModel,
  getCampArtsRev,
  getCampArtsState,
  orbitalArtsModel,
  selectOrbitalArt,
  setCampFilter,
  setOrbitalArtFilter,
  trackCampShrine,
} from '../models/campArtsGuide';
import {
  getChestsWardsRev,
  getChestsWardsState,
  pinWardBarrier,
  trackTreasureCache,
  treasureCachesModel,
  wardBarriersModel,
} from '../models/chestsWardsGuide';
import {
  crucibleBriefingModel,
  focusBriefingEvent,
  formatParSec,
  getCrucibleBriefingRev,
  getCrucibleBriefingState,
  selectCrucibleTier,
  toggleCrucibleMod,
  triggerBeginCrucibleTrial,
  worldEventsBriefingModel,
} from '../models/crucibleBriefing';
import { type EncounterCategory, encounterGuideModel } from '../models/encounterGuide';
import {
  type ForgePlannerSlotId,
  type ForgeTemperRank,
  forgePlannerModel,
  getForgePlannerRev,
  getForgePlannerState,
  masterySynergyModel,
  setForgePlannerRank,
  setForgePlannerSlot,
} from '../models/forgePlanner';
import {
  attuneEchoSummon,
  bindWeaponInfusion,
  echoResonanceModel,
  getInfusionEchoRev,
  getInfusionEchoState,
  weaponInfusionModel,
} from '../models/infusionEchoGuide';
import { journalModel } from '../models/journal';
import {
  type JukeboxRealm,
  type JukeboxTrackId,
  getJukeboxState,
  getPhotoModeState,
  getStudioRev,
  jukeboxModel,
  photoModeModel,
  setJukeboxPinnedTrack,
  setPhotoFov,
  setPhotoPreset,
  toggleJukeboxAutoMood,
  togglePhotoCleanFrame,
  togglePhotoFreeOrbit,
  togglePhotoPausedFrame,
} from '../models/jukeboxPhoto';
import { loadoutStatsModel } from '../models/loadoutStats';
import { type LoreCategory, loreCodexModel } from '../models/loreCodex';
import {
  type ReliquaryItemId,
  getMarketReliquaryRev,
  getMarketReliquaryState,
  pinReliquaryPedestal,
  reliquaryGalleryModel,
  selectMarketStall,
  selectReliquaryItem,
  setReliquaryCategory,
  townMarketModel,
  trackMarketStall,
} from '../models/marketReliquary';
import { type MilestoneGroup, milestonesModel } from '../models/milestones';
import {
  RECIPE_CATEGORIES,
  type RecipeCategory,
  getPinnedRecipeId,
  getPinnedRecipeRev,
  recipeCodexModel,
  togglePinnedRecipeId,
} from '../models/recipeCodex';
import {
  biomeRuinsCatalogModel,
  dungeonTrapsGuideModel,
  getRuinsHazardsRev,
  getRuinsHazardsState,
  pinTrapCounter,
  trackBiomeRuin,
} from '../models/ruinsHazardsGuide';
import {
  focusRealmPortal,
  getShrinePortalGuideRev,
  getShrinePortalGuideState,
  realmPortalsModel,
  shrineBlessingsModel,
  trackWayshrine,
} from '../models/shrinePortalGuide';
import { skillDeckModel } from '../models/skillDeck';
import { mainTree, skillsModel } from '../models/skills';
import { type TownRosterGroup, townRosterModel } from '../models/townRoster';
import { type TrophyFilter, trophyHallModel } from '../models/trophyHall';
import { type AtlasRealmGroup, waystoneTravelModel } from '../models/waystoneTravel';
import {
  arcTethersModel,
  getWorkshopsTethersRev,
  getWorkshopsTethersState,
  guildWorkshopsModel,
  selectArcTether,
  selectWorkshop,
  setTetherElementFilter,
  setWorkshopFilter,
} from '../models/workshopsTethersGuide';
import {
  bossTrophiesModel,
  getTrophiesArsenalRev,
  getTrophiesArsenalState,
  pinArsenalForm,
  selectBossTrophy,
  setArsenalElementFilter,
  setTrophyFilter,
  spiritArsenalModel,
} from '../models/trophiesArsenalGuide';
import {
  domainNovasModel,
  getBeaconsDomainsRev,
  getBeaconsDomainsState,
  selectDomainNova,
  selectWaybeacon,
  setNovaElementFilter,
  setWaybeaconFilter,
  waybeaconsModel,
} from '../models/beaconsDomainsGuide';
import {
  bladeWavesModel,
  getDocksWavesRev,
  getDocksWavesState,
  selectBladeWave,
  selectSkyDock,
  setSkyDockFilter,
  setWaveElementFilter,
  skyDocksModel,
} from '../models/docksWavesGuide';
import {
  celestialSummonsModel,
  citadelRelicsModel,
  getCitadelSummonsRev,
  getCitadelSummonsState,
  selectCelestialSummon,
  selectCitadelRelic,
  setCitadelRelicFilter,
  setSummonElementFilter,
} from '../models/citadelSummonsGuide';
import {
  getBridgesSigilsRev,
  getBridgesSigilsState,
  sanctuaryBridgesModel,
  selectSanctuaryBridge,
  selectSigilField,
  setBridgeFilter,
  setSigilElementFilter,
  sigilFieldsModel,
} from '../models/bridgesSigilsGuide';
import {
  astralObservatoriesModel,
  getObservatoriesMeteorsRev,
  getObservatoriesMeteorsState,
  meteorBarragesModel,
  selectAstralObservatory,
  selectMeteorBarrage,
  setMeteorElementFilter,
  setObservatoryFilter,
} from '../models/observatoriesMeteorsGuide';
import {
  citadelGatesModel,
  getGatesRiftsRev,
  getGatesRiftsState,
  riftTearsModel,
  selectCitadelGate,
  selectRiftTear,
  setGateFilter,
  setRiftElementFilter,
} from '../models/gatesRiftsGuide';
import {
  getFountainsBurstsRev,
  getFountainsBurstsState,
  parryBurstsModel,
  sanctuaryFountainsModel,
  selectParryBurst,
  selectSanctuaryFountain,
  setBurstElementFilter,
  setFountainFilter,
} from '../models/fountainsBurstsGuide';
import {
  astralChainsModel,
  clockTowersModel,
  getTowersChainsRev,
  getTowersChainsState,
  selectAstralChain,
  selectClockTower,
  setChainElementFilter,
  setTowerFilter,
} from '../models/towersChainsGuide';
import {
  executionBurstsModel,
  getMonumentsExecutionsRev,
  getMonumentsExecutionsState,
  selectExecutionBurst,
  selectWarMonument,
  setExecutionFilter,
  setMonumentFilter,
  warMonumentsModel,
} from '../models/monumentsExecutionsGuide';
import {
  getPavilionsPulsesRev,
  getPavilionsPulsesState,
  resonancePulsesModel,
  sanctuaryPavilionsModel,
  selectResonancePulse,
  selectSanctuaryPavilion,
  setPavilionFilter,
  setPulseFilter,
} from '../models/pavilionsPulsesGuide';
import {
  celestialSpiresModel,
  getSpiresSlashesRev,
  getSpiresSlashesState,
  phantomSlashesModel,
  selectCelestialSpire,
  selectPhantomSlash,
  setSlashFilter,
  setSpireFilter,
} from '../models/spiresSlashesGuide';
import {
  aegisDomesModel,
  getBraziersAegisRev,
  getBraziersAegisState,
  sanctuaryBraziersModel,
  selectAegisDome,
  selectSanctuaryBrazier,
  setBrazierFilter,
  setDomeFilter,
} from '../models/braziersAegisGuide';
import {
  getArchwaysVolleysRev,
  getArchwaysVolleysState,
  sanctuaryArchwaysModel,
  selectSanctuaryArchway,
  selectStarfallVolley,
  setArchwayFilter,
  setVolleyFilter,
  starfallVolleysModel,
} from '../models/archwaysVolleysGuide';
import {
  covenantObelisksModel,
  getObelisksPillarsRev,
  getObelisksPillarsState,
  novaPillarsModel,
  selectCovenantObelisk,
  selectNovaPillar,
  setObeliskFilter,
  setPillarFilter,
} from '../models/obelisksPillarsGuide';
import {
  celestialVortexesModel,
  getTreesVortexesRev,
  getTreesVortexesState,
  lanternTreesModel,
  selectCelestialVortex,
  selectLanternTree,
  setTreeFilter,
  setVortexFilter,
} from '../models/treesVortexesGuide';
import {
  cometFallsModel,
  getCairnsCometsRev,
  getCairnsCometsState,
  realmCairnsModel,
  selectCometFall,
  selectRealmCairn,
  setCairnFilter,
  setCometFilter,
} from '../models/cairnsCometsGuide';
import {
  celestialSundialsModel,
  getSundialsSealsRev,
  getSundialsSealsState,
  radiantSealsModel,
  selectCelestialSundial,
  selectRadiantSeal,
  setSealFilter,
  setSundialFilter,
} from '../models/sundialsSealsGuide';
import {
  getOrreriesHalosRev,
  getOrreriesHalosState,
  sanctuaryOrreriesModel,
  selectSanctuaryOrrery,
  selectSovereignHalo,
  setHaloFilter,
  setOrreryFilter,
  sovereignHalosModel,
} from '../models/orreriesHalosGuide';
import {
  getBeaconsBeamsRev,
  getBeaconsBeamsState,
  prismaticBeamsModel,
  sanctuaryBeaconsModel,
  selectPrismaticBeam,
  selectSanctuaryBeacon,
  setBeaconFilter,
  setBeamElementFilter,
} from '../models/beaconsBeamsGuide';
import {
  getReliquariesGlyphsRev,
  getReliquariesGlyphsState,
  glyphCascadesModel,
  sanctuaryReliquariesModel,
  selectGlyphCascade,
  selectSanctuaryReliquary,
  setGlyphElementFilter,
  setReliquaryFilter,
} from '../models/reliquariesGlyphsGuide';
import { TREE_ICON } from './skills';
import { tonesOf } from './pack';
import { sitsAgreed } from './shop';
import type { PlayGame } from './game';
import { type PlayWindow, sendClosed } from './host';

const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const BOUNTY_STATES = ['offered', 'active', 'ready', 'claimed'] as const;

/** "212 m east": how far and which way from the player, in the words the Guide's tracker uses for a way. */
function away(g: PlayGame, x: number, z: number): string {
  const dx = x - g.player.x, dz = z - g.player.z;
  const dir = tx('realm:dir.' + DIRS[((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8]);
  return tx('ui.books:m_away', { n: Math.round(Math.hypot(dx, dz)), direction: dir });
}

/** What the Guide's present step gives: the practice the host pays when it is met (src/sim/quests.ts). */
const givesOf = (i: number): number => 15 + (i + 1) * 6;

/** The Guide's place for the present step: "Vanahar Altar: 212 m east", or the realm it lies in. */
function whereOf(g: PlayGame, i: number): string | null {
  const q = QUESTS[i];
  if (!q.where) return null;
  const t = g.quests.tracker();
  if (!g.quests.target) return t.where || null;
  const name = SUBJECT.get('site:' + q.where)?.name;
  const how = away(g, g.quests.target[0] + 0.5, g.quests.target[1] + 0.5);
  return name ? tx('ui.books:where_named', { place: name, way: how }) : how;
}

function buildAwakeningView(g: PlayGame, bump: () => void): { view: AwakeningCompendiumView; act: number } {
  const m = awakeningModel(g.rpg, g.flags, g.inv, g.stats);
  const deck = skillDeckModel(g.rpg.progress.skills, g.rpg.progress.equipped, g.inv);
  const th = trophyHallModel(g.flags, kept.awkTrophyCat);
  const bonusParts: string[] = [];
  if (m.bonuses.hp > 0) bonusParts.push(tx('ui.books:awk_b_hp', { n: m.bonuses.hp }));
  if (m.bonuses.dmg > 0) bonusParts.push(tx('ui.books:awk_b_dmg', { n: Math.round(m.bonuses.dmg * 100) }));
  if (m.bonuses.crit > 0) bonusParts.push(tx('ui.books:awk_b_crit', { n: Math.round(m.bonuses.crit * 100) }));
  if (m.bonuses.atkSpeed > 0) bonusParts.push(tx('ui.books:awk_b_spd', { n: Math.round(m.bonuses.atkSpeed * 100) }));
  if (m.bonuses.resRate > 0) bonusParts.push(tx('ui.books:awk_b_res', { n: Math.round(m.bonuses.resRate * 100) }));
  if (m.bonuses.concertoRate > 0) bonusParts.push(tx('ui.books:awk_b_con', { n: Math.round(m.bonuses.concertoRate * 100) }));

  const eightDone = m.bosses.items.filter((b) => !b.isDomain && b.defeated).length;
  const domainDone = m.bosses.items.filter((b) => b.isDomain && b.defeated).length;

  const elemCounts: Partial<Record<CompendiumElement, { learned: number; total: number }>> = {};
  for (const gr of deck.groups) {
    elemCounts[gr.element] = { learned: gr.learnedCount, total: gr.total };
  }
  const activeGroup = kept.awkSkillEl === 'all' ? null : deck.groups.find((gr) => gr.element === kept.awkSkillEl) ?? null;
  const visibleSkills = activeGroup ? activeGroup.skills : deck.all;
  const learnedSummary = activeGroup
    ? tx('ui.books:deck_el_counts', { el: activeGroup.name, learned: activeGroup.learnedCount, unseen: activeGroup.undiscoveredCount })
    : tx('ui.books:deck_counts', { learned: deck.learnedCount, unseen: deck.undiscoveredCount });

  const view: AwakeningCompendiumView = {
    acts: m.acts.map((a) => ({
      title: a.title,
      tally: tx('ui.core:of', { n: a.doneCount, of: a.milestones.length }),
      done: a.doneCount,
      total: a.milestones.length,
      milestones: a.milestones.map((ms) => ({
        title: ms.title,
        state: ms.state,
        orderText: tx('ui.books:awk_step', { n: ms.order, of: m.totalMilestones }),
        guidance: ms.guidance,
        rewardText: ms.rewardLines.join(', '),
      })),
    })),
    bonusesText: bonusParts.join(', '),
    skills: {
      learned: deck.learnedCount,
      total: deck.total,
      elemFilter: kept.awkSkillEl,
      elemCounts,
      onFilter: (f) => {
        kept.awkSkillEl = f;
        kept.awkRow = 0;
        kept.awkScroll = 0;
        bump();
      },
      onEquip: (key) => {
        g.session?.send({ t: 'artCycle', dir: 1, key });
        bump();
      },
      onCycle: (dir) => {
        g.session?.send({ t: 'artCycle', dir });
        bump();
      },
      items: visibleSkills.map((s) => ({
        key: s.key,
        name: s.name,
        element: s.element,
        tierText: tx('ui.books:awk_tier', { n: s.tier }),
        costText: tx('ui.books:awk_cost', { n: s.cost }),
        cdText: tx('ui.books:awk_cd', { n: s.cd }),
        metaText: tx('ui.books:deck_meta', { tier: s.tier, cost: s.cost, cd: s.cd }),
        status: s.status === 'undiscovered' ? 'unlearned' : s.status,
        scrollName: s.scrollName,
        desc: s.desc,
        reactions: s.reactions.map((rx) => ({
          partner: rx.partner,
          partnerName: rx.partnerName,
          name: rx.name,
          line: tx('ui.books:deck_rxn_short', { partner: rx.partnerName, rxn: rx.name }),
        })),
      })),
    },
    reactions: {
      items: m.reactions.items.map((r) => ({ name: r.name, pair: r.pair, desc: r.desc })),
    },
    bosses: {
      defeated: m.bosses.defeatedCount,
      total: m.bosses.total,
      items: m.bosses.items.map((b) => ({
        name: b.name,
        realm: b.realm,
        defeated: b.defeated,
        unlockNote: b.unlockNote,
        isDomain: b.isDomain,
      })),
    },
    trophies: {
      activeTab: kept.awkBossTab,
      catFilter: kept.awkTrophyCat,
      unlocked: th.unlockedCount,
      total: th.total,
      storyUnlocked: th.storyUnlocked,
      storyTotal: th.storyTotal,
      domainUnlocked: th.domainUnlocked,
      domainTotal: th.domainTotal,
      tally: tx('ui.core:of', { n: th.unlockedCount, of: th.total }),
      countsLine: tx('ui.books:trp_counts', {
        s: th.storyUnlocked,
        st: th.storyTotal,
        d: th.domainUnlocked,
        dt: th.domainTotal,
      }),
      auraSummary: th.auraSummaryText,
      hasAuras: th.activeAuras.length > 0,
      items: th.items.map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        order: t.order,
        tier: t.tier,
        tierTag: tx('ui.books:trp_tier_tag', { n: t.tier }),
        kindLine: tx(t.category === 'domain' ? 'ui.books:trp_kind_domain' : 'ui.books:trp_kind_story', { n: t.tier }),
        archetype: t.archetype,
        archetypeLabel: t.archetypeLabel,
        accentColour: t.accentColour,
        coreColour: t.coreColour,
        unlocked: t.unlocked,
        auraLabel: t.auraLabel,
        auraBonusText: t.auraBonusText,
      })),
      onTab: (tab) => {
        kept.awkBossTab = tab;
        kept.awkRow = 0;
        kept.awkScroll = 0;
        bump();
      },
      onFilter: (f) => {
        kept.awkTrophyCat = f;
        kept.awkRow = 0;
        kept.awkScroll = 0;
        bump();
      },
    },
    words: {
      state: {
        done: tx('ui.books:awk_state.done'),
        now: tx('ui.books:awk_state.now'),
        next: tx('ui.books:awk_state.next'),
        later: tx('ui.books:awk_state.later'),
      },
      reward: tx('ui.books:awk_reward'),
      bonuses: tx('ui.books:awk_bonuses'),
      noBonuses: tx('ui.books:awk_no_bonuses'),
      totalLine: tx('ui.books:awk_total', { n: m.doneCount, of: m.totalMilestones }),
      nextLine: m.nextStep ? tx('ui.books:awk_next', { title: m.nextStep.title }) : tx('ui.books:awk_all_done'),
      skillsTitle: tx('ui.books:awk_skills'),
      skillsTally: tx('ui.core:of', { n: deck.learnedCount, of: deck.total }),
      elem: {
        ember: tx('ui.books:el.ember'),
        storm: tx('ui.books:el.storm'),
        rift: tx('ui.books:el.rift'),
        frost: tx('ui.books:el.frost'),
      },
      skStatus: {
        equipped: tx('ui.books:awk_sk_eq'),
        learned: tx('ui.books:awk_sk_ok'),
        pack: tx('ui.books:awk_sk_pack'),
        unlearned: tx('ui.books:deck_unseen'),
      },
      scrollLabel: tx('ui.books:awk_scroll'),
      skillHint: tx('ui.books:awk_sk_hint'),
      reactionsTitle: tx('ui.books:awk_rxns'),
      reactionsTally: String(m.reactions.items.length),
      rxnCountLine: tx('ui.books:awk_rxn_count', { n: m.reactions.count }),
      introCountLine: tx('ui.books:awk_intro_count', { n: m.reactions.intros }),
      effectLabel: tx('ui.books:awk_effect'),
      triggerLabel: tx('ui.books:awk_trigger'),
      triggerHow: tx('ui.books:awk_trigger_how'),
      bossesTitle: tx('ui.books:awk_bosses'),
      bossesTally: tx('ui.core:of', { n: m.bosses.defeatedCount, of: m.bosses.total }),
      eightKind: tx('ui.books:awk_eight_kind'),
      domainKind: tx('ui.books:awk_domain_kind'),
      defeated: tx('ui.books:awk_defeated'),
      remaining: tx('ui.books:awk_remaining'),
      unlocksLabel: tx('ui.books:awk_unlocks'),
      bossSummary: tx('ui.books:awk_boss_sum', { e: eightDone, d: domainDone }),
      moreAbove: tx('ui.books:more_above'),
      moreBelow: tx('ui.books:more_below'),
      allElem: tx('ui.books:deck_all'),
      learnedSummary,
      synergyLabel: tx('ui.books:deck_synergy'),
      equipLabel: tx('ui.books:deck_equip'),
      equippedLabel: tx('ui.books:deck_equipped'),
      cycleLabel: tx('ui.books:deck_cycle'),
      bossTabLabel: tx('ui.books:trp_tab_bosses'),
      trophyTabLabel: tx('ui.books:trp_tab_hall'),
      trophyTitle: tx('ui.books:trp_title'),
      trophyAll: tx('ui.books:trp_cat_all'),
      trophyStory: tx('ui.books:trp_cat_story'),
      trophyDomain: tx('ui.books:trp_cat_domain'),
      trophyUnlocked: tx('ui.books:trp_unlocked'),
      trophyLocked: tx('ui.books:trp_locked'),
      sanctuaryAurasLabel: tx('ui.books:trp_sanctuary'),
    },
  };
  return { view, act: m.act };
}

function buildTownView(g: PlayGame): TownBoardView {
  const t = g.rpg.town;
  const rank = Math.max(1, Math.min(5, Math.floor(t?.rank ?? 1)));
  const aura = Math.max(0, Math.min(5, Math.floor(t?.aura ?? 0)));
  const rankName = tx('ui.books:town_rank.' + rank);
  const bounties: BountyRowView[] = (t?.bounties ?? []).map(([id, stNum, prog, wireNeed]) => {
    const def = bountyOf(id);
    const state = BOUNTY_STATES[Math.max(0, Math.min(3, stNum))] ?? 'offered';
    const need = Math.max(1, wireNeed || def?.need || 1);
    const region = def ? tx('ui.books:bty_reg.' + def.region) : tx('ui.books:bty_reg.overworld');
    const tier = def?.tier ?? 1;
    const rwParts: string[] = [];
    if (def?.reward.coins) rwParts.push(tx('ui.books:pays', { pay: tx('ask.ui:pay', { n: def.reward.coins }) }));
    if (def?.reward.xp) rwParts.push(tx('ui.books:gives', { n: def.reward.xp }));
    if (def?.reward.items?.length) {
      const [k, n] = def.reward.items[0];
      if (ITEMS.has(k)) rwParts.push(n > 1 ? tx('ui.books:awk_item_n', { n, item: item(k).name }) : item(k).name);
    }
    return {
      id,
      title: def ? tx('ui.books:bty_t.' + def.id) : tx('ui.books:bty_fallback'),
      region,
      tier,
      tierLine: tx('ui.books:bty_tier', { region, tier }),
      state,
      stateText: tx('ui.books:bty_st.' + state),
      prog: Math.max(0, prog),
      need,
      progressText: tx('ui.books:bty_prog', { have: Math.min(Math.max(0, prog), need), need }),
      rewardText: rwParts.join(', '),
      objectiveText: def ? tx('ui.books:bty_o.' + def.id, { n: need }) : tx('ui.books:bty_fallback'),
    };
  });
  return {
    rank,
    rankName,
    rankLine: tx('ui.books:town_banner', { rank, name: rankName }),
    countsLine: tx('ui.books:town_counts', { h: t?.housed ?? 0, b: t?.bosses ?? 0, a: t?.acts ?? 1 }),
    auraLine: tx('ui.books:town_aura.' + aura),
    bounties,
    emptyText: tx('ui.books:bty_none'),
    acceptLabel: tx('ui.books:bty_accept'),
    claimLabel: tx('ui.books:bty_claim'),
    refreshLabel: tx('ui.books:bty_refresh'),
    rewardLabel: tx('ui.books:awk_reward'),
  };
}

function buildRecipesView(g: PlayGame, bump: () => void): RecipeCodexView {
  const m = recipeCodexModel(g.inv, { category: kept.rcpCat, onlyCraftable: kept.rcpOnlyReady });
  const counts = {} as Record<RecipeCategory, { total: number; craftable: number }>;
  for (const c of RECIPE_CATEGORIES) counts[c] = { total: 0, craftable: 0 };
  for (const cs of m.categories) counts[cs.id] = { total: cs.total, craftable: cs.craftable };

  const len = m.entries.length;
  kept.rcpRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.rcpRow)) : 0;
  const maxScroll = Math.max(0, len - RECIPE_LIST_VISIBLE);
  kept.rcpScroll = Math.max(0, Math.min(maxScroll, kept.rcpScroll));

  const sel = m.entries[kept.rcpRow];
  const ingLen = sel ? Math.min(5, sel.ingredients.length) : 0;
  let ingIdx = 0;
  if (sel && ingLen > 0) {
    if (kept.rcpIng >= 0 && kept.rcpIng < ingLen) {
      ingIdx = kept.rcpIng;
    } else {
      const miss = sel.ingredients.slice(0, ingLen).findIndex((ing) => !ing.enough);
      ingIdx = miss >= 0 ? miss : 0;
    }
  }
  const activeIng = sel?.ingredients[ingIdx];

  return {
    category: kept.rcpCat,
    onlyReady: kept.rcpOnlyReady,
    row: kept.rcpRow,
    scroll: kept.rcpScroll,
    ingIdx,
    counts,
    items: m.entries.map((e) => ({
      recipeIndex: e.recipeIndex,
      outKey: e.outKey,
      outName: e.outName,
      outCount: e.outCount,
      rarity: e.rarity,
      category: e.category,
      station: e.station,
      stationName: e.stationName,
      ingredients: e.ingredients.map((ing) => ({
        key: ing.key,
        name: ing.name,
        need: ing.need,
        have: ing.have,
        enough: ing.enough,
        source: ing.source,
      })),
      canCraft: e.canCraft,
    })),
    words: {
      title: tx('ui.books:rcp_title'),
      tasksTab: tx('ui.books:rcp_tab_tasks'),
      recipesTab: tx('ui.books:rcp_tab_recipes'),
      bestiaryTab: tx('ui.books:bst_tab'),
      readyFilter: tx('ui.books:rcp_ready_filter'),
      stationLabel: tx('ui.books:rcp_station'),
      readyTag: tx('ui.books:rcp_ready'),
      missingTag: tx('ui.books:rcp_missing'),
      ingredientsHead: tx('ui.books:rcp_ingredients'),
      packHead: tx('ui.books:rcp_pack'),
      sourceHead: tx('ui.books:rcp_source', { item: activeIng?.name ?? '' }),
      sourceFallback: tx('ui.books:rcp_source_none'),
      emptyReady: tx('ui.books:rcp_empty_ready'),
      moreAbove: tx('ui.books:more_above'),
      moreBelow: tx('ui.books:more_below'),
      pinLabel: tx('ui.books:rcp_pin'),
      unpinLabel: tx('ui.books:rcp_unpin'),
      cats: {
        weapons: tx('ui.books:rcp_cat.weapons'),
        hero_armor: tx('ui.books:rcp_cat.hero_armor'),
        wings_mobility: tx('ui.books:rcp_cat.wings_mobility'),
        flasks_alchemy: tx('ui.books:rcp_cat.flasks_alchemy'),
        relics_stations: tx('ui.books:rcp_cat.relics_stations'),
      },
      catShort: {
        weapons: tx('ui.books:rcp_short.weapons'),
        hero_armor: tx('ui.books:rcp_short.hero_armor'),
        wings_mobility: tx('ui.books:rcp_short.wings_mobility'),
        flasks_alchemy: tx('ui.books:rcp_short.flasks_alchemy'),
        relics_stations: tx('ui.books:rcp_short.relics_stations'),
      },
    },
    onCategory: (cat) => {
      kept.rcpCat = cat;
      kept.rcpRow = 0;
      kept.rcpScroll = 0;
      kept.rcpIng = -1;
      bump();
    },
    onToggleReady: () => {
      kept.rcpOnlyReady = !kept.rcpOnlyReady;
      kept.rcpRow = 0;
      kept.rcpScroll = 0;
      kept.rcpIng = -1;
      bump();
    },
    onRow: (i) => {
      kept.rcpRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.rcpRow < kept.rcpScroll) kept.rcpScroll = kept.rcpRow;
      else if (kept.rcpRow >= kept.rcpScroll + RECIPE_LIST_VISIBLE) kept.rcpScroll = kept.rcpRow - RECIPE_LIST_VISIBLE + 1;
      kept.rcpIng = -1;
      bump();
    },
    onScroll: (d) => {
      kept.rcpScroll = Math.max(0, Math.min(maxScroll, kept.rcpScroll + d));
      bump();
    },
    onIngredient: (i) => {
      kept.rcpIng = i;
      bump();
    },
    onTasksMode: () => {
      kept.guideMode = 'tasks';
      bump();
    },
    onBestiaryMode: () => {
      kept.guideMode = 'bestiary';
      bump();
    },
    pinnedRecipeId: getPinnedRecipeId(),
    onTogglePin: (outKey) => {
      togglePinnedRecipeId(outKey);
      bump();
    },
  };
}

function buildBestiaryView(g: PlayGame, bump: () => void): BestiaryView {
  const m = bossBestiaryModel(g.flags, g.rpg, g.inv, kept.bstFilter);
  const len = m.entries.length;
  kept.bstRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.bstRow)) : 0;
  const maxScroll = Math.max(0, len - BESTIARY_LIST_VISIBLE);
  kept.bstScroll = Math.max(0, Math.min(maxScroll, kept.bstScroll));

  const sel = m.entries[kept.bstRow];
  const dropLen = sel ? sel.drops.length : 0;
  kept.bstDrop = dropLen > 0 ? Math.max(0, Math.min(dropLen - 1, kept.bstDrop)) : 0;
  const maxDropScroll = Math.max(0, dropLen - BESTIARY_DROPS_VISIBLE);
  kept.bstDropScroll = Math.max(0, Math.min(maxDropScroll, kept.bstDropScroll));

  const defeatedTally = kept.bstFilter === 'story'
    ? `${m.counts.storyDefeated}/${m.counts.storyTotal}`
    : kept.bstFilter === 'domain'
      ? `${m.counts.domainDefeated}/${m.counts.domainTotal}`
      : kept.bstFilter === 'elders'
        ? `${m.counts.eldersDefeated}/${m.counts.eldersTotal}`
        : kept.bstFilter === 'undefeated'
          ? String(m.counts.undefeated)
          : `${m.counts.bossesDefeated + m.counts.eldersDefeated}/${m.counts.all}`;

  const filter = kept.bstFilter;
  return {
    filter,
    row: kept.bstRow,
    scroll: kept.bstScroll,
    dropIdx: kept.bstDrop,
    dropScroll: kept.bstDropScroll,
    items: m.entries.map((e) => {
      const realmKey = 'ui.books:bst_realm.' + e.realmKey;
      const sumKey = 'ui.books:bst_sum.' + e.id;
      return {
        id: e.id,
        name: e.name,
        category: e.category,
        tier: e.tier,
        tierTag: tx('ui.books:bst_tier', { n: e.tier }),
        realmLabel: hasText(realmKey) ? tx(realmKey) : e.realmLabel,
        summonHint: hasText(e.summonKey) ? tx(e.summonKey) : hasText(sumKey) ? tx(sumKey) : e.summonHint,
        traitLine: e.weaknessLabels.length
          ? tx('ui.books:bst_trait', { matter: e.matterLabel, weak: e.weaknessLabels.join(', ') })
          : tx('ui.books:bst_trait_plain', { matter: e.matterLabel }),
        auraLine: e.auraLabel,
        seen: e.seen,
        defeated: e.defeated,
        kills: e.kills,
        killsTag: e.kills > 0 ? tx('ui.books:bst_kills', { n: e.kills }) : '',
        iconKey: e.iconKey,
        drops: e.drops.map((d) => ({
          itemKey: d.itemKey,
          name: d.name,
          rarity: d.rarity,
          rateText: d.isTrophy ? tx('ui.books:bst_rate_trophy') : tx('ui.books:bst_rate_pct', { n: Math.round(d.chance * 100) }),
          isTrophy: d.isTrophy,
          owned: d.owned,
          ownedText: d.owned > 0 ? tx('ui.books:bst_owned', { n: d.owned }) : '0',
        })),
      };
    }),
    words: {
      title: tx('ui.books:bst_title'),
      tasksTab: tx('ui.books:rcp_tab_tasks'),
      recipesTab: tx('ui.books:rcp_tab_recipes'),
      bestiaryTab: tx('ui.books:bst_tab'),
      encountersTab: tx('ui.books:enc_tab'),
      filters: {
        all: tx('ui.books:bst_f.all'),
        story: tx('ui.books:bst_f.story'),
        domain: tx('ui.books:bst_f.domain'),
        elders: tx('ui.books:bst_f.elders'),
        undefeated: tx('ui.books:bst_f.undefeated'),
      },
      filterHead: {
        all: tx('ui.books:bst_head.all'),
        story: tx('ui.books:bst_head.story'),
        domain: tx('ui.books:bst_head.domain'),
        elders: tx('ui.books:bst_head.elders'),
        undefeated: tx('ui.books:bst_head.undefeated'),
      },
      defeatedTally,
      dropsHead: tx('ui.books:bst_drops'),
      ratePackHead: tx('ui.books:bst_rate_pack'),
      emptyFilter: tx('ui.books:bst_empty'),
      moreAbove: tx('ui.books:more_above'),
      moreBelow: tx('ui.books:more_below'),
      slainTag: tx('ui.books:bst_slain'),
      activeTag: tx('ui.books:bst_active'),
    },
    onFilter: (f) => {
      kept.bstFilter = f;
      kept.bstRow = 0;
      kept.bstScroll = 0;
      kept.bstDrop = 0;
      kept.bstDropScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.bstRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.bstRow < kept.bstScroll) kept.bstScroll = kept.bstRow;
      else if (kept.bstRow >= kept.bstScroll + BESTIARY_LIST_VISIBLE) kept.bstScroll = kept.bstRow - BESTIARY_LIST_VISIBLE + 1;
      kept.bstDrop = 0;
      kept.bstDropScroll = 0;
      bump();
    },
    onScroll: (d) => {
      kept.bstScroll = Math.max(0, Math.min(maxScroll, kept.bstScroll + d));
      bump();
    },
    onDrop: (i) => {
      kept.bstDrop = dropLen > 0 ? Math.max(0, Math.min(dropLen - 1, i)) : 0;
      if (kept.bstDrop < kept.bstDropScroll) kept.bstDropScroll = kept.bstDrop;
      else if (kept.bstDrop >= kept.bstDropScroll + BESTIARY_DROPS_VISIBLE) kept.bstDropScroll = kept.bstDrop - BESTIARY_DROPS_VISIBLE + 1;
      bump();
    },
    onDropScroll: (d) => {
      kept.bstDropScroll = Math.max(0, Math.min(maxDropScroll, kept.bstDropScroll + d));
      bump();
    },
    onTasksMode: () => {
      kept.guideMode = 'tasks';
      bump();
    },
    onRecipesMode: () => {
      kept.guideMode = 'recipes';
      bump();
    },
    onEncountersMode: () => {
      kept.guideMode = 'encounters';
      bump();
    },
  };
}

function buildEncounterGuideView(g: PlayGame, bump: () => void): EncounterGuideView {
  const evSky = (g as { eventSkyView?: { readonly active: boolean; readonly eventId: string } }).eventSkyView;
  const activeWorldEventId = evSky?.active ? evSky.eventId : null;
  const m = encounterGuideModel({
    flags: g.flags,
    rpg: g.rpg,
    dim: g.dim,
    playerLevel: g.stats.level,
    activeWorldEventId,
    activeCategory: kept.encCat,
  });
  const len = m.entries.length;
  kept.encRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.encRow)) : 0;
  const maxScroll = Math.max(0, len - ENCOUNTER_LIST_VISIBLE);
  kept.encScroll = Math.max(0, Math.min(maxScroll, kept.encScroll));

  const clearedTally = kept.encCat === 'all'
    ? `${m.counts.cleared}/${m.counts.all}`
    : `${m.entries.filter((e) => e.cleared).length}/${m.entries.length}`;

  const filter = kept.encCat;
  return {
    filter,
    row: kept.encRow,
    scroll: kept.encScroll,
    items: m.entries.map((e) => ({
      id: e.id,
      category: e.category,
      name: e.name,
      realmLabel: e.realmLabel,
      tier: e.tier,
      tierTag: e.tierTag,
      levelTag: tx('ui.books:enc_lv', { n: e.recommendedLevel }),
      recommendedLevel: e.recommendedLevel,
      triggerHint: e.triggerHint,
      rewardSummary: e.rewardSummary,
      tacticalTip: e.tacticalTip,
      discovered: e.discovered,
      cleared: e.cleared,
      clearCount: e.clearCount,
      bestGrade: e.bestGrade,
      gradeTag: e.bestGrade ? tx('ui.books:enc_grade', { g: e.bestGrade }) : null,
      activeNow: e.activeNow,
      statusTag: e.statusTag,
    })),
    words: {
      title: tx('ui.books:enc_title'),
      bestiaryTab: tx('ui.books:bst_tab'),
      tasksTab: tx('ui.books:rcp_tab_tasks'),
      worldTab: tx('ui.books:enc_tab'),
      crucibleTab: tx('ui.books:cr_tab'),
      filters: {
        all: tx('ui.books:enc_f.all'),
        events: tx('ui.books:enc_f.events'),
        dungeons: tx('ui.books:enc_f.dungeons'),
        trials: tx('ui.books:enc_f.trials'),
        realms: tx('ui.books:enc_f.realms'),
      },
      filterHead: {
        all: tx('ui.books:enc_head.all'),
        events: tx('ui.books:enc_head.events'),
        dungeons: tx('ui.books:enc_head.dungeons'),
        trials: tx('ui.books:enc_head.trials'),
        realms: tx('ui.books:enc_head.realms'),
      },
      clearedTally,
      triggerHead: tx('ui.books:enc_trigger_head'),
      rewardsHead: tx('ui.books:enc_rewards_head'),
      tipHead: tx('ui.books:enc_tip_head'),
      emptyFilter: tx('ui.books:enc_empty'),
      moreAbove: tx('ui.books:more_above'),
      moreBelow: tx('ui.books:more_below'),
    },
    onFilter: (f) => {
      kept.encCat = f;
      kept.encRow = 0;
      kept.encScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.encRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.encRow < kept.encScroll) kept.encScroll = kept.encRow;
      else if (kept.encRow >= kept.encScroll + ENCOUNTER_LIST_VISIBLE) kept.encScroll = kept.encRow - ENCOUNTER_LIST_VISIBLE + 1;
      bump();
    },
    onScroll: (d) => {
      kept.encScroll = Math.max(0, Math.min(maxScroll, kept.encScroll + d));
      bump();
    },
    onBestiaryMode: () => {
      kept.guideMode = 'bestiary';
      bump();
    },
    onTasksMode: () => {
      kept.guideMode = 'tasks';
      bump();
    },
    onCrucibleMode: () => {
      kept.guideMode = 'crucible';
      bump();
    },
  };
}

function buildCrucibleBriefingView(g: PlayGame, bump: () => void): CrucibleBriefingSpreadView {
  const st = getCrucibleBriefingState();
  const cm = crucibleBriefingModel({
    flags: g.flags,
    rpg: g.rpg as { readonly trials?: unknown },
    selectedTier: st.selectedTier,
    activeMods: st.activeMods,
    onSelectTier: (id) => {
      selectCrucibleTier(id);
      bump();
    },
    onToggleMod: (id) => {
      toggleCrucibleMod(id);
      bump();
    },
    onBeginTrial: () => {
      triggerBeginCrucibleTrial();
      bump();
    },
  });

  const evSky = (g as { eventSkyView?: { readonly active: boolean; readonly eventId: string } }).eventSkyView;
  const activeEventIds: string[] = [];
  if (evSky?.active && evSky.eventId) activeEventIds.push(evSky.eventId);
  if (g.event?.a) activeEventIds.push(g.event.a);

  const em = worldEventsBriefingModel({
    flags: g.flags,
    activeEventId: evSky?.active ? evSky.eventId : null,
    activeEventIds,
    trackedEventId: st.trackedEventId,
    onFocusEvent: (id) => {
      focusBriefingEvent(id);
      bump();
    },
  });

  const eventsTally = em.activeCount > 0
    ? tx('ui.books:cr_live_tally', { n: em.activeCount })
    : tx('ui.books:cr_ev_dormant');

  return {
    selectedTier: cm.selectedTier,
    tiers: cm.tiers.map((t) => ({
      id: t.id,
      roman: t.roman,
      name: tx('ui.books:cr_t.' + t.id),
      gpText: tx('ui.books:cr_gp', { n: t.recommendedPower }),
      bestGrade: t.bestGrade,
      gradeText: t.bestGrade ? tx('ui.books:cr_grade', { g: t.bestGrade }) : '--',
      cleared: t.clears > 0 || t.bestGrade !== null,
      accent: t.accent,
    })),
    mods: cm.mods.map((m) => ({
      id: m.id,
      name: tx('ui.books:cr_m.' + m.id),
      effect: tx('ui.books:cr_me.' + m.id),
      bonusText: m.multTag,
      active: m.active,
      accent: m.accent,
    })),
    parLine: cm.parLine,
    sParTag: tx('ui.books:cr_s_par', { t: formatParSec(cm.selected.parS) }),
    rewardMultiplier: cm.rewardMultiplier,
    multiplierText: cm.multiplierText,
    events: em.events.map((ev) => ({
      id: ev.id,
      name: tx('ui.books:cr_ev_n.' + ev.id),
      locus: tx('ui.books:cr_ev_l.' + ev.id),
      powerTag: ev.powerTag,
      dropsSummary: tx('ui.books:cr_ev_d.' + ev.id),
      active: ev.active,
      tracked: ev.tracked,
      accent: ev.accent,
    })),
    activeEventCount: em.activeCount,
    trackedEventId: em.trackedEventId,
    eventsTally,
    words: {
      tasksTab: tx('ui.books:rcp_tab_tasks'),
      bestiaryTab: tx('ui.books:bst_tab'),
      worldTab: tx('ui.books:enc_tab'),
      crucibleTab: tx('ui.books:cr_tab'),
      modsHead: tx('ui.books:cr_mods_head'),
      rewardLabel: tx('ui.books:cr_reward_label'),
      beginBtn: tx('ui.books:cr_begin'),
      eventsTitle: tx('ui.books:cr_events_title'),
      evLive: tx('ui.books:cr_ev_live'),
      evTracked: tx('ui.books:cr_ev_track'),
      evDormant: tx('ui.books:cr_ev_dormant'),
    },
    onTasksMode: () => {
      kept.guideMode = 'tasks';
      bump();
    },
    onBestiaryMode: () => {
      kept.guideMode = 'bestiary';
      bump();
    },
    onEncountersMode: () => {
      kept.guideMode = 'encounters';
      bump();
    },
    onSelectTier: (id) => {
      cm.onSelectTier(id);
    },
    onToggleMod: (id) => {
      cm.onToggleMod(id);
    },
    onBeginTrial: () => {
      cm.onBeginTrial(cm.selectedTier, cm.activeMods, cm.rewardMultiplier);
    },
    onFocusEvent: (id) => {
      em.onFocusEvent(id);
    },
  };
}

const TRIAL_ACCENTS: Readonly<Record<string, Colour>> = {
  meadow: 'growth',
  hollow: 'violet.lt',
  rift: 'cyan.lt',
  mythic: 'ember.lt',
  bossrush: 'rose.lt',
};

function formatFlaskTime(sec: number): string {
  if (sec <= 0) return '--';
  if (sec >= 60) return `${Math.floor(sec / 60)}m`;
  return `${Math.ceil(sec)}s`;
}

function fmtNum1(n: number): string {
  return n.toFixed(1).replace(/\.0$/, '');
}

function buildLoadoutView(g: PlayGame, bump: () => void): LoadoutSpreadView {
  const m = loadoutStatsModel(g.inv, g.stats, g.flags);
  const wpn = m.weapon
    ? (() => {
      const subParts: string[] = [];
      if (m.weapon.temperName) subParts.push(m.weapon.temperName);
      if (m.weapon.capstoneName) subParts.push(m.weapon.capstoneName);
      else if (m.weapon.elementName) subParts.push(m.weapon.elementName);
      return {
        key: m.weapon.key,
        name: m.weapon.name,
        temperTag: m.weapon.temperTag,
        temperLevel: m.weapon.temperLevel,
        subLine: subParts.join(', '),
      };
    })()
    : null;
  const armor = {
    iconKey: m.armor.iconKey,
    name: m.armor.setName ?? tx('ui.books:bld_no_arm'),
    countText: `${m.armor.pieces}/${m.armor.total}`,
    active: m.armor.active,
    bonusLine: m.armor.bonusText,
  };
  const wing = m.wing
    ? {
      key: m.wing.key,
      name: m.wing.name,
      tierTag: tx('ui.books:trp_tier_tag', { n: m.wing.tier }),
      subLine: m.wing.hover
        ? tx('ui.books:bld_wing_hover', { sec: fmtNum1(m.wing.flightSec), spd: fmtNum1(m.wing.airSpeedMul) })
        : tx('ui.books:bld_wing_sub', { sec: fmtNum1(m.wing.flightSec), spd: fmtNum1(m.wing.airSpeedMul) }),
    }
    : null;
  const relics = m.relics.slice(0, 5).map((r) => ({
    slot: r.slot,
    key: r.key,
    name: r.name,
    rarity: r.rarity,
  }));
  kept.bldRelic = relics.length ? Math.max(0, Math.min(relics.length - 1, kept.bldRelic)) : 0;

  const trialRows = m.trials.rows.map((tr) => ({
    key: tr.key,
    name: tr.name,
    bossRush: tr.bossRush,
    cleared: tr.cleared,
    grade: tr.gradeLetter,
    clearsText: tr.clears > 0 ? tx('ui.books:bld_clears', { n: tr.clears }) : '',
    accent: TRIAL_ACCENTS[tr.key] ?? 'ember',
  }));
  kept.bldTrial = trialRows.length ? Math.max(0, Math.min(trialRows.length - 1, kept.bldTrial)) : 0;

  return {
    weapon: wpn,
    armor,
    wing,
    relics,
    relicIdx: kept.bldRelic,
    onRelic: (i) => {
      if (i >= 0 && i < relics.length) {
        kept.bldRelic = i;
        bump();
      }
    },
    stats: {
      atk: String(m.stats.atk),
      def: String(m.stats.def),
      crit: `${m.stats.critPct}%`,
      spd: `${m.stats.spdPct}%`,
      res: `${m.stats.resPct > 0 ? '+' : ''}${m.stats.resPct}%`,
      hp: String(m.stats.maxHp),
      levelText: tx('ui.books:bld_lv', { n: m.stats.level }),
    },
    flasks: m.flasks.map((f) => ({
      key: f.key,
      tag: f.tag,
      name: f.name,
      accent: f.accent,
      active: f.active,
      timeText: f.active ? formatFlaskTime(f.remainingSec) : '--',
    })),
    flaskTally: `${m.activeFlaskCount}/${m.flasks.length}`,
    trophies: {
      count: m.trophyAuras.ownedCount,
      total: m.trophyAuras.total,
      tallyText: `${m.trophyAuras.ownedCount}/${m.trophyAuras.total}`,
      auraSummary: m.trophyAuras.cappedLines.join(', '),
      hasAuras: m.trophyAuras.hasAuras,
    },
    trials: {
      rows: trialRows,
      tallyText: `${m.trials.clearedCount}/${m.trials.total}`,
      selectedIdx: kept.bldTrial,
      onTrial: (i) => {
        kept.bldTrial = trialRows.length ? Math.max(0, Math.min(trialRows.length - 1, i)) : 0;
        bump();
      },
    },
    words: {
      title: tx('ui.books:bld_title'),
      crewTab: tx('ui.books:bld_tab_crew'),
      buildTab: tx('ui.books:bld_tab'),
      presetsTab: tx('ui.books:bp_tab'),
      milestonesTab: tx('ui.books:ms_tab'),
      noWeapon: tx('ui.books:bld_no_wpn'),
      noArmor: tx('ui.books:bld_no_arm'),
      noWing: tx('ui.books:bld_no_wing'),
      noRelics: tx('ui.books:bld_no_rel'),
      relicsHead: tx('ui.books:bld_relics'),
      statsHead: tx('ui.books:bld_stats'),
      flasksHead: tx('ui.books:bld_flasks'),
      trophiesHead: tx('ui.books:bld_trophies'),
      noTrophies: tx('ui.books:bld_no_trophies'),
      trialsHead: tx('ui.books:bld_trials'),
      atkLabel: tx('ui.books:bld_atk'),
      defLabel: tx('ui.books:bld_def'),
      critLabel: tx('ui.books:bld_crit'),
      spdLabel: tx('ui.books:bld_spd'),
      resLabel: tx('ui.books:bld_res'),
      hpLabel: tx('ui.books:bld_hp'),
      levelTag: tx('ui.books:bld_lv', { n: m.stats.level }),
    },
    onCrewMode: () => {
      kept.crewMode = 'crew';
      bump();
    },
    onPresetsMode: () => {
      kept.crewMode = 'presets';
      bump();
    },
    onMilestonesMode: () => {
      kept.crewMode = 'milestones';
      bump();
    },
  };
}

function buildPresetsSpreadView(g: PlayGame, bump: () => void): BuildPresetsSpreadView {
  const bpState = getBuildPresetsState();
  const telState = getCombatTelemetryState();
  let liveSnap: ReturnType<typeof buildPresetsModel>['liveSnapshot'] | null = null;
  const pm = buildPresetsModel({
    inv: g.inv,
    stats: g.stats,
    slots: bpState.slots,
    activeSlotId: bpState.activeSlotId,
    onSaveSlot: (id) => {
      if (liveSnap) saveBuildPresetSlot(id, liveSnap);
      kept.bpSlot = id;
      bump();
    },
    onEquipSlot: (id) => {
      equipBuildPresetSlot(id);
      kept.bpSlot = id;
      bump();
    },
    onClearSlot: (id) => {
      clearBuildPresetSlot(id);
      bump();
    },
  });
  liveSnap = pm.liveSnapshot;
  const tm = combatTelemetryModel(telState);
  const masteryText = tm.activeMastery
    ? tx('ui.books:bp_mastery', { name: tm.activeMastery })
    : tx('ui.books:bp_mastery', { name: tx('ui.books:bp_no_mastery') });

  return {
    slots: pm.slots.map((s) => ({
      id: s.id,
      name: s.name,
      roleTag: s.roleTag,
      accent: s.accent,
      saved: s.saved,
      active: s.active,
      gearPower: s.gearPower,
      gearPowerText: s.saved ? tx('ui.books:bp_gp', { n: s.gearPower }) : '--',
      synergyBadge: s.synergyBadge,
      summaryLine: s.summaryLine,
      detailLine: s.detailLine,
    })),
    selectedSlotId: kept.bpSlot,
    telemetry: {
      dpsText: tm.hasData ? fmtNum1(tm.rollingDps) : '--',
      peakHitText: tm.hasData ? String(Math.round(tm.peakHit)) : '--',
      parryLine: tx('ui.books:bp_parries', { n: tm.parries }),
      staggerLine: tx('ui.books:bp_staggers', { n: tm.staggerBreaks }),
      masteryLine: masteryText,
      hasData: tm.hasData,
      shares: tm.shares.map((sh) => ({
        channel: sh.channel,
        label: sh.label,
        shortLabel: sh.shortLabel,
        damage: sh.damage,
        pct: sh.pct,
        accent: sh.accent,
      })),
    },
    words: {
      crewTab: tx('ui.books:bld_tab_crew'),
      buildTab: tx('ui.books:bld_tab'),
      presetsTab: tx('ui.books:bp_tab'),
      milestonesTab: tx('ui.books:ms_tab'),
      forgeTab: tx('ui.books:fp_tab'),
      telemetryTitle: tx('ui.books:bp_telemetry_title'),
      saveBtn: tx('ui.books:bp_save'),
      equipBtn: tx('ui.books:bp_equip'),
      activeBtn: tx('ui.books:bp_active'),
      clearBtn: tx('ui.books:bp_clear'),
      resetBtn: tx('ui.books:bp_reset'),
      dpsLabel: tx('ui.books:bp_dps_label'),
      peakHitLabel: tx('ui.books:bp_peak_label'),
      sharesHead: tx('ui.books:bp_shares_head'),
    },
    onCrewMode: () => {
      kept.crewMode = 'crew';
      bump();
    },
    onBuildMode: () => {
      kept.crewMode = 'build';
      bump();
    },
    onMilestonesMode: () => {
      kept.crewMode = 'milestones';
      bump();
    },
    onForgeMode: () => {
      kept.crewMode = 'forge';
      bump();
    },
    onSelectSlot: (id) => {
      kept.bpSlot = id;
      bump();
    },
    onSaveSlot: (id) => {
      pm.onSaveSlot(id);
    },
    onEquipSlot: (id) => {
      pm.onEquipSlot(id);
    },
    onClearSlot: (id) => {
      pm.onClearSlot(id);
    },
    onResetTelemetry: () => {
      resetCombatTelemetryState();
      bump();
    },
  };
}

function buildForgePlannerView(g: PlayGame, bump: () => void): ForgePlannerSpreadView {
  const rev = getForgePlannerRev();
  if (kept.fpRev !== rev) {
    const st = getForgePlannerState();
    kept.fpSlot = st.selectedSlot;
    kept.fpRank = st.targetRank;
    kept.fpRev = rev;
  }

  const fm = forgePlannerModel({
    inv: g.inv,
    stats: g.stats,
    selectedSlot: kept.fpSlot,
    targetRank: kept.fpRank,
    onSelectSlot: (slot) => {
      kept.fpSlot = slot;
      setForgePlannerSlot(slot);
      kept.fpRev = getForgePlannerRev();
      bump();
    },
    onSelectRank: (rank) => {
      kept.fpRank = rank;
      setForgePlannerRank(rank);
      kept.fpRev = getForgePlannerRev();
      bump();
    },
  });

  const weaponSlot = fm.slots.find((s) => s.id === 'weapon');
  const sm = masterySynergyModel({
    inv: g.inv,
    weaponKey: weaponSlot?.equipped ? weaponSlot.itemKey : undefined,
  });

  const rankTransitionText = fm.currentRank === fm.targetRank
    ? `+${fm.targetRank}`
    : `+${fm.currentRank} -> +${fm.targetRank}`;

  return {
    selectedSlot: fm.selectedSlot,
    slots: fm.slots.map((s) => ({
      id: s.id,
      label: s.label,
      shortLabel: s.shortLabel,
      itemName: s.itemName,
      currentRank: s.currentRank,
      equipped: s.equipped,
      accent: s.accent,
    })),
    targetRank: fm.targetRank,
    rankLabel: fm.rankLabel,
    rankTransitionText,
    statBars: fm.statBars.map((b) => ({
      key: b.key,
      label: b.label,
      currentText: b.currentText,
      targetText: b.targetText,
      deltaText: b.deltaText,
      currentFrac: b.currentFrac,
      targetFrac: b.targetFrac,
      positive: b.deltaValue > 0,
      accent: b.accent,
    })),
    catalystMode: fm.catalystMode,
    catalysts: fm.catalysts.map((c) => ({
      itemKey: c.itemKey,
      name: c.name,
      countText: c.countText,
      met: c.met,
    })),
    allCatalystsMet: fm.allCatalystsMet,
    resonanceUnlocked: fm.resonanceUnlocked,
    ascendedUnlocked: fm.ascendedUnlocked,
    milestoneCallout: fm.milestoneCallout,
    synergy: {
      weaponClassLabel: sm.weaponClassLabel,
      weaponName: sm.weaponName,
      capstoneTag: tx('ui.books:fp_cap_tag', { perk: sm.capstoneName }),
      tallyText: sm.tallyText,
      ownedCount: sm.ownedCount,
      totalCount: sm.totalCount,
      summary: sm.synergySummary,
      pairings: sm.pairings.map((p) => ({
        id: p.id,
        role: p.role,
        roleLabel: p.roleLabel,
        itemName: p.itemName,
        reason: p.reason,
        owned: p.owned,
        statusLabel: p.statusLabel,
        accent: p.accent,
      })),
    },
    words: {
      crewTab: tx('ui.books:bld_tab_crew'),
      buildTab: tx('ui.books:bld_tab'),
      presetsTab: tx('ui.books:bp_tab'),
      forgeTab: tx('ui.books:fp_tab'),
      synergyTitle: tx('ui.books:fp_synergy_title'),
      catalystsHead: tx('ui.books:fp_cat_head'),
      readyTag: tx('ui.books:fp_cat_ready'),
      needTag: tx('ui.books:fp_cat_need'),
      equippedTag: tx('ui.books:fp_equipped'),
      previewTag: tx('ui.books:fp_preview'),
      baseNote: tx('ui.books:fp_cat_base'),
      reachedNote: tx('ui.books:fp_cat_done'),
    },
    onCrewMode: () => {
      kept.crewMode = 'crew';
      bump();
    },
    onBuildMode: () => {
      kept.crewMode = 'build';
      bump();
    },
    onPresetsMode: () => {
      kept.crewMode = 'presets';
      bump();
    },
    onSelectSlot: (slot) => {
      fm.onSelectSlot(slot);
    },
    onSelectRank: (rank) => {
      fm.onSelectRank(rank);
    },
  };
}

function buildMilestonesView(g: PlayGame, bump: () => void): MilestonesSpreadView {
  const m = milestonesModel({
    flags: g.flags,
    inv: g.inv,
    rpg: g.rpg,
    playerLevel: g.stats.level,
    dim: g.dim,
    hasBed: Boolean((g as { spawn?: unknown }).spawn),
    activeGroup: kept.msGroup,
  });
  const len = m.entries.length;
  kept.msRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.msRow)) : 0;
  const maxScroll = Math.max(0, len - MILESTONE_LIST_VISIBLE);
  kept.msScroll = Math.max(0, Math.min(maxScroll, kept.msScroll));

  return {
    activeGroup: m.activeGroup,
    rows: m.entries.map((e) => ({
      id: e.id,
      category: e.category,
      categoryLabel: tx('ui.books:ms_g.' + e.category),
      title: e.title,
      description: e.description,
      tip: e.tip,
      current: e.cur,
      target: e.max,
      frac: e.frac,
      done: e.done,
      progressText: e.done ? tx('ui.books:ms_done_tag') : e.progressText,
      steps: e.steps.map((st) => ({ label: st.label, done: st.done })),
    })),
    rowIdx: kept.msRow,
    scroll: kept.msScroll,
    tallyText: tx('ui.books:ms_tally', { done: m.completed, total: m.total, pct: m.completionPct }),
    completionPct: m.completionPct,
    medal: m.medal,
    medalLabel: m.medalLabel,
    nextTitle: m.nextRecommended ? m.nextRecommended.title : tx('ui.books:ms_all_done'),
    nextProgress: m.nextRecommended ? m.nextRecommended.progressText : '',
    allDone: m.nextRecommended === null,
    words: {
      title: tx('ui.books:ms_title'),
      crewTab: tx('ui.books:bld_tab_crew'),
      buildTab: tx('ui.books:bld_tab'),
      milestonesTab: tx('ui.books:ms_tab'),
      loreTab: tx('ui.books:lr_tab'),
      groupLabels: {
        all: tx('ui.books:ms_g.all'),
        explorer: tx('ui.books:ms_g.explorer'),
        artisan: tx('ui.books:ms_g.artisan'),
        slayer: tx('ui.books:ms_g.slayer'),
        ascendant: tx('ui.books:ms_g.ascendant'),
      },
      reqHead: tx('ui.books:ms_req_head'),
      nextHead: tx('ui.books:ms_next_head'),
      allDoneText: tx('ui.books:ms_all_done'),
      emptyText: tx('ui.books:ms_all_done'),
    },
    onCrewMode: () => {
      kept.crewMode = 'crew';
      bump();
    },
    onBuildMode: () => {
      kept.crewMode = 'build';
      bump();
    },
    onLoreMode: () => {
      kept.crewMode = 'lore';
      bump();
    },
    onGroup: (grp) => {
      kept.msGroup = grp;
      kept.msRow = 0;
      kept.msScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.msRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.msRow < kept.msScroll) kept.msScroll = kept.msRow;
      else if (kept.msRow >= kept.msScroll + MILESTONE_LIST_VISIBLE) kept.msScroll = kept.msRow - MILESTONE_LIST_VISIBLE + 1;
      bump();
    },
    onScroll: (d) => {
      kept.msScroll = Math.max(0, Math.min(maxScroll, kept.msScroll + d));
      bump();
    },
  };
}

function buildLoreCodexView(g: PlayGame, bump: () => void): LoreCodexView {
  const m = loreCodexModel({
    flags: g.flags,
    rpg: g.rpg,
    inv: g.inv,
    dim: g.dim,
    playerLevel: g.stats.level,
    activeCategory: kept.loreCat,
  });
  const len = m.entries.length;
  kept.loreRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.loreRow)) : 0;
  const maxScroll = Math.max(0, len - LORE_LIST_VISIBLE);
  kept.loreScroll = Math.max(0, Math.min(maxScroll, kept.loreScroll));

  return {
    activeCategory: m.activeCategory,
    entries: m.entries.map((e) => ({
      id: e.id,
      category: e.category,
      title: e.title,
      veiledTitle: e.veiledTitle,
      subtitle: e.subtitle,
      discovered: e.discovered,
      loreStepCount: e.loreStepCount,
      loreStepTotal: e.loreStepTotal,
      stepTag: e.discovered ? `${e.loreStepCount}/${e.loreStepTotal}` : '?',
      bodyText: e.bodyText,
      veiledHint: e.veiledHint,
      footerTag: e.footerTag,
    })),
    rowIdx: kept.loreRow,
    scroll: kept.loreScroll,
    discoveryTally: tx('ui.books:lr_discovery_tally', { n: m.counts.discovered, of: m.counts.total }),
    completionPct: m.completionPct,
    masteryRank: m.ledger.masteryRank,
    masteryRankLabel: m.ledger.masteryRankLabel,
    masteryScorePct: m.ledger.masteryScorePct,
    masteryScoreText: `${m.ledger.masteryScorePct}%`,
    bossSummaryLine: tx('ui.books:lr_boss_sum', { s: m.ledger.storyBossesDefeated, d: m.ledger.domainBossesDefeated }),
    worldSummaryLine: tx('ui.books:lr_world_sum', { h: m.ledger.townsfolkHoused, w: m.ledger.waystonesAttuned }),
    gearSummaryLine: tx('ui.books:lr_gear_sum', { t: m.ledger.trialsCleared, m: m.ledger.highestTemper }),
    ledgerRows: m.ledger.rows,
    words: {
      title: tx('ui.books:lr_tab'),
      crewTab: tx('ui.books:bld_tab_crew'),
      buildTab: tx('ui.books:bld_tab'),
      milestonesTab: tx('ui.books:ms_tab'),
      loreTab: tx('ui.books:lr_tab'),
      catLabels: {
        sites: tx('ui.books:lr_cat.sites'),
        eight: tx('ui.books:lr_cat.eight'),
        realms: tx('ui.books:lr_cat.realms'),
        ledger: tx('ui.books:lr_cat.ledger'),
      },
      ledgerTitle: tx('ui.books:lr_ledger_title'),
      discoveredTag: tx('ui.books:lr_discovered'),
      veiledTag: tx('ui.books:lr_veiled'),
      masteryHead: tx('ui.books:lr_mastery_head'),
      stepsHead: tx('ui.books:lr_steps_head'),
      emptyText: tx('ui.books:lr_empty'),
    },
    onCrewMode: () => {
      kept.crewMode = 'crew';
      bump();
    },
    onBuildMode: () => {
      kept.crewMode = 'build';
      bump();
    },
    onMilestonesMode: () => {
      kept.crewMode = 'milestones';
      bump();
    },
    onCategory: (cat) => {
      kept.loreCat = cat;
      kept.loreRow = 0;
      kept.loreScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.loreRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.loreRow < kept.loreScroll) kept.loreScroll = kept.loreRow;
      else if (kept.loreRow >= kept.loreScroll + LORE_LIST_VISIBLE) kept.loreScroll = kept.loreRow - LORE_LIST_VISIBLE + 1;
      bump();
    },
    onScroll: (d) => {
      kept.loreScroll = Math.max(0, Math.min(maxScroll, kept.loreScroll + d));
      bump();
    },
  };
}

function buildAtlasView(g: PlayGame, bump: () => void): AtlasSpreadView {
  const m = waystoneTravelModel({
    dim: g.dim,
    flags: g.flags,
    rpg: g.rpg,
    playerLevel: g.stats.level,
    waystoneCharges: g.inv.count('waystone_charge'),
    recallStones: g.inv.count('recall_stone'),
    activeGroup: kept.atlGroup,
  });
  const len = m.entries.length;
  kept.atlRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.atlRow)) : 0;
  const maxScroll = Math.max(0, len - ATLAS_LIST_VISIBLE);
  kept.atlScroll = Math.max(0, Math.min(maxScroll, kept.atlScroll));

  return {
    activeGroup: m.activeGroup,
    rows: m.entries.map((d) => ({
      id: d.id,
      name: d.name,
      realmLabel: d.realmLabel,
      summary: d.summary,
      powerLabel: d.powerLabel,
      tier: d.tier,
      bossName: d.bossName,
      bossDefeated: d.bossDefeated,
      discovered: d.discovered,
      unlocked: d.unlocked,
      activeRealm: d.activeRealm,
      waystoneLinked: d.waystoneLinked,
      travelReady: d.travelReady,
    })),
    rowIdx: kept.atlRow,
    scroll: kept.atlScroll,
    tallyText: tx('ui.books:atl_tally', {
      open: m.counts.unlocked,
      total: m.counts.all,
      def: m.counts.bossesDefeated,
      bosses: m.counts.bossesTotal,
    }),
    chargesText: tx('ui.books:atl_charges', {
      ws: m.waystoneCharges,
      free: m.freeCharges,
      rec: m.recallStones,
    }),
    words: {
      title: tx('ui.books:atl_title'),
      standingTab: tx('ui.books:atl_tab_standing'),
      townTab: tx('ui.books:twn_tab'),
      atlasTab: tx('ui.books:atl_tab'),
      studioTab: tx('ui.books:jk_tab'),
      shrinesTab: tx('ui.books:sh_tab'),
      reliquaryTab: tx('ui.books:mr_tab'),
      grimoireTab: tx('ui.books:gr_tab'),
      expeditionsTab: tx('ui.books:ex_tab'),
      vaultsTab: tx('ui.books:vt_tab'),
      sanctumTab: tx('ui.books:sn_tab'),
      atelierTab: tx('ui.books:at_tab'),
      armoryTab: tx('ui.books:ar_tab'),
      horizonTab: tx('ui.books:hz_tab'),
      vanguardTab: tx('ui.books:vg_tab'),
      zenithTab: tx('ui.books:zn_tab'),
      dominionTab: tx('ui.books:dm_tab'),
      firmamentTab: tx('ui.books:fm_tab'),
      bastionTab: tx('ui.books:bs_tab'),
      wellspringTab: tx('ui.books:ws_tab'),
      chronicleTab: tx('ui.books:ch_tab'),
      requiemTab: tx('ui.books:rq_tab'),
      solsticeTab: tx('ui.books:sl_tab'),
      vesperTab: tx('ui.books:vs_tab'),
      aegisTab: tx('ui.books:ag_tab'),
      beaconTab: tx('ui.books:bc_tab'),
      eclipseTab: tx('ui.books:ec_tab'),
      halcyonTab: tx('ui.books:hl_tab'),
      solariumTab: tx('ui.books:sr_tab'),
      meridianTab: tx('ui.books:md_tab'),
      astrolabeTab: tx('ui.books:as_tab'),
      prismariumTab: tx('ui.books:pm_tab'),
      reliquariumTab: tx('ui.books:rg_tab'),
      groupLabels: {
        all: tx('ui.books:atl_g.all'),
        overworld: tx('ui.books:atl_g.overworld'),
        dungeons: tx('ui.books:atl_g.dungeons'),
        hollow: tx('ui.books:atl_g.hollow'),
        islands: tx('ui.books:atl_g.islands'),
        domains: tx('ui.books:atl_g.domains'),
      },
      hereTag: tx('ui.books:atl_here'),
      unlockedTag: tx('ui.books:atl_unlocked'),
      lockedTag: tx('ui.books:atl_locked'),
      linkedTag: tx('ui.books:atl_linked'),
      bossSlainTag: tx('ui.books:atl_boss_slain'),
      bossLiveTag: tx('ui.books:atl_boss_live'),
      travelBtn: tx('ui.books:atl_travel'),
      travelLocked: tx('ui.books:atl_travel_locked'),
      emptyText: tx('ui.books:atl_empty'),
    },
    onStandingMode: () => {
      kept.standingMode = 'standing';
      bump();
    },
    onTownMode: () => {
      kept.standingMode = 'town';
      bump();
    },
    onStudioMode: () => {
      kept.standingMode = 'studio';
      bump();
    },
    onShrinesMode: () => {
      kept.standingMode = 'shrines';
      bump();
    },
    onReliquaryMode: () => {
      kept.standingMode = 'reliquary';
      bump();
    },
    onGrimoireMode: () => {
      kept.standingMode = 'grimoire';
      bump();
    },
    onExpeditionsMode: () => {
      kept.standingMode = 'expeditions';
      bump();
    },
    onVaultsMode: () => {
      kept.standingMode = 'vaults';
      bump();
    },
    onSanctumMode: () => {
      kept.standingMode = 'sanctum';
      bump();
    },
    onAtelierMode: () => {
      kept.standingMode = 'atelier';
      bump();
    },
    onArmoryMode: () => {
      kept.standingMode = 'armory';
      bump();
    },
    onHorizonMode: () => {
      kept.standingMode = 'horizon';
      bump();
    },
    onVanguardMode: () => {
      kept.standingMode = 'vanguard';
      bump();
    },
    onZenithMode: () => {
      kept.standingMode = 'zenith';
      bump();
    },
    onDominionMode: () => {
      kept.standingMode = 'dominion';
      bump();
    },
    onFirmamentMode: () => {
      kept.standingMode = 'firmament';
      bump();
    },
    onBastionMode: () => {
      kept.standingMode = 'bastion';
      bump();
    },
    onWellspringMode: () => {
      kept.standingMode = 'wellspring';
      bump();
    },
    onChronicleMode: () => {
      kept.standingMode = 'chronicle';
      bump();
    },
    onRequiemMode: () => {
      kept.standingMode = 'requiem';
      bump();
    },
    onSolsticeMode: () => {
      kept.standingMode = 'solstice';
      bump();
    },
    onVesperMode: () => {
      kept.standingMode = 'vesper';
      bump();
    },
    onAegisMode: () => {
      kept.standingMode = 'aegis';
      bump();
    },
    onBeaconMode: () => {
      kept.standingMode = 'beacon';
      bump();
    },
    onEclipseMode: () => {
      kept.standingMode = 'eclipse';
      bump();
    },
    onHalcyonMode: () => {
      kept.standingMode = 'halcyon';
      bump();
    },
    onSolariumMode: () => {
      kept.standingMode = 'solarium';
      bump();
    },
    onMeridianMode: () => {
      kept.standingMode = 'meridian';
      bump();
    },
    onAstrolabeMode: () => {
      kept.standingMode = 'astrolabe';
      bump();
    },
    onPrismariumMode: () => {
      kept.standingMode = 'prismarium';
      bump();
    },
    onReliquariumMode: () => {
      kept.standingMode = 'reliquarium';
      bump();
    },
    onGroup: (grp) => {
      kept.atlGroup = grp;
      kept.atlRow = 0;
      kept.atlScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.atlRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.atlRow < kept.atlScroll) kept.atlScroll = kept.atlRow;
      else if (kept.atlRow >= kept.atlScroll + ATLAS_LIST_VISIBLE) kept.atlScroll = kept.atlRow - ATLAS_LIST_VISIBLE + 1;
      bump();
    },
    onScroll: (d) => {
      kept.atlScroll = Math.max(0, Math.min(maxScroll, kept.atlScroll + d));
      bump();
    },
    onTravel: (destId) => {
      const dest = m.all.find((d) => d.id === destId);
      if (!dest || !dest.travelReady) return;
      if (dest.id === 'hearth_sanctuary') {
        if (dest.coords) {
          g.session?.send({
            t: 'travel',
            to: {
              kind: 'town',
              dim: dest.dim,
              x: Math.round(dest.coords[0]),
              y: Math.round(dest.coords[1]),
              z: Math.round(dest.coords[2]),
            },
          });
        } else {
          g.session?.send({ t: 'travel', to: { kind: 'home' } });
        }
      } else if (dest.coords) {
        g.session?.send({
          t: 'travel',
          to: {
            kind: 'waystone',
            dim: dest.dim,
            x: Math.round(dest.coords[0]),
            y: Math.round(dest.coords[1]),
            z: Math.round(dest.coords[2]),
          },
        });
      } else {
        g.session?.send({ t: 'travel' });
      }
      bump();
    },
  };
}

function buildTownRosterView(g: PlayGame, bump: () => void): TownRosterSpreadView {
  const m = townRosterModel({
    flags: g.flags,
    rpg: g.rpg,
    coins: g.inv.coins,
    activeGroup: kept.twnGroup,
  });
  const len = m.entries.length;
  kept.twnRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.twnRow)) : 0;
  const maxScroll = Math.max(0, len - TOWN_LIST_VISIBLE);
  kept.twnScroll = Math.max(0, Math.min(maxScroll, kept.twnScroll));

  return {
    activeGroup: m.activeGroup,
    rows: m.entries.map((e) => ({
      key: e.key,
      name: e.name,
      specialty: e.specialty,
      housed: e.housed,
      readyToArrive: e.statusKind === 'ready',
      statusLabel: e.statusLabel,
      standingShort: e.standingText,
      standingText: e.standingText,
      comfortLabel: e.comfortLabel,
      bedTierLabel: e.bedTierLabel,
      perkLine: e.perkLine,
      arrivalHint: e.arrivalHint,
      stockHead: tx('ui.books:twn_stock_head', { open: e.stockUnlocked, total: e.stockTotal }),
      stock: e.stockPreview.map((s) => ({
        itemKey: s.itemKey,
        name: s.name,
        priceLabel: tx(s.currency === 'ash_token' ? 'ui.books:twn_price_ash' : 'ui.books:twn_price_lees', { n: s.price }),
        unlocked: s.unlocked,
      })),
    })),
    rowIdx: kept.twnRow,
    scroll: kept.twnScroll,
    rankLine: tx('ui.books:twn_rank_head', { r: m.rank, name: m.rankName }),
    housedLine: tx('ui.books:twn_housed_of', { h: m.housedCount, t: m.totalFolk }),
    housedCount: m.housedCount,
    prosperityFrac: m.prosperityFrac,
    isMaxRank: m.nextRank === null,
    nextRankLine: m.nextRank ? m.nextRank.requirementText : tx('ui.books:twn_max_rank'),
    auraLine: m.auraSummary,
    auraActive: m.auraActive,
    words: {
      title: tx('ui.books:twn_title'),
      standingTab: tx('ui.books:atl_tab_standing'),
      townTab: tx('ui.books:twn_tab'),
      atlasTab: tx('ui.books:atl_tab'),
      studioTab: tx('ui.books:jk_tab'),
      groupLabels: {
        all: tx('ui.books:twn_g.all'),
        housed: tx('ui.books:twn_g.housed'),
        seeking: tx('ui.books:twn_g.seeking'),
      },
      emptyText: tx('ui.books:twn_empty'),
    },
    onStandingMode: () => {
      kept.standingMode = 'standing';
      bump();
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onStudioMode: () => {
      kept.standingMode = 'studio';
      bump();
    },
    onGroup: (grp) => {
      kept.twnGroup = grp;
      kept.twnRow = 0;
      kept.twnScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.twnRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.twnRow < kept.twnScroll) kept.twnScroll = kept.twnRow;
      else if (kept.twnRow >= kept.twnScroll + TOWN_LIST_VISIBLE) kept.twnScroll = kept.twnRow - TOWN_LIST_VISIBLE + 1;
      bump();
    },
    onScroll: (d) => {
      kept.twnScroll = Math.max(0, Math.min(maxScroll, kept.twnScroll + d));
      bump();
    },
  };
}

function buildJukeboxPhotoView(g: PlayGame, bump: () => void): JukeboxPhotoView {
  const jkState = getJukeboxState();
  const pmState = getPhotoModeState();
  const ambientTrack: JukeboxTrackId = g.dim === 1 ? 'hollow' : g.dim === 2 ? 'islands' : 'overworld';
  const jm = jukeboxModel({
    flags: g.flags,
    dim: g.dim,
    activeRealm: kept.jkRealm,
    activeTrackId: ambientTrack,
    pinnedTrackId: jkState.pinnedTrackId,
    playbackMode: jkState.playbackMode,
    onSelectTrack: (id) => {
      setJukeboxPinnedTrack(id);
      bump();
    },
    onToggleAutoMood: () => {
      toggleJukeboxAutoMood();
      bump();
    },
  });
  const pm = photoModeModel({
    preset: pmState.preset,
    fov: pmState.fov,
    cleanFrame: pmState.cleanFrame,
    freeOrbit: pmState.freeOrbit,
    pausedFrame: pmState.pausedFrame,
  });

  const len = jm.tracks.length;
  kept.jkRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.jkRow)) : 0;
  const maxScroll = Math.max(0, len - JUKEBOX_LIST_VISIBLE);
  kept.jkScroll = Math.max(0, Math.min(maxScroll, kept.jkScroll));

  return {
    activeRealm: jm.activeRealm,
    rows: jm.tracks.map((t) => ({
      id: t.id,
      realm: t.realm,
      title: t.title,
      bpm: t.bpm,
      bpmLabel: tx('ui.books:jk_bpm', { n: t.bpm }),
      scale: t.scale,
      metaLine: tx('ui.books:jk_meta', { bpm: t.bpm, scale: t.scale }),
      energy: t.energy,
      unlocked: t.unlocked,
      playing: t.playing,
      pinned: t.pinned,
      statusLabel: !t.unlocked
        ? tx('ui.books:jk_st.locked')
        : t.playing
          ? tx('ui.books:jk_st.playing')
          : t.pinned
            ? tx('ui.books:jk_st.pinned')
            : tx('ui.books:jk_st.unlocked'),
    })),
    rowIdx: kept.jkRow,
    scroll: kept.jkScroll,
    unlockedTally: `${jm.counts.unlocked}/${jm.counts.total}`,
    playbackMode: jm.playbackMode,
    playbackModeLabel: tx('ui.books:jk_mode.' + jm.playbackMode),
    presets: pm.presets.map((p) => ({
      id: p.id,
      label: p.label,
      shortLabel: p.shortLabel,
      active: p.active,
    })),
    fov: pm.fov,
    fovLabel: pm.fovLabel,
    cleanFrame: pm.cleanFrame,
    hudLabel: pm.hudLabel,
    freeOrbit: pm.freeOrbit,
    pausedFrame: pm.pausedFrame,
    words: {
      standingTab: tx('ui.books:atl_tab_standing'),
      townTab: tx('ui.books:twn_tab'),
      atlasTab: tx('ui.books:atl_tab'),
      studioTab: tx('ui.books:jk_tab'),
      studioTitle: tx('ui.books:jk_studio_title'),
      realmTabs: {
        sanctuary: tx('ui.books:jk_cat.sanctuary'),
        wilds: tx('ui.books:jk_cat.wilds'),
        trials: tx('ui.books:jk_cat.trials'),
        domains: tx('ui.books:jk_cat.domains'),
      },
      realmHeads: {
        sanctuary: tx('ui.books:jk_head.sanctuary'),
        wilds: tx('ui.books:jk_head.wilds'),
        trials: tx('ui.books:jk_head.trials'),
        domains: tx('ui.books:jk_head.domains'),
      },
      presetHead: tx('ui.books:jk_preset_head'),
      fovHead: tx('ui.books:jk_fov_head'),
      frameHead: tx('ui.books:jk_frame_head'),
      freeOrbitLabel: tx('ui.books:jk_free_orbit'),
      pauseFrameLabel: tx('ui.books:jk_pause_frame'),
      pinBtnLabel: tx('ui.books:jk_btn_pin'),
      pinnedBtnLabel: tx('ui.books:jk_btn_pinned'),
      emptyText: tx('ui.books:jk_empty'),
    },
    onStandingMode: () => {
      kept.standingMode = 'standing';
      bump();
    },
    onTownMode: () => {
      kept.standingMode = 'town';
      bump();
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onRealm: (realm) => {
      kept.jkRealm = realm;
      kept.jkRow = 0;
      kept.jkScroll = 0;
      bump();
    },
    onRow: (i) => {
      kept.jkRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.jkRow < kept.jkScroll) kept.jkScroll = kept.jkRow;
      else if (kept.jkRow >= kept.jkScroll + JUKEBOX_LIST_VISIBLE) kept.jkScroll = kept.jkRow - JUKEBOX_LIST_VISIBLE + 1;
      bump();
    },
    onScroll: (d) => {
      kept.jkScroll = Math.max(0, Math.min(maxScroll, kept.jkScroll + d));
      bump();
    },
    onSelectTrack: (id) => {
      jm.onSelectTrack(id as JukeboxTrackId);
    },
    onToggleAutoMood: () => {
      jm.onToggleAutoMood();
    },
    onPreset: (preset) => {
      setPhotoPreset(preset);
      bump();
    },
    onFov: (fov) => {
      setPhotoFov(fov);
      bump();
    },
    onToggleCleanFrame: () => {
      togglePhotoCleanFrame();
      bump();
    },
    onToggleFreeOrbit: () => {
      togglePhotoFreeOrbit();
      bump();
    },
    onTogglePausedFrame: () => {
      togglePhotoPausedFrame();
      bump();
    },
  };
}

function buildShrinesPortalsView(g: PlayGame, bump: () => void): ShrinesPortalsSpreadView {
  const st = getShrinePortalGuideState();
  const sm = shrineBlessingsModel({
    flags: g.flags,
    buffs: g.stats.buffs,
    trackedShrineId: st.trackedShrineId,
    onTrackShrine: (id) => {
      trackWayshrine(id);
      bump();
    },
  });
  const pm = realmPortalsModel({
    flags: g.flags,
    dim: g.dim,
    focusedPortalId: st.focusedPortalId,
    onFocusPortal: (id) => {
      focusRealmPortal(id);
      bump();
    },
  });

  return {
    shrines: sm.shrines.map((s) => ({
      id: s.id,
      name: s.name,
      boonTitle: s.boon,
      bonusText: s.bonus,
      locationHint: s.location,
      active: s.active,
      remainingSec: s.remainingSec,
      statusLabel: s.statusLabel,
      tracked: s.tracked,
      trackLabel: s.trackLabel,
      accent: s.accent,
    })),
    activeTally: sm.tallyText,
    trackedShrineId: sm.trackedShrineId,
    portals: pm.portals.map((p) => ({
      id: p.id,
      name: p.name,
      destinationRealm: p.destinationRealm,
      powerText: p.powerText,
      bossThreat: p.bossThreat,
      attuned: p.attuned,
      focused: p.focused,
      statusLabel: p.statusLabel,
      focusLabel: p.focusLabel,
      accent: p.accent,
    })),
    attunedTally: pm.tallyText,
    focusedPortalId: pm.focusedPortalId,
    words: {
      standingTab: tx('ui.books:atl_tab_standing'),
      townTab: tx('ui.books:twn_tab'),
      atlasTab: tx('ui.books:atl_tab'),
      shrinesTab: tx('ui.books:sh_tab'),
      leftTitle: tx('ui.books:sh_title'),
      rightTitle: tx('ui.books:sh_portals_title'),
    },
    onStandingMode: () => {
      kept.standingMode = 'standing';
      bump();
    },
    onTownMode: () => {
      kept.standingMode = 'town';
      bump();
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onTrackShrine: (id) => {
      sm.onTrackShrine(id);
    },
    onFocusPortal: (id) => {
      pm.onFocusPortal(id);
    },
  };
}

function buildMarketReliquaryView(g: PlayGame, bump: () => void): MarketReliquarySpreadView {
  const st = getMarketReliquaryState();
  const tm = townMarketModel({
    flags: g.flags,
    coins: g.inv.coins,
    housedCount: g.rpg.town?.housed,
    selectedStallId: st.selectedStallId,
    trackedStallId: st.trackedStallId,
    onSelectStall: (id) => {
      selectMarketStall(id);
      bump();
    },
    onTrackStall: (id) => {
      trackMarketStall(id);
      bump();
    },
  });
  const rg = reliquaryGalleryModel({
    flags: g.flags,
    inv: g.inv,
    category: st.category,
    pinnedItemId: st.pinnedItemId,
    selectedItemId: st.selectedItemId,
    onCategory: (cat) => {
      setReliquaryCategory(cat);
      kept.mrRow = 0;
      kept.mrScroll = 0;
      bump();
    },
    onSelectItem: (id) => {
      selectReliquaryItem(id);
      bump();
    },
    onPinPedestal: (id) => {
      pinReliquaryPedestal(st.pinnedItemId === id ? null : id);
      bump();
    },
  });

  const len = rg.entries.length;
  kept.mrRow = len > 0 ? Math.max(0, Math.min(len - 1, kept.mrRow)) : 0;
  const maxScroll = Math.max(0, len - RELIQUARY_LIST_VISIBLE);
  kept.mrScroll = Math.max(0, Math.min(maxScroll, kept.mrScroll));

  return {
    stalls: tm.stalls.map((s) => ({
      id: s.id,
      name: s.name,
      specialty: s.specialty,
      featuredStock: s.featuredStock,
      tierLabel: s.tierLabel,
      costLabel: s.costLabel,
      unlocked: s.unlocked,
      affordable: s.affordable,
      statusLabel: s.statusLabel,
      selected: s.selected,
      tracked: s.tracked,
      trackLabel: s.trackLabel,
      accent: s.accent,
    })),
    stallsTally: tm.tallyText,
    selectedStallId: tm.selectedStallId,
    trackedStallId: tm.trackedStallId,
    activeCategory: rg.category,
    rows: rg.entries.map((r) => ({
      id: r.id,
      groupLabel: r.groupLabel,
      name: r.name,
      auraText: r.auraText,
      unlocked: r.unlocked,
      pinned: r.pinned,
      statusLabel: r.statusLabel,
      pinLabel: r.pinLabel,
      accent: r.accent,
    })),
    rowIdx: kept.mrRow,
    scroll: kept.mrScroll,
    collectionTally: rg.tallyText,
    unlockedCount: rg.unlockedCount,
    totalCount: rg.totalCount,
    auraSummary: rg.auraSummary,
    pinnedItemId: rg.pinnedItemId,
    words: {
      townTab: tx('ui.books:twn_tab'),
      atlasTab: tx('ui.books:atl_tab'),
      shrinesTab: tx('ui.books:sh_tab'),
      reliquaryTab: tx('ui.books:mr_tab'),
      leftTitle: tx('ui.books:mr_left_title'),
      rightTitle: tx('ui.books:mr_right_title'),
      catLabels: {
        all: tx('ui.books:mr_cat.all'),
        trophies: tx('ui.books:mr_cat.trophies'),
        orbs: tx('ui.books:mr_cat.orbs'),
        statues: tx('ui.books:mr_cat.statues'),
      },
      pinBtn: tx('ui.books:mr_pin'),
      pinnedBtn: tx('ui.books:mr_pinned'),
      emptyText: tx('ui.books:mr_empty'),
    },
    onTownMode: () => {
      kept.standingMode = 'town';
      bump();
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onShrinesMode: () => {
      kept.standingMode = 'shrines';
      bump();
    },
    onSelectStall: (id) => {
      tm.onSelectStall(id);
    },
    onTrackStall: (id) => {
      tm.onTrackStall(id);
    },
    onCategory: (cat) => {
      rg.onCategory(cat);
    },
    onRow: (i) => {
      kept.mrRow = len > 0 ? Math.max(0, Math.min(len - 1, i)) : 0;
      if (kept.mrRow < kept.mrScroll) kept.mrScroll = kept.mrRow;
      else if (kept.mrRow >= kept.mrScroll + RELIQUARY_LIST_VISIBLE) {
        kept.mrScroll = kept.mrRow - RELIQUARY_LIST_VISIBLE + 1;
      }
      const chosenItem = rg.entries[kept.mrRow];
      if (chosenItem) selectReliquaryItem(chosenItem.id);
      bump();
    },
    onScroll: (d) => {
      kept.mrScroll = Math.max(0, Math.min(maxScroll, kept.mrScroll + d));
      bump();
    },
    onPinPedestal: (id) => {
      rg.onPinPedestal(id as ReliquaryItemId);
    },
  };
}

function buildInfusionGrimoireView(g: PlayGame, bump: () => void): InfusionGrimoireSpreadView {
  const st = getInfusionEchoState();
  const wm = weaponInfusionModel({
    inv: g.inv,
    flags: g.flags,
    activeInfusionId: st.activeInfusionId,
    onBindInfusion: (id) => {
      bindWeaponInfusion(id);
      bump();
    },
  });
  const em = echoResonanceModel({
    flags: g.flags,
    inv: g.inv,
    activeInfusionId: wm.activeInfusionId,
    selectedEchoId: st.selectedEchoId,
    onAttuneEcho: (id) => {
      attuneEchoSummon(id);
      bump();
    },
  });

  return {
    infusions: wm.infusions.map((inf) => ({
      id: inf.id,
      name: inf.name,
      procSummary: inf.procSummary,
      bossMatchup: inf.bossMatchup,
      catalystCountText: inf.catalystCountText,
      ready: inf.ready,
      statusLabel: inf.statusLabel,
      bound: inf.bound,
      bindLabel: inf.bindLabel,
      accent: inf.accent,
    })),
    readyTally: wm.tallyText,
    activeInfusionId: wm.activeInfusionId,
    echoes: em.echoes.map((ec) => ({
      id: ec.id,
      name: ec.name,
      signatureSkill: ec.signatureSkill,
      cooldownText: ec.cooldownText,
      poiseText: ec.poiseText,
      unlocked: ec.unlocked,
      attuned: ec.attuned,
      attuneLabel: ec.attuneLabel,
      accent: ec.accent,
    })),
    echoTally: em.tallyText,
    selectedEchoId: em.selectedEchoId,
    combo: {
      id: em.combo.id,
      headerText: em.combo.headerText,
      effectText: em.combo.effectText,
      pairTag: em.combo.pairTag,
      accent: em.combo.accent,
    },
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      shrinesTab: tx('ui.books:sh_tab'),
      reliquaryTab: tx('ui.books:mr_tab'),
      grimoireTab: tx('ui.books:gr_tab'),
      leftTitle: tx('ui.books:gr_left_title'),
      rightTitle: tx('ui.books:gr_right_title'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onShrinesMode: () => {
      kept.standingMode = 'shrines';
      bump();
    },
    onReliquaryMode: () => {
      kept.standingMode = 'reliquary';
      bump();
    },
    onBindInfusion: (id) => {
      wm.onBindInfusion(id);
    },
    onAttuneEcho: (id) => {
      em.onAttuneEcho(id);
    },
  };
}

function buildExpeditionsView(g: PlayGame, bump: () => void): ExpeditionsSpreadView {
  const st = getRuinsHazardsState();
  const rm = biomeRuinsCatalogModel({
    flags: g.flags,
    dim: g.dim,
    trackedRuinId: st.trackedRuinId,
    onTrackRuin: (id) => {
      trackBiomeRuin(id);
      bump();
    },
  });
  const tm = dungeonTrapsGuideModel({
    pinnedTrapId: st.pinnedTrapId,
    onPinCounter: (id) => {
      pinTrapCounter(id);
      bump();
    },
  });

  const pinned = tm.pinnedTrap;
  return {
    ruins: rm.ruins.map((r) => ({
      id: r.id,
      name: r.name,
      bearingTag: r.bearingTag,
      traversalSkill: r.traversalSkill,
      rewardHint: r.rewardHint,
      discovered: r.discovered,
      surveyed: r.surveyed,
      statusLabel: r.statusLabel,
      tracked: r.tracked,
      trackLabel: r.trackLabel,
      accent: r.accent,
    })),
    ruinsTally: rm.tallyText,
    trackedRuinId: rm.trackedRuinId,
    traps: tm.traps.map((t) => ({
      id: t.id,
      name: t.name,
      telegraphCue: t.telegraphCue,
      counterEdge: t.counterEdge,
      dangerBadge: t.dangerBadge,
      windowText: t.windowText,
      pinned: t.pinned,
      pinLabel: t.pinLabel,
      accent: t.accent,
    })),
    trapsTally: tm.tallyText,
    pinnedTrapId: tm.pinnedTrapId,
    pinnedBanner: {
      headerText: tm.pinnedHeaderText,
      counterEdge: pinned ? pinned.counterEdge : '',
      dangerBadge: pinned ? pinned.dangerBadge : '',
      hasPin: pinned !== null,
      accent: pinned ? pinned.accent : 'clay.sh',
    },
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      reliquaryTab: tx('ui.books:mr_tab'),
      grimoireTab: tx('ui.books:gr_tab'),
      expeditionsTab: tx('ui.books:ex_tab'),
      leftTitle: tx('ui.books:ex_left_title'),
      rightTitle: tx('ui.books:ex_right_title'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onReliquaryMode: () => {
      kept.standingMode = 'reliquary';
      bump();
    },
    onGrimoireMode: () => {
      kept.standingMode = 'grimoire';
      bump();
    },
    onTrackRuin: (id) => {
      rm.onTrackRuin(id);
    },
    onPinCounter: (id) => {
      tm.onPinCounter(id);
    },
  };
}

function buildVaultsWardsView(g: PlayGame, bump: () => void): VaultsWardsSpreadView {
  const st = getChestsWardsState();
  const cm = treasureCachesModel({
    flags: g.flags,
    trackedCacheId: st.trackedCacheId,
    onTrackCache: (id) => {
      trackTreasureCache(id);
      bump();
    },
  });
  const wm = wardBarriersModel({
    pinnedWardId: st.pinnedWardId,
    onPinWard: (id) => {
      pinWardBarrier(id);
      bump();
    },
  });

  const pinned = wm.pinnedWard;
  return {
    caches: cm.caches.map((c) => ({
      id: c.id,
      name: c.name,
      realmLocation: c.realmLocation,
      lootSummary: c.lootSummary,
      tierLabel: c.tierLabel,
      progressText: c.progressText,
      complete: c.complete,
      tracked: c.tracked,
      trackLabel: c.trackLabel,
      accent: c.accent,
    })),
    cachesTally: cm.tallyText,
    trackedCacheId: cm.trackedCacheId,
    wards: wm.wards.map((wd) => ({
      id: wd.id,
      name: wd.name,
      absorbLabel: wd.absorbLabel,
      breakLabel: wd.breakLabel,
      rippleCue: wd.rippleCue,
      pinned: wd.pinned,
      pinLabel: wd.pinLabel,
      accent: wd.accent,
    })),
    wardsTally: wm.tallyText,
    pinnedWardId: wm.pinnedWardId,
    pinnedBanner: {
      headerText: wm.pinnedHeaderText,
      rippleCue: pinned ? pinned.rippleCue : '',
      absorbLabel: pinned ? pinned.absorbLabel : '',
      hasPin: pinned !== null,
      accent: pinned ? pinned.accent : 'clay.sh',
    },
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      grimoireTab: tx('ui.books:gr_tab'),
      expeditionsTab: tx('ui.books:ex_tab'),
      vaultsTab: tx('ui.books:vt_tab'),
      leftTitle: tx('ui.books:vt_left_title'),
      rightTitle: tx('ui.books:vt_right_title'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onGrimoireMode: () => {
      kept.standingMode = 'grimoire';
      bump();
    },
    onExpeditionsMode: () => {
      kept.standingMode = 'expeditions';
      bump();
    },
    onTrackCache: (id) => {
      cm.onTrackCache(id);
    },
    onPinWard: (id) => {
      wm.onPinWard(id);
    },
  };
}

function buildSanctumView(g: PlayGame, bump: () => void): SanctumSpreadView {
  const st = getCampArtsState();
  const filter = st.campFilter;
  const cm = campShrinesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    trackedCampId: st.trackedCampId,
    onFilter: (f) => {
      setCampFilter(f);
      bump();
    },
    onTrackCamp: (id) => {
      trackCampShrine(id);
      bump();
    },
  });
  const am = orbitalArtsModel({
    flags: g.flags,
    elementFilter: st.artFilter,
    selectedArtId: st.selectedArtId,
    onElementFilter: (el) => {
      setOrbitalArtFilter(el);
      bump();
    },
    onSelectArt: (id) => {
      selectOrbitalArt(id);
      bump();
    },
  });

  return {
    campFilter: cm.filter,
    camps: cm.entries.map((c) => ({
      id: c.id,
      name: c.name,
      biomeZone: c.biomeZone,
      boonSummary: c.boonSummary,
      kindled: c.kindled,
      statusLabel: c.statusLabel,
      tracked: c.tracked,
      trackLabel: c.trackLabel,
      accent: c.accent,
    })),
    campShortTally: cm.shortTally,
    campTally: cm.tallyText,
    trackedCampId: cm.trackedCampId,
    artFilter: am.elementFilter,
    arts: am.entries.map((a) => ({
      id: a.id,
      element: a.element,
      name: a.name,
      patternSummary: a.patternSummary,
      dodgeCue: a.dodgeCue,
      anticipationText: a.anticipationText,
      source: a.source,
      sourceLabel: a.sourceLabel,
      mastered: a.mastered,
      selected: a.selected,
      accent: a.accent,
    })),
    artTally: am.tallyText,
    selectedArtId: am.selectedArtId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      expeditionsTab: tx('ui.books:ex_tab'),
      vaultsTab: tx('ui.books:vt_tab'),
      sanctumTab: tx('ui.books:sn_tab'),
      leftTitle: tx('ui.books:sn_left_title'),
      rightTitle: tx('ui.books:sn_right_title'),
      campFilters: {
        all: tx('ui.books:sn_cf.all'),
        kindled: tx('ui.books:sn_cf.kindled'),
        unkindled: tx('ui.books:sn_cf.unkindled'),
      },
      artFilters: {
        all: tx('ui.books:sn_af.all'),
        solar: tx('ui.books:sn_af.solar'),
        frost: tx('ui.books:sn_af.frost'),
        storm: tx('ui.books:sn_af.storm'),
        void: tx('ui.books:sn_af.void'),
      },
      emptyCamp: tx('ui.books:sn_empty_camp'),
      emptyArt: tx('ui.books:sn_empty_art'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onExpeditionsMode: () => {
      kept.standingMode = 'expeditions';
      bump();
    },
    onVaultsMode: () => {
      kept.standingMode = 'vaults';
      bump();
    },
    onCampFilter: (f) => {
      cm.onFilter(f);
    },
    onTrackCamp: (id) => {
      cm.onTrackCamp(id);
    },
    onArtFilter: (el) => {
      am.onElementFilter(el);
    },
    onSelectArt: (id) => {
      am.onSelectArt(id);
    },
  };
}

function buildAtelierView(g: PlayGame, bump: () => void): AtelierSpreadView {
  const st = getWorkshopsTethersState();
  const filter = st.workshopFilter;
  const townTier = Math.max(1, Math.min(5, Math.floor(g.rpg.town?.rank ?? 1)));
  const wm = guildWorkshopsModel({
    flags: g.flags,
    dim: g.dim,
    townTier,
    filter,
    selectedWorkshopId: st.selectedWorkshopId,
    onFilter: (f) => {
      setWorkshopFilter(f);
      bump();
    },
    onSelectWorkshop: (id) => {
      selectWorkshop(id);
      bump();
    },
  });
  const tm = arcTethersModel({
    flags: g.flags,
    elementFilter: st.tetherFilter,
    selectedTetherId: st.selectedTetherId,
    onElementFilter: (el) => {
      setTetherElementFilter(el);
      bump();
    },
    onSelectTether: (id) => {
      selectArcTether(id);
      bump();
    },
  });

  return {
    workshopFilter: wm.filter,
    workshops: wm.entries.map((ws) => ({
      id: ws.id,
      name: ws.name,
      tierLevel: ws.tierLevel,
      tierLabel: ws.tierLabel,
      specialty: ws.specialty,
      built: ws.built,
      statusLabel: ws.statusLabel,
      selected: ws.selected,
      actionLabel: ws.actionLabel,
      accent: ws.accent,
    })),
    workshopShortTally: wm.shortTally,
    workshopTally: wm.tallyText,
    selectedWorkshopId: wm.selectedWorkshopId,
    tetherFilter: tm.elementFilter,
    tethers: tm.entries.map((th) => ({
      id: th.id,
      element: th.element,
      name: th.name,
      effectSummary: th.effectSummary,
      severRule: th.severRule,
      rangeText: th.rangeText,
      source: th.source,
      sourceLabel: th.sourceLabel,
      mastered: th.mastered,
      selected: th.selected,
      accent: th.accent,
    })),
    tetherTally: tm.tallyText,
    selectedTetherId: tm.selectedTetherId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      vaultsTab: tx('ui.books:vt_tab'),
      sanctumTab: tx('ui.books:at_tab_camps'),
      atelierTab: tx('ui.books:at_tab'),
      leftTitle: tx('ui.books:at_left_title'),
      rightTitle: tx('ui.books:at_right_title'),
      workshopFilters: {
        all: tx('ui.books:at_wf_all'),
        built: tx('ui.books:at_wf_built'),
        blueprint: tx('ui.books:at_wf_blueprint'),
      },
      tetherFilters: {
        all: tx('ui.books:at_tf_all'),
        solar: tx('ui.books:at_tf_solar'),
        frost: tx('ui.books:at_tf_frost'),
        storm: tx('ui.books:at_tf_storm'),
        void: tx('ui.books:at_tf_void'),
      },
      emptyWorkshop: tx('ui.books:at_ws_empty'),
      emptyTether: tx('ui.books:at_th_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onVaultsMode: () => {
      kept.standingMode = 'vaults';
      bump();
    },
    onSanctumMode: () => {
      kept.standingMode = 'sanctum';
      bump();
    },
    onWorkshopFilter: (f) => {
      wm.onFilter(f);
    },
    onSelectWorkshop: (id) => {
      wm.onSelectWorkshop(id);
    },
    onTetherFilter: (el) => {
      tm.onElementFilter(el);
    },
    onSelectTether: (id) => {
      tm.onSelectTether(id);
    },
  };
}

function buildArmoryView(g: PlayGame, bump: () => void): ArmorySpreadView {
  const st = getTrophiesArsenalState();
  const filter = st.trophyFilter;
  const tm = bossTrophiesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedTrophyId: st.selectedTrophyId,
    onFilter: (f) => {
      setTrophyFilter(f);
      bump();
    },
    onSelectTrophy: (id) => {
      selectBossTrophy(id);
      bump();
    },
  });
  const am = spiritArsenalModel({
    flags: g.flags,
    elementFilter: st.arsenalFilter,
    pinnedFormId: st.pinnedFormId,
    onElementFilter: (el) => {
      setArsenalElementFilter(el);
      bump();
    },
    onPinForm: (id) => {
      pinArsenalForm(id);
      bump();
    },
  });

  return {
    trophyFilter: tm.filter,
    trophies: tm.entries.map((tr) => ({
      id: tr.id,
      name: tr.name,
      emblemTitle: tr.emblemTitle,
      auraBoon: tr.auraBoon,
      claimed: tr.claimed,
      statusLabel: tr.statusLabel,
      selected: tr.selected,
      actionLabel: tr.actionLabel,
      accent: tr.accent,
    })),
    trophyShortTally: tm.shortTally,
    trophyTally: tm.tallyText,
    selectedTrophyId: tm.selectedTrophyId,
    arsenalFilter: am.elementFilter,
    forms: am.entries.map((fm) => ({
      id: fm.id,
      element: fm.element,
      name: fm.name,
      weaponCount: fm.weaponCount,
      countLabel: fm.countLabel,
      cadenceSummary: fm.cadenceSummary,
      cooldownSec: fm.cooldownSec,
      cooldownText: fm.cooldownText,
      mastered: fm.mastered,
      pinned: fm.pinned,
      pinLabel: fm.pinLabel,
      accent: fm.accent,
    })),
    arsenalTally: am.tallyText,
    pinnedFormId: am.pinnedFormId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      sanctumTab: tx('ui.books:at_tab_camps'),
      atelierTab: tx('ui.books:at_tab'),
      armoryTab: tx('ui.books:ar_tab'),
      leftTitle: tx('ui.books:ar_left_title'),
      rightTitle: tx('ui.books:ar_right_title'),
      trophyFilters: {
        all: tx('ui.books:ar_tf_all'),
        claimed: tx('ui.books:ar_tf_claimed'),
        unclaimed: tx('ui.books:ar_tf_unclaimed'),
      },
      arsenalFilters: {
        all: tx('ui.books:ar_ef_all'),
        solar: tx('ui.books:ar_ef_solar'),
        frost: tx('ui.books:ar_ef_frost'),
        storm: tx('ui.books:ar_ef_storm'),
        void: tx('ui.books:ar_ef_void'),
      },
      emptyTrophy: tx('ui.books:ar_tr_empty'),
      emptyForm: tx('ui.books:ar_fm_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onSanctumMode: () => {
      kept.standingMode = 'sanctum';
      bump();
    },
    onAtelierMode: () => {
      kept.standingMode = 'atelier';
      bump();
    },
    onTrophyFilter: (f) => {
      tm.onFilter(f);
    },
    onSelectTrophy: (id) => {
      tm.onSelectTrophy(id);
    },
    onArsenalFilter: (el) => {
      am.onElementFilter(el);
    },
    onPinForm: (id) => {
      am.onPinForm(id);
    },
  };
}

function buildHorizonView(g: PlayGame, bump: () => void): HorizonSpreadView {
  const st = getBeaconsDomainsState();
  const filter = st.beaconFilter;
  const bm = waybeaconsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedBeaconId: st.selectedBeaconId,
    onFilter: (f) => {
      setWaybeaconFilter(f);
      bump();
    },
    onSelectBeacon: (id) => {
      selectWaybeacon(id);
      bump();
    },
  });
  const nm = domainNovasModel({
    flags: g.flags,
    elementFilter: st.novaFilter,
    selectedNovaId: st.selectedNovaId,
    onElementFilter: (el) => {
      setNovaElementFilter(el);
      bump();
    },
    onSelectNova: (id) => {
      selectDomainNova(id);
      bump();
    },
  });

  return {
    beaconFilter: bm.filter,
    beacons: bm.entries.map((bc) => ({
      id: bc.id,
      name: bc.name,
      zoneLabel: bc.zoneLabel,
      sightRadiusM: bc.sightRadiusM,
      radiusText: bc.radiusText,
      perkSummary: bc.perkSummary,
      lit: bc.lit,
      statusLabel: bc.statusLabel,
      selected: bc.selected,
      actionLabel: bc.actionLabel,
      accent: bc.accent,
    })),
    beaconShortTally: bm.shortTally,
    beaconTally: bm.tallyText,
    selectedBeaconId: bm.selectedBeaconId,
    novaFilter: nm.elementFilter,
    novas: nm.entries.map((nv) => ({
      id: nv.id,
      element: nv.element,
      name: nv.name,
      chargeSec: nv.chargeSec,
      chargeText: nv.chargeText,
      radiusM: nv.radiusM,
      radiusText: nv.radiusText,
      phaseSummary: nv.phaseSummary,
      counterCue: nv.counterCue,
      mastered: nv.mastered,
      selected: nv.selected,
      accent: nv.accent,
    })),
    novaTally: nm.tallyText,
    selectedNovaId: nm.selectedNovaId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      atelierTab: tx('ui.books:at_tab'),
      armoryTab: tx('ui.books:ar_tab'),
      horizonTab: tx('ui.books:hz_tab'),
      leftTitle: tx('ui.books:hz_left_title'),
      rightTitle: tx('ui.books:hz_right_title'),
      beaconFilters: {
        all: tx('ui.books:hz_bf_all'),
        lit: tx('ui.books:hz_bf_lit'),
        unlit: tx('ui.books:hz_bf_unlit'),
      },
      novaFilters: {
        all: tx('ui.books:hz_nf_all'),
        solar: tx('ui.books:hz_nf_solar'),
        frost: tx('ui.books:hz_nf_frost'),
        storm: tx('ui.books:hz_nf_storm'),
        void: tx('ui.books:hz_nf_void'),
      },
      emptyBeacon: tx('ui.books:hz_bc_empty'),
      emptyNova: tx('ui.books:hz_nv_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onAtelierMode: () => {
      kept.standingMode = 'atelier';
      bump();
    },
    onArmoryMode: () => {
      kept.standingMode = 'armory';
      bump();
    },
    onBeaconFilter: (f) => {
      bm.onFilter(f);
    },
    onSelectBeacon: (id) => {
      bm.onSelectBeacon(id);
    },
    onNovaFilter: (el) => {
      nm.onElementFilter(el);
    },
    onSelectNova: (id) => {
      nm.onSelectNova(id);
    },
  };
}

function buildVanguardView(g: PlayGame, bump: () => void): VanguardSpreadView {
  const st = getDocksWavesState();
  const filter = st.dockFilter;
  const dm = skyDocksModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedDockId: st.selectedDockId,
    onFilter: (f) => {
      setSkyDockFilter(f);
      bump();
    },
    onSelectDock: (id) => {
      selectSkyDock(id);
      bump();
    },
  });
  const wm = bladeWavesModel({
    flags: g.flags,
    elementFilter: st.waveFilter,
    selectedWaveId: st.selectedWaveId,
    onElementFilter: (el) => {
      setWaveElementFilter(el);
      bump();
    },
    onSelectWave: (id) => {
      selectBladeWave(id);
      bump();
    },
  });

  return {
    dockFilter: dm.filter,
    docks: dm.entries.map((dk) => ({
      id: dk.id,
      name: dk.name,
      zoneLabel: dk.zoneLabel,
      perkSummary: dk.perkSummary,
      active: dk.active,
      statusLabel: dk.statusLabel,
      selected: dk.selected,
      actionLabel: dk.actionLabel,
      accent: dk.accent,
    })),
    dockShortTally: dm.shortTally,
    dockTally: dm.tallyText,
    selectedDockId: dm.selectedDockId,
    waveFilter: wm.elementFilter,
    waves: wm.entries.map((wv) => ({
      id: wv.id,
      element: wv.element,
      name: wv.name,
      speedMps: wv.speedMps,
      speedText: wv.speedText,
      spanM: wv.spanM,
      spanText: wv.spanText,
      arcSummary: wv.arcSummary,
      counterCue: wv.counterCue,
      mastered: wv.mastered,
      selected: wv.selected,
      accent: wv.accent,
    })),
    waveTally: wm.tallyText,
    selectedWaveId: wm.selectedWaveId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      armoryTab: tx('ui.books:ar_tab'),
      horizonTab: tx('ui.books:hz_tab'),
      vanguardTab: tx('ui.books:vg_tab'),
      leftTitle: tx('ui.books:vg_left_title'),
      rightTitle: tx('ui.books:vg_right_title'),
      dockFilters: {
        all: tx('ui.books:vg_df_all'),
        active: tx('ui.books:vg_df_active'),
        unbuilt: tx('ui.books:vg_df_unbuilt'),
      },
      waveFilters: {
        all: tx('ui.books:vg_wf_all'),
        solar: tx('ui.books:vg_wf_solar'),
        frost: tx('ui.books:vg_wf_frost'),
        storm: tx('ui.books:vg_wf_storm'),
        void: tx('ui.books:vg_wf_void'),
      },
      emptyDock: tx('ui.books:vg_dk_empty'),
      emptyWave: tx('ui.books:vg_wv_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onArmoryMode: () => {
      kept.standingMode = 'armory';
      bump();
    },
    onHorizonMode: () => {
      kept.standingMode = 'horizon';
      bump();
    },
    onDockFilter: (f) => {
      dm.onFilter(f);
    },
    onSelectDock: (id) => {
      dm.onSelectDock(id);
    },
    onWaveFilter: (el) => {
      wm.onElementFilter(el);
    },
    onSelectWave: (id) => {
      wm.onSelectWave(id);
    },
  };
}

function buildZenithView(g: PlayGame, bump: () => void): ZenithSpreadView {
  const st = getCitadelSummonsState();
  const filter = st.relicFilter;
  const rm = citadelRelicsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedRelicId: st.selectedRelicId,
    onFilter: (f) => {
      setCitadelRelicFilter(f);
      bump();
    },
    onSelectRelic: (id) => {
      selectCitadelRelic(id);
      bump();
    },
  });
  const sm = celestialSummonsModel({
    flags: g.flags,
    elementFilter: st.summonFilter,
    selectedSummonId: st.selectedSummonId,
    onElementFilter: (el) => {
      setSummonElementFilter(el);
      bump();
    },
    onSelectSummon: (id) => {
      selectCelestialSummon(id);
      bump();
    },
  });

  return {
    relicFilter: rm.filter,
    relics: rm.entries.map((rl) => ({
      id: rl.id,
      name: rl.name,
      hallLabel: rl.hallLabel,
      radiusM: rl.radiusM,
      radiusText: rl.radiusText,
      auraSummary: rl.auraSummary,
      active: rl.active,
      statusLabel: rl.statusLabel,
      selected: rl.selected,
      actionLabel: rl.actionLabel,
      accent: rl.accent,
    })),
    relicShortTally: rm.shortTally,
    relicTally: rm.tallyText,
    selectedRelicId: rm.selectedRelicId,
    summonFilter: sm.elementFilter,
    summons: sm.entries.map((av) => ({
      id: av.id,
      element: av.element,
      name: av.name,
      blastRadiusM: av.blastRadiusM,
      blastText: av.blastText,
      chargePct: av.chargePct,
      chargeText: av.chargeText,
      strikeSummary: av.strikeSummary,
      cueSummary: av.cueSummary,
      mastered: av.mastered,
      selected: av.selected,
      accent: av.accent,
    })),
    summonTally: sm.tallyText,
    selectedSummonId: sm.selectedSummonId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      horizonTab: tx('ui.books:hz_tab'),
      vanguardTab: tx('ui.books:vg_tab'),
      zenithTab: tx('ui.books:zn_tab'),
      leftTitle: tx('ui.books:zn_left_title'),
      rightTitle: tx('ui.books:zn_right_title'),
      relicFilters: {
        all: tx('ui.books:zn_rf_all'),
        active: tx('ui.books:zn_rf_active'),
        sealed: tx('ui.books:zn_rf_sealed'),
      },
      summonFilters: {
        all: tx('ui.books:zn_sf_all'),
        solar: tx('ui.books:zn_sf_solar'),
        frost: tx('ui.books:zn_sf_frost'),
        storm: tx('ui.books:zn_sf_storm'),
        void: tx('ui.books:zn_sf_void'),
      },
      emptyRelic: tx('ui.books:zn_rl_empty'),
      emptySummon: tx('ui.books:zn_sm_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onHorizonMode: () => {
      kept.standingMode = 'horizon';
      bump();
    },
    onVanguardMode: () => {
      kept.standingMode = 'vanguard';
      bump();
    },
    onRelicFilter: (f) => {
      rm.onFilter(f);
    },
    onSelectRelic: (id) => {
      rm.onSelectRelic(id);
    },
    onSummonFilter: (el) => {
      sm.onElementFilter(el);
    },
    onSelectSummon: (id) => {
      sm.onSelectSummon(id);
    },
  };
}

function buildDominionView(g: PlayGame, bump: () => void): DominionSpreadView {
  const st = getBridgesSigilsState();
  const filter = st.bridgeFilter;
  const bm = sanctuaryBridgesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedBridgeId: st.selectedBridgeId,
    onFilter: (f) => {
      setBridgeFilter(f);
      bump();
    },
    onSelectBridge: (id) => {
      selectSanctuaryBridge(id);
      bump();
    },
  });
  const fm = sigilFieldsModel({
    flags: g.flags,
    elementFilter: st.fieldFilter,
    selectedFieldId: st.selectedFieldId,
    onElementFilter: (el) => {
      setSigilElementFilter(el);
      bump();
    },
    onSelectField: (id) => {
      selectSigilField(id);
      bump();
    },
  });

  return {
    bridgeFilter: bm.filter,
    bridges: bm.entries.map((br) => ({
      id: br.id,
      name: br.name,
      crossingLabel: br.crossingLabel,
      spanM: br.spanM,
      spanText: br.spanText,
      featureSummary: br.featureSummary,
      open: br.open,
      statusLabel: br.statusLabel,
      selected: br.selected,
      actionLabel: br.actionLabel,
      accent: br.accent,
    })),
    bridgeShortTally: bm.shortTally,
    bridgeTally: bm.tallyText,
    selectedBridgeId: bm.selectedBridgeId,
    fieldFilter: fm.elementFilter,
    fields: fm.entries.map((fl) => ({
      id: fl.id,
      element: fl.element,
      name: fl.name,
      radiusM: fl.radiusM,
      radiusText: fl.radiusText,
      durationSec: fl.durationSec,
      durationText: fl.durationText,
      fieldSummary: fl.fieldSummary,
      effectSummary: fl.effectSummary,
      mastered: fl.mastered,
      selected: fl.selected,
      accent: fl.accent,
    })),
    fieldTally: fm.tallyText,
    selectedFieldId: fm.selectedFieldId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      vanguardTab: tx('ui.books:vg_tab'),
      zenithTab: tx('ui.books:zn_tab'),
      dominionTab: tx('ui.books:dm_tab'),
      leftTitle: tx('ui.books:dm_left_title'),
      rightTitle: tx('ui.books:dm_right_title'),
      bridgeFilters: {
        all: tx('ui.books:dm_bf_all'),
        open: tx('ui.books:dm_bf_open'),
        sealed: tx('ui.books:dm_bf_sealed'),
      },
      fieldFilters: {
        all: tx('ui.books:dm_sf_all'),
        solar: tx('ui.books:dm_sf_solar'),
        frost: tx('ui.books:dm_sf_frost'),
        storm: tx('ui.books:dm_sf_storm'),
        void: tx('ui.books:dm_sf_void'),
      },
      emptyBridge: tx('ui.books:dm_br_empty'),
      emptyField: tx('ui.books:dm_fl_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onVanguardMode: () => {
      kept.standingMode = 'vanguard';
      bump();
    },
    onZenithMode: () => {
      kept.standingMode = 'zenith';
      bump();
    },
    onBridgeFilter: (f) => {
      bm.onFilter(f);
    },
    onSelectBridge: (id) => {
      bm.onSelectBridge(id);
    },
    onFieldFilter: (el) => {
      fm.onElementFilter(el);
    },
    onSelectField: (id) => {
      fm.onSelectField(id);
    },
  };
}

function buildFirmamentView(g: PlayGame, bump: () => void): FirmamentSpreadView {
  const st = getObservatoriesMeteorsState();
  const filter = st.observatoryFilter;
  const om = astralObservatoriesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedObservatoryId: st.selectedObservatoryId,
    onFilter: (f) => {
      setObservatoryFilter(f);
      bump();
    },
    onSelectObservatory: (id) => {
      selectAstralObservatory(id);
      bump();
    },
  });
  const mm = meteorBarragesModel({
    flags: g.flags,
    elementFilter: st.meteorFilter,
    selectedMeteorId: st.selectedMeteorId,
    onElementFilter: (el) => {
      setMeteorElementFilter(el);
      bump();
    },
    onSelectMeteor: (id) => {
      selectMeteorBarrage(id);
      bump();
    },
  });

  return {
    observatoryFilter: om.filter,
    observatories: om.entries.map((ob) => ({
      id: ob.id,
      name: ob.name,
      peakLabel: ob.peakLabel,
      scanRadiusM: ob.scanRadiusM,
      scanText: ob.scanText,
      arraySummary: ob.arraySummary,
      aligned: ob.aligned,
      statusLabel: ob.statusLabel,
      selected: ob.selected,
      actionLabel: ob.actionLabel,
      accent: ob.accent,
    })),
    observatoryShortTally: om.shortTally,
    observatoryTally: om.tallyText,
    selectedObservatoryId: om.selectedObservatoryId,
    meteorFilter: mm.elementFilter,
    meteors: mm.entries.map((mt) => ({
      id: mt.id,
      element: mt.element,
      name: mt.name,
      craterRadiusM: mt.craterRadiusM,
      craterText: mt.craterText,
      skyTag: mt.skyTag,
      impactSummary: mt.impactSummary,
      counterCue: mt.counterCue,
      mastered: mt.mastered,
      selected: mt.selected,
      accent: mt.accent,
    })),
    meteorTally: mm.tallyText,
    selectedMeteorId: mm.selectedMeteorId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      zenithTab: tx('ui.books:zn_tab'),
      dominionTab: tx('ui.books:dm_tab'),
      firmamentTab: tx('ui.books:fm_tab'),
      leftTitle: tx('ui.books:fm_left_title'),
      rightTitle: tx('ui.books:fm_right_title'),
      observatoryFilters: {
        all: tx('ui.books:fm_of_all'),
        aligned: tx('ui.books:fm_of_aligned'),
        dormant: tx('ui.books:fm_of_dormant'),
      },
      meteorFilters: {
        all: tx('ui.books:fm_mf_all'),
        solar: tx('ui.books:fm_mf_solar'),
        frost: tx('ui.books:fm_mf_frost'),
        storm: tx('ui.books:fm_mf_storm'),
        void: tx('ui.books:fm_mf_void'),
      },
      emptyObservatory: tx('ui.books:fm_ob_empty'),
      emptyMeteor: tx('ui.books:fm_mt_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onZenithMode: () => {
      kept.standingMode = 'zenith';
      bump();
    },
    onDominionMode: () => {
      kept.standingMode = 'dominion';
      bump();
    },
    onObservatoryFilter: (f) => {
      om.onFilter(f);
    },
    onSelectObservatory: (id) => {
      om.onSelectObservatory(id);
    },
    onMeteorFilter: (el) => {
      mm.onElementFilter(el);
    },
    onSelectMeteor: (id) => {
      mm.onSelectMeteor(id);
    },
  };
}

function buildBastionView(g: PlayGame, bump: () => void): BastionSpreadView {
  const st = getGatesRiftsState();
  const filter = st.gateFilter;
  const gm = citadelGatesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedGateId: st.selectedGateId,
    onFilter: (f) => {
      setGateFilter(f);
      bump();
    },
    onSelectGate: (id) => {
      selectCitadelGate(id);
      bump();
    },
  });
  const rm = riftTearsModel({
    flags: g.flags,
    elementFilter: st.tearFilter,
    selectedTearId: st.selectedTearId,
    onElementFilter: (el) => {
      setRiftElementFilter(el);
      bump();
    },
    onSelectTear: (id) => {
      selectRiftTear(id);
      bump();
    },
  });

  return {
    gateFilter: gm.filter,
    gates: gm.entries.map((gt) => ({
      id: gt.id,
      name: gt.name,
      roadLabel: gt.roadLabel,
      passageM: gt.passageM,
      passageText: gt.passageText,
      craftSummary: gt.craftSummary,
      unsealed: gt.unsealed,
      statusLabel: gt.statusLabel,
      selected: gt.selected,
      actionLabel: gt.actionLabel,
      accent: gt.accent,
    })),
    gateShortTally: gm.shortTally,
    gateTally: gm.tallyText,
    selectedGateId: gm.selectedGateId,
    tearFilter: rm.elementFilter,
    tears: rm.entries.map((rt) => ({
      id: rt.id,
      element: rt.element,
      name: rt.name,
      slashLenM: rt.slashLenM,
      slashText: rt.slashText,
      cutTag: rt.cutTag,
      seamSummary: rt.seamSummary,
      effectSummary: rt.effectSummary,
      mastered: rt.mastered,
      selected: rt.selected,
      accent: rt.accent,
    })),
    tearTally: rm.tallyText,
    selectedTearId: rm.selectedTearId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      dominionTab: tx('ui.books:dm_tab'),
      firmamentTab: tx('ui.books:fm_tab'),
      bastionTab: tx('ui.books:bs_tab'),
      leftTitle: tx('ui.books:bs_left_title'),
      rightTitle: tx('ui.books:bs_right_title'),
      gateFilters: {
        all: tx('ui.books:bs_gf_all'),
        unsealed: tx('ui.books:bs_gf_unsealed'),
        locked: tx('ui.books:bs_gf_locked'),
      },
      riftFilters: {
        all: tx('ui.books:bs_rf_all'),
        solar: tx('ui.books:bs_rf_solar'),
        frost: tx('ui.books:bs_rf_frost'),
        storm: tx('ui.books:bs_rf_storm'),
        void: tx('ui.books:bs_rf_void'),
      },
      emptyGate: tx('ui.books:bs_gt_empty'),
      emptyTear: tx('ui.books:bs_rt_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onDominionMode: () => {
      kept.standingMode = 'dominion';
      bump();
    },
    onFirmamentMode: () => {
      kept.standingMode = 'firmament';
      bump();
    },
    onGateFilter: (f) => {
      gm.onFilter(f);
    },
    onSelectGate: (id) => {
      gm.onSelectGate(id);
    },
    onTearFilter: (el) => {
      rm.onElementFilter(el);
    },
    onSelectTear: (id) => {
      rm.onSelectTear(id);
    },
  };
}

function buildWellspringView(g: PlayGame, bump: () => void): WellspringSpreadView {
  const st = getFountainsBurstsState();
  const filter = st.fountainFilter;
  const fm = sanctuaryFountainsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedFountainId: st.selectedFountainId,
    onFilter: (f) => {
      setFountainFilter(f);
      bump();
    },
    onSelectFountain: (id) => {
      selectSanctuaryFountain(id);
      bump();
    },
  });
  const pm = parryBurstsModel({
    flags: g.flags,
    elementFilter: st.burstFilter,
    selectedBurstId: st.selectedBurstId,
    onElementFilter: (el) => {
      setBurstElementFilter(el);
      bump();
    },
    onSelectBurst: (id) => {
      selectParryBurst(id);
      bump();
    },
  });

  return {
    fountainFilter: fm.filter,
    fountains: fm.entries.map((fn) => ({
      id: fn.id,
      name: fn.name,
      courtLabel: fn.courtLabel,
      mistRadiusM: fn.mistRadiusM,
      mistText: fn.mistText,
      basinSummary: fn.basinSummary,
      flowing: fn.flowing,
      statusLabel: fn.statusLabel,
      selected: fn.selected,
      actionLabel: fn.actionLabel,
      accent: fn.accent,
    })),
    fountainShortTally: fm.shortTally,
    fountainTally: fm.tallyText,
    selectedFountainId: fm.selectedFountainId,
    burstFilter: pm.elementFilter,
    bursts: pm.entries.map((pb) => ({
      id: pb.id,
      element: pb.element,
      name: pb.name,
      shockRadiusM: pb.shockRadiusM,
      shockText: pb.shockText,
      deflectTag: pb.deflectTag,
      waveSummary: pb.waveSummary,
      counterSummary: pb.counterSummary,
      mastered: pb.mastered,
      selected: pb.selected,
      accent: pb.accent,
    })),
    burstTally: pm.tallyText,
    selectedBurstId: pm.selectedBurstId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      firmamentTab: tx('ui.books:fm_tab'),
      bastionTab: tx('ui.books:bs_tab'),
      wellspringTab: tx('ui.books:ws_tab'),
      leftTitle: tx('ui.books:ws_left_title'),
      rightTitle: tx('ui.books:ws_right_title'),
      fountainFilters: {
        all: tx('ui.books:ws_ff_all'),
        flowing: tx('ui.books:ws_ff_flowing'),
        dry: tx('ui.books:ws_ff_dry'),
      },
      burstFilters: {
        all: tx('ui.books:ws_bf_all'),
        solar: tx('ui.books:ws_bf_solar'),
        frost: tx('ui.books:ws_bf_frost'),
        storm: tx('ui.books:ws_bf_storm'),
        void: tx('ui.books:ws_bf_void'),
      },
      emptyFountain: tx('ui.books:ws_fn_empty'),
      emptyBurst: tx('ui.books:ws_pb_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onFirmamentMode: () => {
      kept.standingMode = 'firmament';
      bump();
    },
    onBastionMode: () => {
      kept.standingMode = 'bastion';
      bump();
    },
    onFountainFilter: (f) => {
      fm.onFilter(f);
    },
    onSelectFountain: (id) => {
      fm.onSelectFountain(id);
    },
    onBurstFilter: (el) => {
      pm.onElementFilter(el);
    },
    onSelectBurst: (id) => {
      pm.onSelectBurst(id);
    },
  };
}

function buildChronicleView(g: PlayGame, bump: () => void): ChronicleSpreadView {
  const st = getTowersChainsState();
  const filter = st.towerFilter;
  const tm = clockTowersModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedTowerId: st.selectedTowerId,
    onFilter: (f) => {
      setTowerFilter(f);
      bump();
    },
    onSelectTower: (id) => {
      selectClockTower(id);
      bump();
    },
  });
  const cm = astralChainsModel({
    flags: g.flags,
    elementFilter: st.chainFilter,
    selectedChainId: st.selectedChainId,
    onElementFilter: (el) => {
      setChainElementFilter(el);
      bump();
    },
    onSelectChain: (id) => {
      selectAstralChain(id);
      bump();
    },
  });

  return {
    towerFilter: tm.filter,
    towers: tm.entries.map((tw) => ({
      id: tw.id,
      name: tw.name,
      plazaLabel: tw.plazaLabel,
      chimeRadiusM: tw.chimeRadiusM,
      chimeText: tw.chimeText,
      craftSummary: tw.craftSummary,
      chiming: tw.chiming,
      statusLabel: tw.statusLabel,
      selected: tw.selected,
      actionLabel: tw.actionLabel,
      accent: tw.accent,
    })),
    towerShortTally: tm.shortTally,
    towerTally: tm.tallyText,
    selectedTowerId: tm.selectedTowerId,
    chainFilter: cm.elementFilter,
    chains: cm.entries.map((cn) => ({
      id: cn.id,
      element: cn.element,
      name: cn.name,
      reachM: cn.reachM,
      reachText: cn.reachText,
      lockSec: cn.lockSec,
      lockText: cn.lockText,
      bindTag: cn.bindTag,
      linkSummary: cn.linkSummary,
      sealSummary: cn.sealSummary,
      mastered: cn.mastered,
      selected: cn.selected,
      accent: cn.accent,
    })),
    chainTally: cm.tallyText,
    selectedChainId: cm.selectedChainId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      bastionTab: tx('ui.books:bs_tab'),
      wellspringTab: tx('ui.books:ws_tab'),
      chronicleTab: tx('ui.books:ch_tab'),
      leftTitle: tx('ui.books:ch_left_title'),
      rightTitle: tx('ui.books:ch_right_title'),
      towerFilters: {
        all: tx('ui.books:ch_tf_all'),
        chiming: tx('ui.books:ch_tf_chiming'),
        stilled: tx('ui.books:ch_tf_stilled'),
      },
      chainFilters: {
        all: tx('ui.books:ch_cf_all'),
        solar: tx('ui.books:ch_cf_solar'),
        frost: tx('ui.books:ch_cf_frost'),
        storm: tx('ui.books:ch_cf_storm'),
        void: tx('ui.books:ch_cf_void'),
      },
      emptyTower: tx('ui.books:ch_tw_empty'),
      emptyChain: tx('ui.books:ch_cn_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onBastionMode: () => {
      kept.standingMode = 'bastion';
      bump();
    },
    onWellspringMode: () => {
      kept.standingMode = 'wellspring';
      bump();
    },
    onTowerFilter: (f) => {
      tm.onFilter(f);
    },
    onSelectTower: (id) => {
      tm.onSelectTower(id);
    },
    onChainFilter: (el) => {
      cm.onElementFilter(el);
    },
    onSelectChain: (id) => {
      cm.onSelectChain(id);
    },
  };
}

function buildRequiemView(g: PlayGame, bump: () => void): RequiemSpreadView {
  const st = getMonumentsExecutionsState();
  const filter = st.monumentFilter;
  const mm = warMonumentsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedMonumentId: st.selectedMonumentId,
    onFilter: (f) => {
      setMonumentFilter(f);
      bump();
    },
    onSelectMonument: (id) => {
      selectWarMonument(id);
      bump();
    },
  });
  const em = executionBurstsModel({
    flags: g.flags,
    elementFilter: st.executionFilter,
    selectedExecutionId: st.selectedExecutionId,
    onElementFilter: (el) => {
      setExecutionFilter(el);
      bump();
    },
    onSelectExecution: (id) => {
      selectExecutionBurst(id);
      bump();
    },
  });

  return {
    monumentFilter: mm.filter,
    monuments: mm.entries.map((mn) => ({
      id: mn.id,
      name: mn.name,
      courtLabel: mn.courtLabel,
      auraRadiusM: mn.auraRadiusM,
      auraText: mn.auraText,
      auraSummary: mn.auraSummary,
      honored: mn.honored,
      statusLabel: mn.statusLabel,
      selected: mn.selected,
      actionLabel: mn.actionLabel,
      accent: mn.accent,
    })),
    monumentShortTally: mm.shortTally,
    monumentTally: mm.tallyText,
    selectedMonumentId: mm.selectedMonumentId,
    executionFilter: em.elementFilter,
    executions: em.entries.map((ex) => ({
      id: ex.id,
      element: ex.element,
      name: ex.name,
      radiusM: ex.radiusM,
      radiusText: ex.radiusText,
      verdictTag: ex.verdictTag,
      burstSummary: ex.burstSummary,
      finisherSummary: ex.finisherSummary,
      mastered: ex.mastered,
      selected: ex.selected,
      accent: ex.accent,
    })),
    executionTally: em.tallyText,
    selectedExecutionId: em.selectedExecutionId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      wellspringTab: tx('ui.books:ws_tab'),
      chronicleTab: tx('ui.books:ch_tab'),
      requiemTab: tx('ui.books:rq_tab'),
      leftTitle: tx('ui.books:rq_left_title'),
      rightTitle: tx('ui.books:rq_right_title'),
      monumentFilters: {
        all: tx('ui.books:rq_mf_all'),
        honored: tx('ui.books:rq_mf_honored'),
        unclaimed: tx('ui.books:rq_mf_unclaimed'),
      },
      executionFilters: {
        all: tx('ui.books:rq_ef_all'),
        solar: tx('ui.books:rq_ef_solar'),
        frost: tx('ui.books:rq_ef_frost'),
        storm: tx('ui.books:rq_ef_storm'),
        void: tx('ui.books:rq_ef_void'),
      },
      emptyMonument: tx('ui.books:rq_mn_empty'),
      emptyExecution: tx('ui.books:rq_ex_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onWellspringMode: () => {
      kept.standingMode = 'wellspring';
      bump();
    },
    onChronicleMode: () => {
      kept.standingMode = 'chronicle';
      bump();
    },
    onMonumentFilter: (f) => {
      mm.onFilter(f);
    },
    onSelectMonument: (id) => {
      mm.onSelectMonument(id);
    },
    onExecutionFilter: (el) => {
      em.onElementFilter(el);
    },
    onSelectExecution: (id) => {
      em.onSelectExecution(id);
    },
  };
}

function buildSolsticeView(g: PlayGame, bump: () => void): SolsticeSpreadView {
  const st = getPavilionsPulsesState();
  const filter = st.pavilionFilter;
  const pm = sanctuaryPavilionsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedPavilionId: st.selectedPavilionId,
    onFilter: (f) => {
      setPavilionFilter(f);
      bump();
    },
    onSelectPavilion: (id) => {
      selectSanctuaryPavilion(id);
      bump();
    },
  });
  const rm = resonancePulsesModel({
    flags: g.flags,
    elementFilter: st.pulseFilter,
    selectedPulseId: st.selectedPulseId,
    onElementFilter: (el) => {
      setPulseFilter(el);
      bump();
    },
    onSelectPulse: (id) => {
      selectResonancePulse(id);
      bump();
    },
  });

  return {
    pavilionFilter: pm.filter,
    pavilions: pm.entries.map((pv) => ({
      id: pv.id,
      name: pv.name,
      courtLabel: pv.courtLabel,
      auraRadiusM: pv.auraRadiusM,
      auraText: pv.auraText,
      auraSummary: pv.auraSummary,
      warmed: pv.warmed,
      statusLabel: pv.statusLabel,
      selected: pv.selected,
      actionLabel: pv.actionLabel,
      accent: pv.accent,
    })),
    pavilionShortTally: pm.shortTally,
    pavilionTally: pm.tallyText,
    selectedPavilionId: pm.selectedPavilionId,
    pulseFilter: rm.elementFilter,
    pulses: rm.entries.map((pw) => ({
      id: pw.id,
      element: pw.element,
      name: pw.name,
      radiusM: pw.radiusM,
      radiusText: pw.radiusText,
      pulseTag: pw.pulseTag,
      waveSummary: pw.waveSummary,
      effectSummary: pw.effectSummary,
      mastered: pw.mastered,
      selected: pw.selected,
      accent: pw.accent,
    })),
    pulseTally: rm.tallyText,
    selectedPulseId: rm.selectedPulseId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      chronicleTab: tx('ui.books:ch_tab'),
      requiemTab: tx('ui.books:rq_tab'),
      solsticeTab: tx('ui.books:sl_tab'),
      leftTitle: tx('ui.books:sl_left_title'),
      rightTitle: tx('ui.books:sl_right_title'),
      pavilionFilters: {
        all: tx('ui.books:sl_pf_all'),
        warmed: tx('ui.books:sl_pf_warmed'),
        sheltered: tx('ui.books:sl_pf_sheltered'),
      },
      pulseFilters: {
        all: tx('ui.books:sl_ef_all'),
        solar: tx('ui.books:sl_ef_solar'),
        frost: tx('ui.books:sl_ef_frost'),
        storm: tx('ui.books:sl_ef_storm'),
        void: tx('ui.books:sl_ef_void'),
      },
      emptyPavilion: tx('ui.books:sl_pv_empty'),
      emptyPulse: tx('ui.books:sl_pw_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onChronicleMode: () => {
      kept.standingMode = 'chronicle';
      bump();
    },
    onRequiemMode: () => {
      kept.standingMode = 'requiem';
      bump();
    },
    onPavilionFilter: (f) => {
      pm.onFilter(f);
    },
    onSelectPavilion: (id) => {
      pm.onSelectPavilion(id);
    },
    onPulseFilter: (el) => {
      rm.onElementFilter(el);
    },
    onSelectPulse: (id) => {
      rm.onSelectPulse(id);
    },
  };
}

function buildVesperView(g: PlayGame, bump: () => void): VesperSpreadView {
  const st = getSpiresSlashesState();
  const filter = st.spireFilter;
  const sm = celestialSpiresModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedSpireId: st.selectedSpireId,
    onFilter: (f) => {
      setSpireFilter(f);
      bump();
    },
    onSelectSpire: (id) => {
      selectCelestialSpire(id);
      bump();
    },
  });
  const pm = phantomSlashesModel({
    flags: g.flags,
    elementFilter: st.slashFilter,
    selectedSlashId: st.selectedSlashId,
    onElementFilter: (el) => {
      setSlashFilter(el);
      bump();
    },
    onSelectSlash: (id) => {
      selectPhantomSlash(id);
      bump();
    },
  });

  return {
    spireFilter: sm.filter,
    spires: sm.entries.map((sp) => ({
      id: sp.id,
      name: sp.name,
      cloisterLabel: sp.cloisterLabel,
      auraRadiusM: sp.auraRadiusM,
      auraText: sp.auraText,
      auraSummary: sp.auraSummary,
      lit: sp.lit,
      statusLabel: sp.statusLabel,
      selected: sp.selected,
      actionLabel: sp.actionLabel,
      accent: sp.accent,
    })),
    spireShortTally: sm.shortTally,
    spireTally: sm.tallyText,
    selectedSpireId: sm.selectedSpireId,
    slashFilter: pm.elementFilter,
    slashes: pm.entries.map((sl) => ({
      id: sl.id,
      element: sl.element,
      name: sl.name,
      radiusM: sl.radiusM,
      radiusText: sl.radiusText,
      cutTag: sl.cutTag,
      slashSummary: sl.slashSummary,
      effectSummary: sl.effectSummary,
      mastered: sl.mastered,
      selected: sl.selected,
      accent: sl.accent,
    })),
    slashTally: pm.tallyText,
    selectedSlashId: pm.selectedSlashId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      requiemTab: tx('ui.books:rq_tab'),
      solsticeTab: tx('ui.books:sl_tab'),
      vesperTab: tx('ui.books:vs_tab'),
      leftTitle: tx('ui.books:vs_left_title'),
      rightTitle: tx('ui.books:vs_right_title'),
      spireFilters: {
        all: tx('ui.books:vs_sf_all'),
        lit: tx('ui.books:vs_sf_lit'),
        unlit: tx('ui.books:vs_sf_unlit'),
      },
      slashFilters: {
        all: tx('ui.books:vs_ef_all'),
        solar: tx('ui.books:vs_ef_solar'),
        frost: tx('ui.books:vs_ef_frost'),
        storm: tx('ui.books:vs_ef_storm'),
        void: tx('ui.books:vs_ef_void'),
      },
      emptySpire: tx('ui.books:vs_sp_empty'),
      emptySlash: tx('ui.books:vs_sl_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onRequiemMode: () => {
      kept.standingMode = 'requiem';
      bump();
    },
    onSolsticeMode: () => {
      kept.standingMode = 'solstice';
      bump();
    },
    onSpireFilter: (f) => {
      sm.onFilter(f);
    },
    onSelectSpire: (id) => {
      sm.onSelectSpire(id);
    },
    onSlashFilter: (el) => {
      pm.onElementFilter(el);
    },
    onSelectSlash: (id) => {
      pm.onSelectSlash(id);
    },
  };
}

function buildAegisView(g: PlayGame, bump: () => void): AegisSpreadView {
  const st = getBraziersAegisState();
  const filter = st.brazierFilter;
  const bm = sanctuaryBraziersModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedBrazierId: st.selectedBrazierId,
    onFilter: (f) => {
      setBrazierFilter(f);
      bump();
    },
    onSelectBrazier: (id) => {
      selectSanctuaryBrazier(id);
      bump();
    },
  });
  const dm = aegisDomesModel({
    flags: g.flags,
    elementFilter: st.domeFilter,
    selectedDomeId: st.selectedDomeId,
    onElementFilter: (el) => {
      setDomeFilter(el);
      bump();
    },
    onSelectDome: (id) => {
      selectAegisDome(id);
      bump();
    },
  });

  return {
    brazierFilter: bm.filter,
    braziers: bm.entries.map((br) => ({
      id: br.id,
      name: br.name,
      terraceLabel: br.terraceLabel,
      auraRadiusM: br.auraRadiusM,
      auraText: br.auraText,
      auraSummary: br.auraSummary,
      kindled: br.kindled,
      statusLabel: br.statusLabel,
      selected: br.selected,
      actionLabel: br.actionLabel,
      accent: br.accent,
    })),
    brazierShortTally: bm.shortTally,
    brazierTally: bm.tallyText,
    selectedBrazierId: bm.selectedBrazierId,
    domeFilter: dm.elementFilter,
    domes: dm.entries.map((d) => ({
      id: d.id,
      element: d.element,
      name: d.name,
      radiusM: d.radiusM,
      radiusText: d.radiusText,
      domeTag: d.domeTag,
      shellSummary: d.shellSummary,
      effectSummary: d.effectSummary,
      mastered: d.mastered,
      selected: d.selected,
      accent: d.accent,
    })),
    domeTally: dm.tallyText,
    selectedDomeId: dm.selectedDomeId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      solsticeTab: tx('ui.books:sl_tab'),
      vesperTab: tx('ui.books:vs_tab'),
      aegisTab: tx('ui.books:ag_tab'),
      leftTitle: tx('ui.books:ag_left_title'),
      rightTitle: tx('ui.books:ag_right_title'),
      brazierFilters: {
        all: tx('ui.books:ag_bf_all'),
        kindled: tx('ui.books:ag_bf_kindled'),
        unlit: tx('ui.books:ag_bf_unlit'),
      },
      domeFilters: {
        all: tx('ui.books:ag_ef_all'),
        solar: tx('ui.books:ag_ef_solar'),
        frost: tx('ui.books:ag_ef_frost'),
        storm: tx('ui.books:ag_ef_storm'),
        void: tx('ui.books:ag_ef_void'),
      },
      emptyBrazier: tx('ui.books:ag_br_empty'),
      emptyDome: tx('ui.books:ag_dm_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onSolsticeMode: () => {
      kept.standingMode = 'solstice';
      bump();
    },
    onVesperMode: () => {
      kept.standingMode = 'vesper';
      bump();
    },
    onBrazierFilter: (f) => {
      bm.onFilter(f);
    },
    onSelectBrazier: (id) => {
      bm.onSelectBrazier(id);
    },
    onDomeFilter: (el) => {
      dm.onElementFilter(el);
    },
    onSelectDome: (id) => {
      dm.onSelectDome(id);
    },
  };
}

function buildBeaconView(g: PlayGame, bump: () => void): BeaconSpreadView {
  const st = getArchwaysVolleysState();
  const filter = st.archwayFilter;
  const am = sanctuaryArchwaysModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedArchwayId: st.selectedArchwayId,
    onFilter: (f) => {
      setArchwayFilter(f);
      bump();
    },
    onSelectArchway: (id) => {
      selectSanctuaryArchway(id);
      bump();
    },
  });
  const vm = starfallVolleysModel({
    flags: g.flags,
    elementFilter: st.volleyFilter,
    selectedVolleyId: st.selectedVolleyId,
    onElementFilter: (el) => {
      setVolleyFilter(el);
      bump();
    },
    onSelectVolley: (id) => {
      selectStarfallVolley(id);
      bump();
    },
  });

  return {
    archwayFilter: am.filter,
    archways: am.entries.map((ar) => ({
      id: ar.id,
      name: ar.name,
      pathLabel: ar.pathLabel,
      auraRadiusM: ar.auraRadiusM,
      auraText: ar.auraText,
      auraSummary: ar.auraSummary,
      consecrated: ar.consecrated,
      statusLabel: ar.statusLabel,
      selected: ar.selected,
      actionLabel: ar.actionLabel,
      accent: ar.accent,
    })),
    archwayShortTally: am.shortTally,
    archwayTally: am.tallyText,
    selectedArchwayId: am.selectedArchwayId,
    volleyFilter: vm.elementFilter,
    volleys: vm.entries.map((vl) => ({
      id: vl.id,
      element: vl.element,
      name: vl.name,
      radiusM: vl.radiusM,
      radiusText: vl.radiusText,
      volleyTag: vl.volleyTag,
      salvoSummary: vl.salvoSummary,
      effectSummary: vl.effectSummary,
      mastered: vl.mastered,
      selected: vl.selected,
      accent: vl.accent,
    })),
    volleyTally: vm.tallyText,
    selectedVolleyId: vm.selectedVolleyId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      vesperTab: tx('ui.books:vs_tab'),
      aegisTab: tx('ui.books:ag_tab'),
      beaconTab: tx('ui.books:bc_tab'),
      leftTitle: tx('ui.books:bc_left_title'),
      rightTitle: tx('ui.books:bc_right_title'),
      archwayFilters: {
        all: tx('ui.books:bc_af_all'),
        consecrated: tx('ui.books:bc_af_consecrated'),
        dormant: tx('ui.books:bc_af_dormant'),
      },
      volleyFilters: {
        all: tx('ui.books:bc_ef_all'),
        solar: tx('ui.books:bc_ef_solar'),
        frost: tx('ui.books:bc_ef_frost'),
        storm: tx('ui.books:bc_ef_storm'),
        void: tx('ui.books:bc_ef_void'),
      },
      emptyArchway: tx('ui.books:bc_ar_empty'),
      emptyVolley: tx('ui.books:bc_vl_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onVesperMode: () => {
      kept.standingMode = 'vesper';
      bump();
    },
    onAegisMode: () => {
      kept.standingMode = 'aegis';
      bump();
    },
    onArchwayFilter: (f) => {
      am.onFilter(f);
    },
    onSelectArchway: (id) => {
      am.onSelectArchway(id);
    },
    onVolleyFilter: (el) => {
      vm.onElementFilter(el);
    },
    onSelectVolley: (id) => {
      vm.onSelectVolley(id);
    },
  };
}

function buildEclipseView(g: PlayGame, bump: () => void): EclipseSpreadView {
  const st = getObelisksPillarsState();
  const filter = st.obeliskFilter;
  const om = covenantObelisksModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedObeliskId: st.selectedObeliskId,
    onFilter: (f) => {
      setObeliskFilter(f);
      bump();
    },
    onSelectObelisk: (id) => {
      selectCovenantObelisk(id);
      bump();
    },
  });
  const pm = novaPillarsModel({
    flags: g.flags,
    elementFilter: st.pillarFilter,
    selectedPillarId: st.selectedPillarId,
    onElementFilter: (el) => {
      setPillarFilter(el);
      bump();
    },
    onSelectPillar: (id) => {
      selectNovaPillar(id);
      bump();
    },
  });

  return {
    obeliskFilter: om.filter,
    obelisks: om.entries.map((ob) => ({
      id: ob.id,
      name: ob.name,
      siteLabel: ob.siteLabel,
      auraRadiusM: ob.auraRadiusM,
      auraText: ob.auraText,
      auraSummary: ob.auraSummary,
      sworn: ob.sworn,
      statusLabel: ob.statusLabel,
      selected: ob.selected,
      actionLabel: ob.actionLabel,
      accent: ob.accent,
    })),
    obeliskShortTally: om.shortTally,
    obeliskTally: om.tallyText,
    selectedObeliskId: om.selectedObeliskId,
    pillarFilter: pm.elementFilter,
    pillars: pm.entries.map((np) => ({
      id: np.id,
      element: np.element,
      name: np.name,
      radiusM: np.radiusM,
      radiusText: np.radiusText,
      novaTag: np.novaTag,
      beamSummary: np.beamSummary,
      effectSummary: np.effectSummary,
      mastered: np.mastered,
      selected: np.selected,
      accent: np.accent,
    })),
    pillarTally: pm.tallyText,
    selectedPillarId: pm.selectedPillarId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      aegisTab: tx('ui.books:ag_tab'),
      beaconTab: tx('ui.books:bc_tab'),
      eclipseTab: tx('ui.books:ec_tab'),
      leftTitle: tx('ui.books:ec_left_title'),
      rightTitle: tx('ui.books:ec_right_title'),
      obeliskFilters: {
        all: tx('ui.books:ec_of_all'),
        sworn: tx('ui.books:ec_of_sworn'),
        dormant: tx('ui.books:ec_of_dormant'),
      },
      pillarFilters: {
        all: tx('ui.books:ec_ef_all'),
        solar: tx('ui.books:ec_ef_solar'),
        frost: tx('ui.books:ec_ef_frost'),
        storm: tx('ui.books:ec_ef_storm'),
        void: tx('ui.books:ec_ef_void'),
      },
      emptyObelisk: tx('ui.books:ec_ob_empty'),
      emptyPillar: tx('ui.books:ec_np_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onAegisMode: () => {
      kept.standingMode = 'aegis';
      bump();
    },
    onBeaconMode: () => {
      kept.standingMode = 'beacon';
      bump();
    },
    onObeliskFilter: (f) => {
      om.onFilter(f);
    },
    onSelectObelisk: (id) => {
      om.onSelectObelisk(id);
    },
    onPillarFilter: (el) => {
      pm.onElementFilter(el);
    },
    onSelectPillar: (id) => {
      pm.onSelectPillar(id);
    },
  };
}

function buildHalcyonView(g: PlayGame, bump: () => void): HalcyonSpreadView {
  const st = getTreesVortexesState();
  const filter = st.treeFilter;
  const tm = lanternTreesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedTreeId: st.selectedTreeId,
    onFilter: (f) => {
      setTreeFilter(f);
      bump();
    },
    onSelectTree: (id) => {
      selectLanternTree(id);
      bump();
    },
  });
  const vm = celestialVortexesModel({
    flags: g.flags,
    elementFilter: st.vortexFilter,
    selectedVortexId: st.selectedVortexId,
    onElementFilter: (el) => {
      setVortexFilter(el);
      bump();
    },
    onSelectVortex: (id) => {
      selectCelestialVortex(id);
      bump();
    },
  });

  return {
    treeFilter: tm.filter,
    trees: tm.entries.map((tr) => ({
      id: tr.id,
      name: tr.name,
      groveLabel: tr.groveLabel,
      auraRadiusM: tr.auraRadiusM,
      auraText: tr.auraText,
      auraSummary: tr.auraSummary,
      bloomed: tr.bloomed,
      statusLabel: tr.statusLabel,
      selected: tr.selected,
      actionLabel: tr.actionLabel,
      accent: tr.accent,
    })),
    treeShortTally: tm.shortTally,
    treeTally: tm.tallyText,
    selectedTreeId: tm.selectedTreeId,
    vortexFilter: vm.elementFilter,
    vortexes: vm.entries.map((vx) => ({
      id: vx.id,
      element: vx.element,
      name: vx.name,
      radiusM: vx.radiusM,
      radiusText: vx.radiusText,
      pullTag: vx.pullTag,
      wellSummary: vx.wellSummary,
      effectSummary: vx.effectSummary,
      mastered: vx.mastered,
      selected: vx.selected,
      accent: vx.accent,
    })),
    vortexTally: vm.tallyText,
    selectedVortexId: vm.selectedVortexId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      beaconTab: tx('ui.books:bc_tab'),
      eclipseTab: tx('ui.books:ec_tab'),
      halcyonTab: tx('ui.books:hl_tab'),
      leftTitle: tx('ui.books:hl_left_title'),
      rightTitle: tx('ui.books:hl_right_title'),
      treeFilters: {
        all: tx('ui.books:hl_tf_all'),
        bloomed: tx('ui.books:hl_tf_bloomed'),
        slumbering: tx('ui.books:hl_tf_slumbering'),
      },
      vortexFilters: {
        all: tx('ui.books:hl_ef_all'),
        solar: tx('ui.books:hl_ef_solar'),
        frost: tx('ui.books:hl_ef_frost'),
        storm: tx('ui.books:hl_ef_storm'),
        void: tx('ui.books:hl_ef_void'),
      },
      emptyTree: tx('ui.books:hl_tr_empty'),
      emptyVortex: tx('ui.books:hl_vx_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onBeaconMode: () => {
      kept.standingMode = 'beacon';
      bump();
    },
    onEclipseMode: () => {
      kept.standingMode = 'eclipse';
      bump();
    },
    onTreeFilter: (f) => {
      tm.onFilter(f);
    },
    onSelectTree: (id) => {
      tm.onSelectTree(id);
    },
    onVortexFilter: (el) => {
      vm.onElementFilter(el);
    },
    onSelectVortex: (id) => {
      vm.onSelectVortex(id);
    },
  };
}

function buildSolariumView(g: PlayGame, bump: () => void): SolariumSpreadView {
  const st = getCairnsCometsState();
  const filter = st.cairnFilter;
  const cm = realmCairnsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedCairnId: st.selectedCairnId,
    onFilter: (f) => {
      setCairnFilter(f);
      bump();
    },
    onSelectCairn: (id) => {
      selectRealmCairn(id);
      bump();
    },
  });
  const fm = cometFallsModel({
    flags: g.flags,
    elementFilter: st.cometFilter,
    selectedCometId: st.selectedCometId,
    onElementFilter: (el) => {
      setCometFilter(el);
      bump();
    },
    onSelectComet: (id) => {
      selectCometFall(id);
      bump();
    },
  });

  return {
    cairnFilter: cm.filter,
    cairns: cm.entries.map((cr) => ({
      id: cr.id,
      name: cr.name,
      ridgeLabel: cr.ridgeLabel,
      auraRadiusM: cr.auraRadiusM,
      auraText: cr.auraText,
      auraSummary: cr.auraSummary,
      awakened: cr.awakened,
      statusLabel: cr.statusLabel,
      selected: cr.selected,
      actionLabel: cr.actionLabel,
      accent: cr.accent,
    })),
    cairnShortTally: cm.shortTally,
    cairnTally: cm.tallyText,
    selectedCairnId: cm.selectedCairnId,
    cometFilter: fm.elementFilter,
    comets: fm.entries.map((cf) => ({
      id: cf.id,
      element: cf.element,
      name: cf.name,
      radiusM: cf.radiusM,
      radiusText: cf.radiusText,
      dropTag: cf.dropTag,
      impactSummary: cf.impactSummary,
      effectSummary: cf.effectSummary,
      mastered: cf.mastered,
      selected: cf.selected,
      accent: cf.accent,
    })),
    cometTally: fm.tallyText,
    selectedCometId: fm.selectedCometId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      eclipseTab: tx('ui.books:ec_tab'),
      halcyonTab: tx('ui.books:hl_tab'),
      solariumTab: tx('ui.books:sr_tab'),
      leftTitle: tx('ui.books:sr_left_title'),
      rightTitle: tx('ui.books:sr_right_title'),
      cairnFilters: {
        all: tx('ui.books:sr_cf_all'),
        awakened: tx('ui.books:sr_cf_awakened'),
        quiet: tx('ui.books:sr_cf_quiet'),
      },
      cometFilters: {
        all: tx('ui.books:sr_ef_all'),
        solar: tx('ui.books:sr_ef_solar'),
        frost: tx('ui.books:sr_ef_frost'),
        storm: tx('ui.books:sr_ef_storm'),
        void: tx('ui.books:sr_ef_void'),
      },
      emptyCairn: tx('ui.books:sr_cr_empty'),
      emptyComet: tx('ui.books:sr_cm_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onEclipseMode: () => {
      kept.standingMode = 'eclipse';
      bump();
    },
    onHalcyonMode: () => {
      kept.standingMode = 'halcyon';
      bump();
    },
    onCairnFilter: (f) => {
      cm.onFilter(f);
    },
    onSelectCairn: (id) => {
      cm.onSelectCairn(id);
    },
    onCometFilter: (el) => {
      fm.onElementFilter(el);
    },
    onSelectComet: (id) => {
      fm.onSelectComet(id);
    },
  };
}

function buildMeridianView(g: PlayGame, bump: () => void): MeridianSpreadView {
  const st = getSundialsSealsState();
  const filter = st.sundialFilter;
  const dm = celestialSundialsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedSundialId: st.selectedSundialId,
    onFilter: (f) => {
      setSundialFilter(f);
      bump();
    },
    onSelectSundial: (id) => {
      selectCelestialSundial(id);
      bump();
    },
  });
  const sm = radiantSealsModel({
    flags: g.flags,
    elementFilter: st.sealFilter,
    selectedSealId: st.selectedSealId,
    onElementFilter: (el) => {
      setSealFilter(el);
      bump();
    },
    onSelectSeal: (id) => {
      selectRadiantSeal(id);
      bump();
    },
  });

  return {
    sundialFilter: dm.filter,
    sundials: dm.entries.map((dl) => ({
      id: dl.id,
      name: dl.name,
      terraceLabel: dl.terraceLabel,
      auraRadiusM: dl.auraRadiusM,
      auraText: dl.auraText,
      auraSummary: dl.auraSummary,
      aligned: dl.aligned,
      statusLabel: dl.statusLabel,
      selected: dl.selected,
      actionLabel: dl.actionLabel,
      accent: dl.accent,
    })),
    sundialShortTally: dm.shortTally,
    sundialTally: dm.tallyText,
    selectedSundialId: dm.selectedSundialId,
    sealFilter: sm.elementFilter,
    seals: sm.entries.map((sl) => ({
      id: sl.id,
      element: sl.element,
      name: sl.name,
      radiusM: sl.radiusM,
      radiusText: sl.radiusText,
      sealTag: sl.sealTag,
      ringSummary: sl.ringSummary,
      effectSummary: sl.effectSummary,
      mastered: sl.mastered,
      selected: sl.selected,
      accent: sl.accent,
    })),
    sealTally: sm.tallyText,
    selectedSealId: sm.selectedSealId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      halcyonTab: tx('ui.books:hl_tab'),
      solariumTab: tx('ui.books:sr_tab'),
      meridianTab: tx('ui.books:md_tab'),
      leftTitle: tx('ui.books:md_left_title'),
      rightTitle: tx('ui.books:md_right_title'),
      sundialFilters: {
        all: tx('ui.books:md_df_all'),
        aligned: tx('ui.books:md_df_aligned'),
        veiled: tx('ui.books:md_df_veiled'),
      },
      sealFilters: {
        all: tx('ui.books:md_ef_all'),
        solar: tx('ui.books:md_ef_solar'),
        frost: tx('ui.books:md_ef_frost'),
        storm: tx('ui.books:md_ef_storm'),
        void: tx('ui.books:md_ef_void'),
      },
      emptySundial: tx('ui.books:md_dl_empty'),
      emptySeal: tx('ui.books:md_sl_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onHalcyonMode: () => {
      kept.standingMode = 'halcyon';
      bump();
    },
    onSolariumMode: () => {
      kept.standingMode = 'solarium';
      bump();
    },
    onSundialFilter: (f) => {
      dm.onFilter(f);
    },
    onSelectSundial: (id) => {
      dm.onSelectSundial(id);
    },
    onSealFilter: (el) => {
      sm.onElementFilter(el);
    },
    onSelectSeal: (id) => {
      sm.onSelectSeal(id);
    },
  };
}

function buildAstrolabeView(g: PlayGame, bump: () => void): AstrolabeSpreadView {
  const st = getOrreriesHalosState();
  const filter = st.orreryFilter;
  const om = sanctuaryOrreriesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedOrreryId: st.selectedOrreryId,
    onFilter: (f) => {
      setOrreryFilter(f);
      bump();
    },
    onSelectOrrery: (id) => {
      selectSanctuaryOrrery(id);
      bump();
    },
  });
  const hm = sovereignHalosModel({
    flags: g.flags,
    elementFilter: st.haloFilter,
    selectedHaloId: st.selectedHaloId,
    onElementFilter: (el) => {
      setHaloFilter(el);
      bump();
    },
    onSelectHalo: (id) => {
      selectSovereignHalo(id);
      bump();
    },
  });

  return {
    orreryFilter: om.filter,
    orreries: om.entries.map((or) => ({
      id: or.id,
      name: or.name,
      siteLabel: or.siteLabel,
      auraRadiusM: or.auraRadiusM,
      auraText: or.auraText,
      auraSummary: or.auraSummary,
      aligned: or.aligned,
      statusLabel: or.statusLabel,
      selected: or.selected,
      actionLabel: or.actionLabel,
      accent: or.accent,
    })),
    orreryShortTally: om.shortTally,
    orreryTally: om.tallyText,
    selectedOrreryId: om.selectedOrreryId,
    haloFilter: hm.elementFilter,
    halos: hm.entries.map((hl) => ({
      id: hl.id,
      element: hl.element,
      name: hl.name,
      radiusM: hl.radiusM,
      radiusText: hl.radiusText,
      haloTag: hl.haloTag,
      crownSummary: hl.crownSummary,
      effectSummary: hl.effectSummary,
      mastered: hl.mastered,
      selected: hl.selected,
      accent: hl.accent,
    })),
    haloTally: hm.tallyText,
    selectedHaloId: hm.selectedHaloId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      solariumTab: tx('ui.books:sr_tab'),
      meridianTab: tx('ui.books:md_tab'),
      astrolabeTab: tx('ui.books:as_tab'),
      leftTitle: tx('ui.books:as_left_title'),
      rightTitle: tx('ui.books:as_right_title'),
      orreryFilters: {
        all: tx('ui.books:as_of_all'),
        aligned: tx('ui.books:as_of_aligned'),
        dormant: tx('ui.books:as_of_dormant'),
      },
      haloFilters: {
        all: tx('ui.books:as_ef_all'),
        solar: tx('ui.books:as_ef_solar'),
        frost: tx('ui.books:as_ef_frost'),
        storm: tx('ui.books:as_ef_storm'),
        void: tx('ui.books:as_ef_void'),
      },
      emptyOrrery: tx('ui.books:as_or_empty'),
      emptyHalo: tx('ui.books:as_hl_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onSolariumMode: () => {
      kept.standingMode = 'solarium';
      bump();
    },
    onMeridianMode: () => {
      kept.standingMode = 'meridian';
      bump();
    },
    onOrreryFilter: (f) => {
      om.onFilter(f);
    },
    onSelectOrrery: (id) => {
      om.onSelectOrrery(id);
    },
    onHaloFilter: (el) => {
      hm.onElementFilter(el);
    },
    onSelectHalo: (id) => {
      hm.onSelectHalo(id);
    },
  };
}

function buildPrismariumView(g: PlayGame, bump: () => void): PrismariumSpreadView {
  const st = getBeaconsBeamsState();
  const filter = st.beaconFilter;
  const bm = sanctuaryBeaconsModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedBeaconId: st.selectedBeaconId,
    onFilter: (f) => {
      setBeaconFilter(f);
      bump();
    },
    onSelectBeacon: (id) => {
      selectSanctuaryBeacon(id);
      bump();
    },
  });
  const pm = prismaticBeamsModel({
    flags: g.flags,
    elementFilter: st.beamElementFilter,
    selectedBeamId: st.selectedBeamId,
    onElementFilter: (el) => {
      setBeamElementFilter(el);
      bump();
    },
    onSelectBeam: (id) => {
      selectPrismaticBeam(id);
      bump();
    },
  });

  return {
    beaconFilter: bm.filter,
    beacons: bm.entries.map((bc) => ({
      id: bc.id,
      name: bc.name,
      siteLabel: bc.siteLabel,
      auraRadiusM: bc.auraRadiusM,
      auraText: bc.auraText,
      auraSummary: bc.auraSummary,
      lit: bc.lit,
      statusLabel: bc.statusLabel,
      selected: bc.selected,
      actionLabel: bc.actionLabel,
      accent: bc.accent,
    })),
    beaconShortTally: bm.shortTally,
    beaconTally: bm.tallyText,
    selectedBeaconId: bm.selectedBeaconId,
    beamFilter: pm.elementFilter,
    beams: pm.entries.map((b) => ({
      id: b.id,
      element: b.element,
      name: b.name,
      rangeM: b.rangeM,
      rangeText: b.rangeText,
      beamTag: b.beamTag,
      castSummary: b.castSummary,
      effectSummary: b.effectSummary,
      mastered: b.mastered,
      selected: b.selected,
      accent: b.accent,
    })),
    beamTally: pm.tallyText,
    selectedBeamId: pm.selectedBeamId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      meridianTab: tx('ui.books:md_tab'),
      astrolabeTab: tx('ui.books:as_tab'),
      prismariumTab: tx('ui.books:pm_tab'),
      leftTitle: tx('ui.books:pm_left_title'),
      rightTitle: tx('ui.books:pm_right_title'),
      beaconFilters: {
        all: tx('ui.books:pm_bf_all'),
        lit: tx('ui.books:pm_bf_lit'),
        unlit: tx('ui.books:pm_bf_unlit'),
      },
      beamFilters: {
        all: tx('ui.books:pm_ef_all'),
        solar: tx('ui.books:pm_ef_solar'),
        frost: tx('ui.books:pm_ef_frost'),
        storm: tx('ui.books:pm_ef_storm'),
        void: tx('ui.books:pm_ef_void'),
      },
      emptyBeacon: tx('ui.books:pm_bc_empty'),
      emptyBeam: tx('ui.books:pm_bm_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onMeridianMode: () => {
      kept.standingMode = 'meridian';
      bump();
    },
    onAstrolabeMode: () => {
      kept.standingMode = 'astrolabe';
      bump();
    },
    onBeaconFilter: (f) => {
      bm.onFilter(f);
    },
    onSelectBeacon: (id) => {
      bm.onSelectBeacon(id);
    },
    onBeamFilter: (el) => {
      pm.onElementFilter(el);
    },
    onSelectBeam: (id) => {
      pm.onSelectBeam(id);
    },
  };
}

function buildReliquariumView(g: PlayGame, bump: () => void): ReliquariumSpreadView {
  const st = getReliquariesGlyphsState();
  const filter = st.reliquaryFilter;
  const rm = sanctuaryReliquariesModel({
    flags: g.flags,
    dim: g.dim,
    filter,
    selectedReliquaryId: st.selectedReliquaryId,
    onFilter: (f) => {
      setReliquaryFilter(f);
      bump();
    },
    onSelectReliquary: (id) => {
      selectSanctuaryReliquary(id);
      bump();
    },
  });
  const gm = glyphCascadesModel({
    flags: g.flags,
    elementFilter: st.glyphElementFilter,
    selectedGlyphId: st.selectedGlyphId,
    onElementFilter: (el) => {
      setGlyphElementFilter(el);
      bump();
    },
    onSelectGlyph: (id) => {
      selectGlyphCascade(id);
      bump();
    },
  });

  return {
    reliquaryFilter: rm.filter,
    reliquaries: rm.entries.map((rq) => ({
      id: rq.id,
      name: rq.name,
      siteLabel: rq.siteLabel,
      auraRadiusM: rq.auraRadiusM,
      auraText: rq.auraText,
      auraSummary: rq.auraSummary,
      consecrated: rq.consecrated,
      statusLabel: rq.statusLabel,
      selected: rq.selected,
      actionLabel: rq.actionLabel,
      accent: rq.accent,
    })),
    reliquaryShortTally: rm.shortTally,
    reliquaryTally: rm.tallyText,
    selectedReliquaryId: rm.selectedReliquaryId,
    glyphFilter: gm.elementFilter,
    glyphs: gm.entries.map((gl) => ({
      id: gl.id,
      element: gl.element,
      name: gl.name,
      radiusM: gl.radiusM,
      radiusText: gl.radiusText,
      chainTag: gl.glyphTag,
      castSummary: gl.castSummary,
      effectSummary: gl.effectSummary,
      mastered: gl.mastered,
      selected: gl.selected,
      accent: gl.accent,
    })),
    glyphTally: gm.tallyText,
    selectedGlyphId: gm.selectedGlyphId,
    words: {
      atlasTab: tx('ui.books:atl_tab'),
      astrolabeTab: tx('ui.books:as_tab'),
      prismariumTab: tx('ui.books:pm_tab'),
      reliquariumTab: tx('ui.books:rg_tab'),
      leftTitle: tx('ui.books:rg_left_title'),
      rightTitle: tx('ui.books:rg_right_title'),
      reliquaryFilters: {
        all: tx('ui.books:rg_rf_all'),
        consecrated: tx('ui.books:rg_rf_consecrated'),
        sealed: tx('ui.books:rg_rf_sealed'),
      },
      glyphFilters: {
        all: tx('ui.books:rg_ef_all'),
        solar: tx('ui.books:rg_ef_solar'),
        frost: tx('ui.books:rg_ef_frost'),
        storm: tx('ui.books:rg_ef_storm'),
        void: tx('ui.books:rg_ef_void'),
      },
      emptyReliquary: tx('ui.books:rg_rq_empty'),
      emptyGlyph: tx('ui.books:rg_gl_empty'),
    },
    onAtlasMode: () => {
      kept.standingMode = 'atlas';
      bump();
    },
    onAstrolabeMode: () => {
      kept.standingMode = 'astrolabe';
      bump();
    },
    onPrismariumMode: () => {
      kept.standingMode = 'prismarium';
      bump();
    },
    onReliquaryFilter: (f) => {
      rm.onFilter(f);
    },
    onSelectReliquary: (id) => {
      rm.onSelectReliquary(id);
    },
    onGlyphFilter: (el) => {
      gm.onElementFilter(el);
    },
    onSelectGlyph: (id) => {
      gm.onSelectGlyph(id);
    },
  };
}

/** Where the journal was shut, kept between openings as the book is one book. */
const kept = {
  section: 'guide' as JournalSection, chapter: -1, step: -1,
  guideMode: 'tasks' as GuideMode,
  standingMode: 'standing' as StandingMode,
  twnGroup: 'all' as TownRosterGroup, twnRow: 0, twnScroll: 0,
  atlGroup: 'all' as AtlasRealmGroup, atlRow: 0, atlScroll: 0,
  jkRealm: 'sanctuary' as JukeboxRealm, jkRow: 0, jkScroll: 0,
  mrRow: 0, mrScroll: 0,
  crewMode: 'crew' as CrewMode, bldRelic: 0, bldTrial: 0,
  bpSlot: 'vanguard' as BuildArchetypeId,
  fpSlot: 'weapon' as ForgePlannerSlotId, fpRank: 3 as ForgeTemperRank, fpRev: -1,
  msGroup: 'all' as MilestoneGroup, msRow: 0, msScroll: 0,
  loreCat: 'sites' as LoreCategory, loreRow: 0, loreScroll: 0,
  rcpCat: 'weapons' as RecipeCategory, rcpOnlyReady: false, rcpRow: 0, rcpScroll: 0, rcpIng: -1,
  bstFilter: 'all' as BestiaryFilter, bstRow: 0, bstScroll: 0, bstDrop: 0, bstDropScroll: 0,
  encCat: 'all' as EncounterCategory, encRow: 0, encScroll: 0,
  ask: 0, bountyIdx: 0, people: 0, member: 0, memberSlot: null as number | null, index: -1,
  awkSpread: -1, awkRow: 0, awkScroll: 0, awkSkillEl: 'all' as CompendiumElementFilter,
  awkBossTab: 'bosses' as CompendiumBossTab, awkTrophyCat: 'all' as TrophyFilter,
};

export function journalView(g: PlayGame, bump: () => void): JournalView {
  const index = g.quests.index, m = journalModel(index, g.flags, g.rpg, g.inv);
  // the book opens at the page of the present step each time the present step has moved
  if (kept.index !== index) {
    kept.index = index;
    kept.chapter = Math.max(0, m.chapters.findIndex((c) => c.tasks.some((t) => t.state === 'cur')));
    kept.step = Math.max(0, m.chapters[kept.chapter].tasks.findIndex((t) => t.state === 'cur'));
  }
  const tr = g.quests.tracker();
  let n = 0;
  const chapters: GuideChapterView[] = m.chapters.map((c) => ({
    title: c.title,
    steps: c.tasks.map((t) => {
      const i = n++;
      const state = t.state === 'done' ? 'done' : t.state === 'cur' ? 'now' : i === index + 1 ? 'next' : 'later';
      return {
        title: t.title, state, hint: t.how, said: t.said,
        count: state === 'now' && tr.need > 1 ? { have: tr.have, need: tr.need, text: tx('ui.core:of', { n: tr.have, of: tr.need }) } : null,
        where: state === 'now' ? whereOf(g, i) : null,
        gives: state === 'done' ? null : tx('ui.books:gives', { n: givesOf(i) }),
      };
    }),
  }));

  const awk = buildAwakeningView(g, bump);
  const town = buildTownView(g);
  const recipes = buildRecipesView(g, bump);
  const bestiary = buildBestiaryView(g, bump);
  const encounters = buildEncounterGuideView(g, bump);
  const crucible = buildCrucibleBriefingView(g, bump);
  const townRoster = buildTownRosterView(g, bump);
  const atlas = buildAtlasView(g, bump);
  const jukebox = buildJukeboxPhotoView(g, bump);
  const shrines = buildShrinesPortalsView(g, bump);
  const reliquary = buildMarketReliquaryView(g, bump);
  const grimoire = buildInfusionGrimoireView(g, bump);
  const expeditions = buildExpeditionsView(g, bump);
  const vaults = buildVaultsWardsView(g, bump);
  const sanctum = buildSanctumView(g, bump);
  const atelier = buildAtelierView(g, bump);
  const armory = buildArmoryView(g, bump);
  const horizon = buildHorizonView(g, bump);
  const vanguard = buildVanguardView(g, bump);
  const zenith = buildZenithView(g, bump);
  const dominion = buildDominionView(g, bump);
  const firmament = buildFirmamentView(g, bump);
  const bastion = buildBastionView(g, bump);
  const wellspring = buildWellspringView(g, bump);
  const chronicle = buildChronicleView(g, bump);
  const requiem = buildRequiemView(g, bump);
  const solstice = buildSolsticeView(g, bump);
  const vesper = buildVesperView(g, bump);
  const aegis = buildAegisView(g, bump);
  const beacon = buildBeaconView(g, bump);
  const eclipse = buildEclipseView(g, bump);
  const halcyon = buildHalcyonView(g, bump);
  const solarium = buildSolariumView(g, bump);
  const meridian = buildMeridianView(g, bump);
  const astrolabe = buildAstrolabeView(g, bump);
  const prismarium = buildPrismariumView(g, bump);
  const reliquarium = buildReliquariumView(g, bump);
  const loadout = buildLoadoutView(g, bump);
  const buildPresets = buildPresetsSpreadView(g, bump);
  const forgePlanner = buildForgePlannerView(g, bump);
  const milestones = buildMilestonesView(g, bump);
  const lore = buildLoreCodexView(g, bump);

  const asked: AskedRowView[] = m.asked.map((a) => {
    const told = a.line === tx('ask.ui:told');
    const where = a.where ? (a.where.dim === g.dim ? away(g, a.where.x + 0.5, a.where.z + 0.5) : tx('realm:compass.in', { place: realmName(a.where.dim) })) : null;
    const first = a.carry[0];
    const all = a.carry.length > 0 && a.carry.every((c) => c.have >= c.need);
    const state: { text: string; c: Colour } = a.state !== 'open' ? { text: a.line ?? '', c: a.state === 'met' ? 'growth.dk' : 'ink.faded' }
      : first ? { text: tx('ui.core:of', { n: Math.min(first.have, first.need), of: first.need }), c: all ? 'growth.dk' : 'ink.faded' }
      : { text: where ?? '', c: 'ink.faded' };
    return {
      title: a.title, state, icon: a.icon, met: a.state === 'met', asker: tx('ui.books:for', { name: a.asker }), said: a.said, where,
      carry: a.carry.map((c) => ({ text: carryLine(a, c), have: c.have, need: c.need })),
      pay: tx('ui.books:pays', { pay: a.pay }),
      next: a.state === 'open' && a.carry.length ? tx('ui.books:give_at', { name: a.asker }) : told ? tx('ui.books:paid_at', { name: a.asker }) : null,
    };
  });
  const openBounties = town.bounties.filter((b) => b.state === 'active' || b.state === 'ready').length;
  const open = m.asked.filter((a) => a.state === 'open').length + openBounties;

  const peoples = m.standing.map((p) => {
    const next = p.opens.findIndex((o) => !o.open);
    return {
      name: p.name, holds: p.holds, notches: p.notches, notch: p.notch, toward: p.toward,
      notchText: tx('ui.core:of', { n: p.notch, of: p.notches }),
      rises: [...p.rises], falls: [...p.falls],
      opens: p.opens.map((o, i) => ({ text: o.text, state: o.open ? 'open' as const : i === next ? 'next' as const : 'later' as const })),
    };
  });

  const members = g.social.list();
  const crew: CrewPageView[] = members.map((q) => {
    const self = q.self, online = !q.lost && (q.flags < 0 || !(q.flags & PF_AWAY));
    const main = mainTree(self ? g.stats.sk : q.sk);
    const level = self ? g.stats.level : q.level;
    const worn = self ? [...g.inv.armor, g.inv.acc[0], g.inv.acc[1]].map((s) => s?.k ?? null) : q.armor.map((k) => k || null);
    return {
      seat: (q.slot % 8) + 1, name: q.name, self, online, fallen: online && g.social.state(q) === 'fallen', right: online ? String(level) : tx('ui.books:away'),
      lines: [
        { text: main ? tx('ui.books:level_job', { n: level, job: tx('skill.tree:' + main) }) : tx('ui.core:level', { n: level }), c: 'ink' as Colour },
        online ? { text: tx('realm:compass.in', { place: midLine(realmName(self ? g.dim : q.dim)) }), c: 'ink' as Colour } : { text: tx('ui.books:not_here'), c: 'ink.faded' as Colour },
      ],
      where: !self && online && q.placed && q.dim === g.dim ? away(g, q.x, q.z) : null,
      worn,
      wornNames: (self ? [...g.inv.armor, g.inv.acc[0], g.inv.acc[1]].flatMap((it) => it ? [itemName(it)] : []) : worn.flatMap((k) => k ? [item(k).name] : [])).join(', ') || tx('ui.books:worn_none'),
      trees: skillsModel(g.inv, g.stats, g.social.list(), q.slot, g.social.slot).trees.map((t) => ({
        icon: TREE_ICON[t.key], ranks: t.ranks, nodes: t.nodes.map((n) => n.rank), tip: tx(t.ranks === 1 ? 'ui.books:tree_ranks_1' : 'ui.books:tree_ranks', { tree: t.name, n: t.ranks }),
      })),
      body: { head: tonesOf(worn[0] ?? undefined), body: tonesOf(worn[1] ?? undefined), legs: tonesOf(worn[2] ?? undefined) },
    };
  });

  const clamp = (v: number, len: number): number => Math.max(0, Math.min(Math.max(0, len - 1), v));
  kept.chapter = clamp(kept.chapter, chapters.length);
  kept.step = clamp(kept.step, chapters[kept.chapter].steps.length);
  if (kept.awkSpread < 0) kept.awkSpread = clamp(awk.act - 1, AWAKENING_SPREADS);
  else kept.awkSpread = clamp(kept.awkSpread, AWAKENING_SPREADS);
  const awkRows = awakeningRowCount(awk.view, kept.awkSpread);
  kept.awkRow = clamp(kept.awkRow, awkRows);
  kept.awkScroll = Math.max(0, Math.min(Math.max(0, awkRows - AWAKENING_LIST_VISIBLE), kept.awkScroll));
  kept.ask = clamp(kept.ask, asked.length);
  if (!town.bounties.length) kept.bountyIdx = -1;
  else if (kept.bountyIdx >= town.bounties.length) kept.bountyIdx = town.bounties.length - 1;
  kept.people = clamp(kept.people, peoples.length);
  const bySlot = kept.memberSlot !== null ? members.findIndex((q) => q.slot === kept.memberSlot) : -1;
  kept.member = bySlot >= 0 ? bySlot : clamp(kept.member, crew.length);
  kept.memberSlot = members[kept.member]?.slot ?? null;

  return {
    section: kept.section, chapters, chapter: kept.chapter, step: kept.step,
    guideMode: kept.guideMode,
    onGuideMode: (mode) => { kept.guideMode = mode; bump(); },
    recipes,
    bestiary,
    encounters,
    crucible,
    awakening: awk.view, awakeningSpread: kept.awkSpread, awakeningRow: kept.awkRow, awakeningScroll: kept.awkScroll,
    onAwakeningRow: (i) => {
      const len = awakeningRowCount(awk.view, kept.awkSpread);
      kept.awkRow = clamp(i, len);
      if (kept.awkRow < kept.awkScroll) kept.awkScroll = kept.awkRow;
      else if (kept.awkRow >= kept.awkScroll + AWAKENING_LIST_VISIBLE) kept.awkScroll = kept.awkRow - AWAKENING_LIST_VISIBLE + 1;
      bump();
    },
    onAwakeningScroll: (d) => {
      const max = Math.max(0, awakeningRowCount(awk.view, kept.awkSpread) - AWAKENING_LIST_VISIBLE);
      kept.awkScroll = Math.max(0, Math.min(max, kept.awkScroll + d));
      bump();
    },
    town, bountyIdx: kept.bountyIdx,
    onBountyChoose: (i) => { kept.bountyIdx = i; bump(); },
    onBountyAction: (act, id) => { g.session?.send({ t: 'bounty', act, ...(id ? { id } : {}) }); bump(); },
    tonight: [...m.tonight, ...sitsAgreed(g.clock, m.tonight)].slice(0, 2).map((t) => tx('ui.books:tonight_stone', { stone: t.stone, sitter: t.sitter })),
    asked, ask: kept.ask, peoples, people: kept.people,
    standingMode: kept.standingMode,
    onStandingMode: (mode) => { kept.standingMode = mode; bump(); },
    townRoster,
    atlas,
    jukebox,
    shrines,
    reliquary,
    grimoire,
    expeditions,
    vaults,
    sanctum,
    atelier,
    armory,
    horizon,
    vanguard,
    zenith,
    dominion,
    firmament,
    bastion,
    wellspring,
    chronicle,
    requiem,
    solstice,
    vesper,
    aegis,
    beacon,
    eclipse,
    halcyon,
    solarium,
    meridian,
    astrolabe,
    prismarium,
    reliquarium,
    crew, member: kept.member,
    crewMode: kept.crewMode,
    onCrewMode: (mode) => { kept.crewMode = mode; bump(); },
    loadout,
    buildPresets,
    forgePlanner,
    milestones,
    lore,
    words: {
      tabs: [tx('win:guide'), tx('ui.books:awakening'), tx('ui.books:asked'), tx('ui.books:standing'), tx('ui.books:crew')],
      asked: tx('ui.books:asked'), open: open ? tx('ui.books:open', { n: open }) : null, none: NONE_YET(), tonight: tx('ui.books:tonight'),
      standing: tx('ui.books:standing'), raised: tx('ui.books:raised'), lowered: tx('ui.books:lowered'), opens: tx('ui.books:opens'),
      crew: tx('ui.books:crew'), level: tx('ui.books:level'), away: tx('ui.books:away'), worn: tx('ui.books:worn'), said: m.saidHead, skills: tx('ui.books:skills'),
    },
    onSection: (s) => { kept.section = s; bump(); },
    onPage: (i) => {
      if (kept.section === 'awakening') {
        kept.awkSpread = clamp(i, AWAKENING_SPREADS);
        kept.awkRow = 0;
        kept.awkScroll = 0;
      } else if (kept.section === 'standing') {
        kept.people = i;
      } else {
        kept.chapter = i;
        kept.step = chapters[i].steps.findIndex((s) => s.state === 'now');
        if (kept.step < 0) kept.step = 0;
      }
      bump();
    },
    onChoose: (i) => {
      if (kept.section === 'guide') kept.step = i;
      else if (kept.section === 'asked') { kept.bountyIdx = -1; kept.ask = i; }
      else if (kept.section === 'crew') { kept.member = i; kept.memberSlot = members[i]?.slot ?? null; }
      bump();
    },
  };
}

/** A name that opens with "The" read inside a line: "In the Living Ground". */
const midLine = (name: string): string => name.replace(/^The /, 'the ');

export function journalWindow(g: PlayGame): PlayWindow {
  let local = 0;
  const r = g.rpg.rev;
  return {
    name: 'journal', page: true,
    build: (ui: Ui): Node => journalScreen(journalView(g, () => { local++; ui.invalidate(); }), ui),
    // distances are read to 4 m, so a walk with the book open redraws it now and then and not every frame
    closed: sendClosed((op) => g.invc.send(op), true),
    rev: () => `${g.quests.index}|${g.quests.tracker().key}|${g.flags.size}|${r.asks}|${r.standing}|${r.held}|${r.town}|${r.pylons}|${r.landmarks}|${r.elders}|${r.progress}|${g.inv.rev}|${getPinnedRecipeRev()}|${getStudioRev()}|${getBuildPresetsRev()}|${getForgePlannerRev()}|${getCrucibleBriefingRev()}|${getShrinePortalGuideRev()}|${getMarketReliquaryRev()}|${getInfusionEchoRev()}|${getRuinsHazardsRev()}|${getChestsWardsRev()}|${getCampArtsRev()}|${getWorkshopsTethersRev()}|${getTrophiesArsenalRev()}|${getBeaconsDomainsRev()}|${getDocksWavesRev()}|${getCitadelSummonsRev()}|${getBridgesSigilsRev()}|${getObservatoriesMeteorsRev()}|${getGatesRiftsRev()}|${getFountainsBurstsRev()}|${getTowersChainsRev()}|${getMonumentsExecutionsRev()}|${getPavilionsPulsesRev()}|${getSpiresSlashesRev()}|${getBraziersAegisRev()}|${getArchwaysVolleysRev()}|${getObelisksPillarsRev()}|${getTreesVortexesRev()}|${getCairnsCometsRev()}|${getSundialsSealsRev()}|${getOrreriesHalosRev()}|${getBeaconsBeamsRev()}|${getReliquariesGlyphsRev()}|${g.social.rosterRev}|${g.dim}|${Math.round(g.player.x / 4)}|${Math.round(g.player.z / 4)}|${local}`,
  };
}

// ---- Known ----

type Sec = 'creatures' | 'matter' | 'places' | 'peoples' | 'old';
const SECS: Sec[] = ['creatures', 'matter', 'places', 'peoples', 'old'];
const SEC_ICON: Record<Sec, string> = { creatures: 'mark:creatures', matter: 'mark:matter', places: 'mark:map', peoples: 'mark:peoples', old: 'mark:old' };
/** The spreads of each section, in the book's order. */
const SPREADS: Record<Sec, string[]> = { creatures: ['creatures', 'eight', 'elders'], matter: ['matter'], places: ['places', 'sites', 'ground'], peoples: ['peoples'], old: ['old'] };
const BOSS_KEYS = new Set(BOSSES.map((b) => b.key));

/** The spread a subject stands in. */
function spreadOf(key: string): string {
  if (!key.includes(':')) return BOSS_KEYS.has(key) ? 'eight' : MOBS.get(key)?.elder ? 'elders' : 'creatures';
  const kind = key.split(':')[0];
  return kind === 'matter' || kind === 'material' ? 'matter' : kind === 'place' || kind === 'country' ? 'places' : kind === 'site' ? 'sites'
    : kind === 'people' ? 'peoples' : kind === 'old' ? 'old' : 'ground';
}

/** The pictures the kit draws for the codex's places and peoples, by subject. */
const PICTURE: Record<string, string> = {
  'place:0': 'mark:map', 'place:1': 'codex:map_stair', 'place:2': 'codex:place_island',
  'site:village': 'codex:place_village', 'site:ruin': 'codex:place_ruin', 'site:dungeon': 'codex:place_dungeon', 'site:cache1': 'codex:place_vault', 'site:cache2': 'codex:place_island',
  'people:householders': 'codex:people_house', 'people:sand': 'codex:people_sand', 'people:peopls': 'codex:people_arrival',
  'old:made_bait': 'codex:old_jar', 'old:old_bed': 'codex:map_bed', 'old:cutter_saw': 'codex:old_saw', 'old:ward_core': 'codex:old_core', 'old:pot_crystal': 'codex:old_pot',
  'matter:gold': 'gold_bar', 'matter:crystal': 'mana_crystal', 'matter:remains': 'elder_shade_remains', 'matter:great_remains': GREAT_REMAINS[0], 'old:token': 'ash_token',
};

/** A subject's picture: the creature's own, the kit's for a place or a people, else the thing it is named by. */
function iconOf(g: PlayGame, key: string): string {
  const has = (k: string): boolean => g.icons.pixels.has(k) || g.icons.has(k);
  if (!key.includes(':')) { const pic = 'codex:' + (MOBS.get(key)?.elder?.kind ?? key); return CODEX_ICONS[pic] ? pic : MOBS.has(key) ? 'mob:' + key : 'mark:creatures'; }
  if (PICTURE[key]) return PICTURE[key];
  const [kind, k] = key.split(':');
  if (kind === 'site' && k.startsWith('arena')) return 'codex:place_altar';
  if (kind === 'site' && k.endsWith('_store')) return 'codex:place_dungeon';
  for (const c of kind === 'material' ? [k + '_bar', k + '_ore', k] : [k]) if (has(c)) return c;
  return SEC_ICON[(SECS.find((sc) => SPREADS[sc].includes(spreadOf(key))) ?? 'old')];
}

/** Where Known was shut: it opens there again (DIRECTION, Codex: First). */
const shut = { section: 0, spread: 0, chosen: -1 };

export function knownView(g: PlayGame, bump: () => void): KnownView {
  const m = codexModel(g.flags, g.rpg, g.clock);
  const known = new Map(m.lists.flatMap((l) => l.subjects).map((sv) => [sv.key, sv]));
  const more = (n: number): string | null => (n <= 0 ? null : n === 1 ? tx('ui.books:more_1') : tx('ui.books:more_n', { n }));
  const entryOf = (subject: Subject): KnownEntry => {
    const sv = known.get(subject.key);
    const steps = sv ? sv.steps.filter((st) => st.text !== null).map((st) => st.text!) : [];
    const facts: KnownEntry['facts'] = [];
    let drop: KnownEntry['drop'] = null;
    const e = sv?.elder;
    if (e) {
      facts.push({ label: tx('ui.books:found'), text: tx('ui.books:site.' + e.site) });
      facts.push({ label: tx('ui.books:sort'), text: tx('ui.books:sort_' + e.sort) });
      if (e.killedDay !== null && e.sort === 1) facts.push({ label: tx('ui.books:killed'), text: tx('ui.books:day', { n: e.killedDay }) });
      else if (e.backIn) facts.push({ label: tx('ui.books:killed'), text: e.backIn === 1 ? tx('ui.books:back_1') : tx('ui.books:back_n', { n: e.backIn }) });
      if (g.flags.has(cxFlag(subject.key, 'kill'))) {
        drop = { label: tx('ui.books:drops'), thing: { icon: e.remains, tip: { lines: [{ text: item(e.remains).name, c: 'salt' }, { text: tx('ui.books:remains_tip'), c: 'root.4' }] } } };
      } else if (facts.length < 3) facts.push({ label: tx('ui.books:drops'), text: '?', c: 'ink.faded' });
    }
    return {
      key: subject.key, name: subject.name, icon: iconOf(g, subject.key), seen: !!sv, word: null, facts, drop, grids: [],
      steps, more: sv ? more(sv.steps.length - steps.length) : null, notes: sv?.notes ?? [], hint: null,
    };
  };
  const sections: KnownSection[] = SECS.map((sec) => ({
    key: sec, name: tx('ui.books:cx_sec.' + sec), icon: SEC_ICON[sec],
    spreads: SPREADS[sec].map((sp) => {
      const entries = SUBJECTS.filter((x) => spreadOf(x.key) === sp && (x.list === 'beast' || known.has(x.key))).map(entryOf).slice(0, 49);
      return {
        id: 'cx.' + sp, heading: tx('ui.books:cx_sp.' + sp), blurb: tx('ui.books:cx_bl.' + sp, {}),
        tally: tx('ui.core:of', { n: entries.filter((x) => x.seen).length, of: entries.length }), entries,
      };
    }),
  }));
  const firstSeen = (sec: number, sp: number): number => Math.max(0, sections[sec].spreads[sp].entries.findIndex((x) => x.seen));
  shut.section = Math.min(shut.section, sections.length - 1);
  shut.spread = Math.min(shut.spread, sections[shut.section].spreads.length - 1);
  const n = sections[shut.section].spreads[shut.spread].entries.length;
  if (shut.chosen < 0 || shut.chosen >= n) shut.chosen = firstSeen(shut.section, shut.spread);
  return {
    sections, section: shut.section, spread: shut.spread, chosen: shut.chosen,
    words: { notMet: tx('ui.books:not_met'), notFound: tx('ui.books:not_found'), moreAbove: tx('ui.books:more_above'), moreBelow: tx('ui.books:more_below') },
    onSection: (i) => { shut.section = i; shut.spread = 0; shut.chosen = firstSeen(i, 0); bump(); },
    onSpread: (i) => { shut.spread = i; shut.chosen = firstSeen(shut.section, i); bump(); },
    onTurn: (sec, sp) => { shut.section = sec; shut.spread = sp; shut.chosen = firstSeen(sec, sp); bump(); },
    onChoose: (i) => { shut.chosen = i; bump(); },
  };
}

export function knownWindow(g: PlayGame): PlayWindow {
  let local = 0;
  return {
    name: 'known', page: true,
    build: (ui: Ui): Node => knownScreen(knownView(g, () => { local++; ui.invalidate(); }), ui),
    closed: sendClosed((op) => g.invc.send(op), true),
    // the day matters to an older animal's "back in" line
    rev: () => `${g.flags.size}|${g.rpg.rev.elders}|${Math.floor(g.clock)}|${local}`,
  };
}
