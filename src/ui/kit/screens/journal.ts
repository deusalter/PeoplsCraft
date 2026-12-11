// The journal's mock on the kit page (section 6, Journal; docs/ui/WIRING.md 3.1, 3.2): the sample Guide, Awakening
// Compendium, asks + Living Town Bounty Board, peoples and crew read through the view the game fills (books/journal.ts).
import { count } from '../font/measure';
import { CREW } from '../sample/crew';
import { BOUNTIES, CHAPTERS, PEOPLES, PRESENT } from '../sample/journal';
import {
  type AskedRowView,
  type AwakeningCompendiumView,
  type BestiaryView,
  type BountyRowView,
  type CrewMode,
  type GuideChapterView,
  type GuideMode,
  type JournalSection,
  type LoadoutSpreadView,
  type PeopleSpreadView,
  type RecipeCodexView,
  type TownBoardView,
  journalScreen,
} from './books/journal';
import {
  BESTIARY_DROPS_VISIBLE,
  BESTIARY_LIST_VISIBLE,
  type BestiaryFilterKey,
  type BestiaryRowView,
  type BestiaryWords,
} from './books/bestiary';
import {
  AWAKENING_LIST_VISIBLE,
  type CompendiumBossTab,
  type CompendiumElementFilter,
  type CompendiumTrophyFilter,
  type CompendiumTrophyView,
  awakeningRowCount,
} from './books/awakening';
import {
  RECIPE_GUIDE_CATEGORIES,
  RECIPE_LIST_VISIBLE,
  type RecipeGuideCategory,
  type RecipeGuideEntryView,
  type RecipeGuideWords,
} from './books/recipes';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { BARE, type Tones } from './play/figure';

const STONE: Tones = ['stone.lt', 'stone.face', 'stone.sh'];

function chapters(present: typeof PRESENT): GuideChapterView[] {
  const p = present;
  const lastOfPresent = p.step === CHAPTERS[p.chapter].steps.length - 1;
  return CHAPTERS.map((ch, c) => ({
    title: ch.title,
    steps: ch.steps.map((st, i) => {
      const next = (c === p.chapter && i === p.step + 1) || (lastOfPresent && c === p.chapter + 1 && i === 0);
      const state = c < p.chapter || (c === p.chapter && i < p.step) ? 'done' : c === p.chapter && i === p.step ? 'now' : next ? 'next' : 'later';
      const have = state === 'done' ? st.need ?? 0 : state === 'now' ? p.have : 0;
      return {
        title: st.title, state, hint: st.hint, said: null, gives: st.gives ?? null, where: state === 'done' ? null : st.where ?? null,
        count: st.need ? { have, need: st.need, text: `${count(have)} of ${count(st.need)}` } : null,
      } as const;
    }),
  }));
}

const ASKED: AskedRowView[] = BOUNTIES.filter((b) => !b.barred).map((b) => ({
  title: b.task, icon: b.icon, asker: `For ${b.asker}`, said: b.telling, where: b.where ?? null,
  state: b.carry !== undefined ? { text: `${count(b.carry)} of ${count(b.n)}`, c: b.carry >= b.n ? 'growth.dk' : 'ink.faded' } : { text: b.where?.split(': ')[1] ?? 'open', c: 'ink.faded' },
  carry: b.carry !== undefined ? [{ text: `You carry ${count(b.carry)} of ${count(b.n)}`, have: b.carry, need: b.n }] : [],
  pay: b.pay ? `Pays {lees} ${count(b.pay)}` : 'Pays nothing in lees',
  next: b.carry !== undefined ? `Give it at ${b.asker}'s window` : null,
}));

const PEOPLE: PeopleSpreadView[] = PEOPLES.map((p, k) => ({
  name: p.name, holds: p.holds, notches: k ? 5 : 4, notch: p.notch, toward: p.toward, notchText: `${p.notch} of ${k ? 5 : 4}`,
  rises: p.rises.split(', '), falls: p.falls.split(', '),
  opens: [p.opens, 'Shops sell more', 'Asks pay more', 'Walkers by day', 'A telling of the stones'].slice(0, k ? 5 : 4)
    .map((text, i) => ({ text, state: i < p.notch ? 'open' : i === p.notch ? 'next' : 'later' } as const)),
}));

const SAMPLE_BOUNTIES: BountyRowView[] = [
  {
    id: 'hunt_gloomshade', title: 'Clear Night Tama', region: 'Living Ground', tier: 1, tierLine: 'Living Ground, Tier 1',
    state: 'ready', stateText: 'Ready', prog: 6, need: 6, progressText: 'Progress: 6 of 6',
    rewardText: 'Pays 80 lees, 90 practice', objectiveText: 'Defeat 6 Tama across the Living Ground.',
  },
  {
    id: 'gather_iron', title: 'Smelt Iron Stock', region: 'Living Ground', tier: 1, tierLine: 'Living Ground, Tier 1',
    state: 'active', stateText: 'Active', prog: 4, need: 8, progressText: 'Progress: 4 of 8',
    rewardText: 'Pays 60 lees, 70 practice', objectiveText: 'Gather 8 Iron Bar for the town stores.',
  },
  {
    id: 'hunt_sporeling', title: 'Thin Hollow Kavak', region: 'The Hollow', tier: 2, tierLine: 'The Hollow, Tier 2',
    state: 'offered', stateText: 'Posted', prog: 0, need: 5, progressText: 'Progress: 0 of 5',
    rewardText: 'Pays 140 lees, 160 practice', objectiveText: 'Defeat 5 Kavak inside the Hollow.',
  },
];

const SAMPLE_TOWN: TownBoardView = {
  rank: 2, rankName: 'Outpost', rankLine: 'Town Rank 2: Outpost',
  countsLine: '3 housed, 2 felled, Act 2', auraLine: 'Town aura: +5% life and harm',
  bounties: SAMPLE_BOUNTIES,
  emptyText: 'No bounties posted. Refresh the board.',
  acceptLabel: 'Accept', claimLabel: 'Claim', refreshLabel: 'Refresh', rewardLabel: 'Reward',
};

const SAMPLE_TROPHIES: CompendiumTrophyView[] = [
  {
    id: 'trophy_colossus', title: 'Vanahar', category: 'story', order: 1, tier: 1, tierTag: 'T1',
    kindLine: 'Story Boss, Tier 1', archetype: 'iron_horn', archetypeLabel: 'Iron Horn',
    accentColour: 'growth', coreColour: 'growth.dk', unlocked: true,
    auraLabel: 'Aura: +12 Max Life', auraBonusText: '+12 Max Life',
  },
  {
    id: 'trophy_maw', title: 'Maruhar', category: 'story', order: 2, tier: 1, tierTag: 'T1',
    kindLine: 'Story Boss, Tier 1', archetype: 'serpent_fang', archetypeLabel: 'Serpent Fang',
    accentColour: 'ember', coreColour: 'blood', unlocked: true,
    auraLabel: 'Aura: +4% Melee', auraBonusText: '+4% Melee',
  },
  {
    id: 'trophy_warden', title: 'Kankāl', category: 'story', order: 3, tier: 2, tierTag: 'T2',
    kindLine: 'Story Boss, Tier 2', archetype: 'bone_crest', archetypeLabel: 'Bone Crest',
    accentColour: 'arm', coreColour: 'ember.lt', unlocked: true,
    auraLabel: 'Aura: +5 Armour', auraBonusText: '+5 Armour',
  },
  {
    id: 'trophy_sporemother', title: 'Guhamāt', category: 'story', order: 4, tier: 2, tierTag: 'T2',
    kindLine: 'Story Boss, Tier 2', archetype: 'mire_skull', archetypeLabel: 'Mire Skull',
    accentColour: 'cyan.lt', coreColour: 'violet.dk', unlocked: true,
    auraLabel: 'Aura: +6% Stamina Regen', auraBonusText: '+6% Stamina Regen',
  },
  {
    id: 'trophy_regent', title: 'Jīmūt', category: 'story', order: 5, tier: 3, tierTag: 'T3',
    kindLine: 'Story Boss, Tier 3', archetype: 'tidal_trident', archetypeLabel: 'Tidal Trident',
    accentColour: 'arm.lt', coreColour: 'ember.hi', unlocked: true,
    auraLabel: 'Aura: +5% Glide Speed', auraBonusText: '+5% Glide Speed',
  },
  {
    id: 'trophy_luminarch', title: 'Ratan', category: 'story', order: 6, tier: 3, tierTag: 'T3',
    kindLine: 'Story Boss, Tier 3', archetype: 'prism_shard', archetypeLabel: 'Prism Shard',
    accentColour: 'rose.lt', coreColour: 'arm.lt', unlocked: false,
    auraLabel: 'Aura: +5% Crystal-work', auraBonusText: '+5% Crystal-work',
  },
  {
    id: 'trophy_hart', title: 'Kuranga', category: 'story', order: 7, tier: 4, tierTag: 'T4',
    kindLine: 'Story Boss, Tier 4', archetype: 'antler_crown', archetypeLabel: 'Antler Crown',
    accentColour: 'violet.lt', coreColour: 'clay.lt', unlocked: false,
    auraLabel: 'Aura: +5% Move Speed', auraBonusText: '+5% Move Speed',
  },
  {
    id: 'trophy_sovereign', title: 'Nihān', category: 'story', order: 8, tier: 4, tierTag: 'T4',
    kindLine: 'Story Boss, Tier 4', archetype: 'ember_mask', archetypeLabel: 'Ember Mask',
    accentColour: 'ember.lt', coreColour: 'ember', unlocked: false,
    auraLabel: 'Aura: +6% Resonance', auraBonusText: '+6% Resonance',
  },
  {
    id: 'trophy_eclipse', title: 'Veiled Eclipse', category: 'domain', order: 9, tier: 5, tierTag: 'T5',
    kindLine: 'Domain Boss, Tier 5', archetype: 'obsidian_blade', archetypeLabel: 'Obsidian Blade',
    accentColour: 'rose.dk', coreColour: 'ember.lt', unlocked: true,
    auraLabel: 'Aura: +4% Crit', auraBonusText: '+4% Crit',
  },
  {
    id: 'trophy_tempest', title: 'Vajra-Jīmūt', category: 'domain', order: 10, tier: 5, tierTag: 'T5',
    kindLine: 'Domain Boss, Tier 5', archetype: 'tempest_halberd', archetypeLabel: 'Tempest Halberd',
    accentColour: 'cyan.lt', coreColour: 'arm.lt', unlocked: true,
    auraLabel: 'Aura: +6% Ranged', auraBonusText: '+6% Ranged',
  },
  {
    id: 'trophy_glacies', title: 'Glacies Frost-Crown', category: 'domain', order: 11, tier: 5, tierTag: 'T5',
    kindLine: 'Domain Boss, Tier 5', archetype: 'frost_spire', archetypeLabel: 'Frost Spire',
    accentColour: 'cyan.lt', coreColour: 'arm.dk', unlocked: false,
    auraLabel: 'Aura: +8% Posture Break', auraBonusText: '+8% Posture Break',
  },
  {
    id: 'trophy_ignis', title: 'Ignis Solar-Forge', category: 'domain', order: 12, tier: 6, tierTag: 'T6',
    kindLine: 'Domain Boss, Tier 6', archetype: 'solar_halo', archetypeLabel: 'Solar Halo',
    accentColour: 'ember', coreColour: 'ember.hi', unlocked: false,
    auraLabel: 'Aura: +3% Life Leech', auraBonusText: '+3% Life Leech',
  },
  {
    id: 'trophy_void', title: 'Kāla-Nāsa', category: 'domain', order: 13, tier: 6, tierTag: 'T6',
    kindLine: 'Domain Boss, Tier 6', archetype: 'shattered_night_crown', archetypeLabel: 'Shattered Night Crown',
    accentColour: 'violet.dk', coreColour: 'cyan.lt', unlocked: false,
    auraLabel: 'Aura: +6% All Damage', auraBonusText: '+6% All Damage',
  },
];

const SAMPLE_AWAKENING: AwakeningCompendiumView = {
  acts: [
    {
      title: 'Act I: Living Ground', tally: '4 of 5', done: 4, total: 5,
      milestones: [
        { title: 'First Hearth', state: 'done', orderText: 'Step 1 of 20', guidance: 'Craft or place a workbench, or win your first fight.', rewardText: 'Gives 40 practice, Leaf Glider' },
        { title: 'First Skill Scroll', state: 'done', orderText: 'Step 2 of 20', guidance: 'Find a skill scroll in chests or ruins and use it.', rewardText: 'Gives 60 practice, Pays 40 lees' },
        { title: 'First Heavy Arm', state: 'done', orderText: 'Step 3 of 20', guidance: 'Craft or claim a named heavy-art weapon for RMB arts.', rewardText: 'Gives 80 practice, Gale-Vault Scroll' },
        { title: 'Canopy Breaker', state: 'done', orderText: 'Step 4 of 20', guidance: 'Lay a Vanahar Likeness on a Vanahar Altar and win.', rewardText: 'Gives 120 practice, +10 max life' },
        { title: 'Dune Breaker', state: 'now', orderText: 'Step 5 of 20', guidance: 'Lay a Maruhar Lure on a Maruhar Altar in the desert.', rewardText: 'Gives 180 practice, Ash Hound Whistle' },
      ],
    },
    {
      title: 'Act II: The Turn', tally: '0 of 5', done: 0, total: 5,
      milestones: [
        { title: 'The Turn', state: 'next', orderText: 'Step 6 of 20', guidance: 'Break the seal by defeating Kankāl at its altar.', rewardText: 'Gives 250 practice, +5% weapon damage' },
        { title: 'Into the Hollow', state: 'later', orderText: 'Step 7 of 20', guidance: 'Build a Hollow Gate from Kankāl Remains and step through.', rewardText: 'Gives 180 practice, 4x Zipline Post' },
        { title: 'Echo Bond', state: 'later', orderText: 'Step 8 of 20', guidance: 'Hold or equip your first companion echo trinket.', rewardText: 'Gives 160 practice, Pays 90 lees' },
        { title: 'Growing Arsenal', state: 'later', orderText: 'Step 9 of 20', guidance: 'Learn 5 distinct active skills from found scrolls.', rewardText: 'Gives 220 practice, +15% swap gain' },
        { title: 'Hollow Breaker', state: 'later', orderText: 'Step 10 of 20', guidance: 'Defeat Guhamāt at its altar deep in the Hollow.', rewardText: 'Gives 300 practice, +15 max life' },
      ],
    },
    {
      title: 'Act III: The Islands', tally: '0 of 5', done: 0, total: 5,
      milestones: [
        { title: 'Above the Clouds', state: 'later', orderText: 'Step 11 of 20', guidance: 'Build an Island Gate from Jīmūt Remains and step through.', rewardText: 'Gives 260 practice, Cloud-Strider Bridle' },
        { title: 'Full Regalia', state: 'later', orderText: 'Step 12 of 20', guidance: 'Wear a full 3-piece hero armour set.', rewardText: 'Gives 300 practice, +15% resonance gain' },
        { title: 'Reaction Mastery', state: 'later', orderText: 'Step 13 of 20', guidance: 'Trigger 3 elemental reactions or quick-swap strikes.', rewardText: 'Gives 280 practice, Pays 150 lees' },
        { title: 'Twin Skybreakers', state: 'later', orderText: 'Step 14 of 20', guidance: 'Defeat Jīmūt on the ground and Ratan on the Islands.', rewardText: 'Gives 400 practice, +8% weapon damage' },
        { title: 'Starfall Witness', state: 'later', orderText: 'Step 15 of 20', guidance: 'Claim a Fallen Star Shard or weather a Starfall crash.', rewardText: 'Gives 320 practice, Astral Skiff' },
      ],
    },
    {
      title: 'Act IV: The Seam', tally: '0 of 5', done: 0, total: 5,
      milestones: [
        { title: 'The Last Two', state: 'later', orderText: 'Step 16 of 20', guidance: 'Defeat Kuranga on Amāvassa and Nihān at a Cairn.', rewardText: 'Gives 600 practice, +25 max life' },
        { title: 'Grand Arsenal', state: 'later', orderText: 'Step 17 of 20', guidance: 'Learn 12 distinct active skills from world scrolls.', rewardText: 'Gives 500 practice, +10% weapon damage' },
        { title: 'Sundered Moon', state: 'later', orderText: 'Step 18 of 20', guidance: 'Defeat Khanda-Candra inside the Sundered Moon Domain.', rewardText: 'Gives 800 practice, +10% crit chance' },
        { title: 'Eye of the Tempest', state: 'later', orderText: 'Step 19 of 20', guidance: 'Defeat Vajra-Jīmūt inside the Tempest Eye Domain.', rewardText: 'Gives 900 practice, +10% strike speed' },
        { title: 'Solar Crucible', state: 'later', orderText: 'Step 20 of 20', guidance: 'Defeat Sūrya-Kund inside the Solar Crucible Domain.', rewardText: 'Gives 1200 practice, +40 max life' },
      ],
    },
  ],
  bonusesText: '+10 max life',
  skills: {
    learned: 3, total: 36,
    elemFilter: 'all',
    elemCounts: { ember: { learned: 1, total: 9 }, storm: { learned: 2, total: 9 }, rift: { learned: 0, total: 9 }, frost: { learned: 0, total: 9 } },
    items: [
      {
        key: 'root_snare', name: 'Root-Snare', element: 'storm', tierText: 'Tier 1', costText: 'Arm cost: 12', cdText: 'Cooldown: 8 s',
        metaText: 'T1, 12 Arm, 8s', status: 'equipped', scrollName: 'Root-Snare Scroll',
        desc: 'Erupts thorny root spires in a ring that lift, pin and loosen nearby foes.',
        reactions: [
          { partner: 'ember', partnerName: 'Ember', name: 'Overload Nova', line: 'Ember: Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Gravity Arc', line: 'Rift: Gravity Arc' },
          { partner: 'frost', partnerName: 'Frost', name: 'Superconduct', line: 'Frost: Superconduct' },
        ],
      },
      {
        key: 'gale_vault', name: 'Gale-Vault', element: 'storm', tierText: 'Tier 1', costText: 'Arm cost: 10', cdText: 'Cooldown: 7 s',
        metaText: 'T1, 10 Arm, 7s', status: 'learned', scrollName: 'Gale-Vault Scroll',
        desc: 'Launches high into the air, refreshes wings and blasts foes below.',
        reactions: [
          { partner: 'ember', partnerName: 'Ember', name: 'Overload Nova', line: 'Ember: Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Gravity Arc', line: 'Rift: Gravity Arc' },
          { partner: 'frost', partnerName: 'Frost', name: 'Superconduct', line: 'Frost: Superconduct' },
        ],
      },
      {
        key: 'ember_brand', name: 'Ember-Brand', element: 'ember', tierText: 'Tier 2', costText: 'Arm cost: 12', cdText: 'Cooldown: 8 s',
        metaText: 'T2, 12 Arm, 8s', status: 'learned', scrollName: 'Ember-Brand Scroll',
        desc: 'Brands an aimed foe for a delayed fiery shockwave around the target.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm: Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift: Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost: Thermal Shatter' },
        ],
      },
      {
        key: 'frost_ring', name: 'Rime-Nova', element: 'frost', tierText: 'Tier 2', costText: 'Arm cost: 14', cdText: 'Cooldown: 10 s',
        metaText: 'T2, 14 Arm, 10s', status: 'pack', scrollName: 'Rime-Nova Scroll',
        desc: 'Erupts a crystalline rime ring that pins and loosens every nearby foe.',
        reactions: [
          { partner: 'ember', partnerName: 'Ember', name: 'Thermal Shatter', line: 'Ember: Thermal Shatter' },
          { partner: 'storm', partnerName: 'Storm', name: 'Superconduct', line: 'Storm: Superconduct' },
          { partner: 'rift', partnerName: 'Rift', name: 'Crystal Collapse', line: 'Rift: Crystal Collapse' },
        ],
      },
      {
        key: 'lunar_rift', name: 'Lunar-Rift', element: 'rift', tierText: 'Tier 6', costText: 'Arm cost: 24', cdText: 'Cooldown: 12 s',
        metaText: 'T6, 24 Arm, 12s', status: 'unlearned', scrollName: 'Lunar-Rift Scroll',
        desc: 'Blinks forward leaving 3 suspended crescent rifts that cleave after a beat.',
        reactions: [
          { partner: 'ember', partnerName: 'Ember', name: 'Eclipse Detonation', line: 'Ember: Eclipse Detonation' },
          { partner: 'storm', partnerName: 'Storm', name: 'Gravity Arc', line: 'Storm: Gravity Arc' },
          { partner: 'frost', partnerName: 'Frost', name: 'Crystal Collapse', line: 'Frost: Crystal Collapse' },
        ],
      },
    ],
  },
  reactions: {
    items: [
      { name: 'Eclipse Detonation', pair: ['ember', 'rift'], desc: 'Implodes around the target, loosening armour for heavy burst damage.' },
      { name: 'Gravity Arc', pair: ['storm', 'rift'], desc: 'Pulls nearby foes inward and chains arc lightning across up to 4 targets.' },
      { name: 'Overload Nova', pair: ['ember', 'storm'], desc: 'Volatile blast that launches foes skyward and sets them burning.' },
      { name: 'Thermal Shatter', pair: ['frost', 'ember'], desc: 'Brittle fracture dealing a heavy critical shatter with strong knockback.' },
      { name: 'Superconduct', pair: ['frost', 'storm'], desc: 'Frost-arc surge across up to 4 foes that pins and loosens defences.' },
      { name: 'Crystal Collapse', pair: ['frost', 'rift'], desc: 'Collapsing prism burst firing 4 piercing crystal splinters outward.' },
    ],
  },
  bosses: {
    defeated: 2, total: 12,
    items: [
      { name: 'Vanahar', realm: 'The Living Ground', defeated: true, unlockNote: 'Joining Bench, Vanahar Remains, and +10 max life.', isDomain: false },
      { name: 'Maruhar', realm: 'The Living Ground', defeated: true, unlockNote: 'Maruhar Furnace, Jalit smelting, and Ash Hound Whistle.', isDomain: false },
      { name: 'Kankāl', realm: 'The Living Ground', defeated: false, unlockNote: 'The Turn, Hollow Gate, Seam Veins, and +5% weapon damage.', isDomain: false },
      { name: 'Guhamāt', realm: 'The Hollow', defeated: false, unlockNote: 'Guhamāt Furnace, Tala smelting, and +15 max life.', isDomain: false },
      { name: 'Jīmūt', realm: 'The Living Ground', defeated: false, unlockNote: 'Island Gate, storm materials, and sky travel access.', isDomain: false },
      { name: 'Ratan', realm: 'The Islands', defeated: false, unlockNote: 'Ratan Furnace, Patik smelting, and +8% damage with Jīmūt.', isDomain: false },
      { name: 'Kuranga', realm: 'The Living Ground', defeated: false, unlockNote: 'Kuranga Furnace, Gahan bars, and moon-sliver gear.', isDomain: false },
      { name: 'Nihān', realm: 'The Living Ground', defeated: false, unlockNote: 'Cairn gear, Nihān Remains, and +25 max life with Kuranga.', isDomain: false },
      { name: 'Khanda-Candra', realm: 'Sundered Moon Domain', defeated: false, unlockNote: 'Mythic moon relics, +10% crit, and +10% resonance gain.', isDomain: true },
      { name: 'Vajra-Jīmūt', realm: 'Tempest Eye Domain', defeated: false, unlockNote: 'Vajra storm spear drops and +10% strike speed.', isDomain: true },
      { name: 'Sūrya-Kund', realm: 'Solar Crucible Domain', defeated: false, unlockNote: 'Crucible maul drops, +40 max life, and +12% weapon damage.', isDomain: true },
      { name: 'Nāga-Sīta', realm: 'Glacial Spire Domain', defeated: false, unlockNote: 'Glacial halberd drops and permafrost domain mastery.', isDomain: true },
    ],
  },
  trophies: {
    activeTab: 'bosses',
    catFilter: 'all',
    unlocked: 7,
    total: 13,
    storyUnlocked: 5,
    storyTotal: 8,
    domainUnlocked: 2,
    domainTotal: 5,
    tally: '7 of 13',
    countsLine: 'Story 5/8, Domain 2/5',
    auraSummary: SAMPLE_TROPHIES.filter((t) => t.unlocked).map((t) => t.auraBonusText).join(', '),
    hasAuras: true,
    items: SAMPLE_TROPHIES,
  },
  words: {
    state: { done: 'Done', now: 'Current', next: 'Up next', later: 'Ahead' },
    reward: 'Reward', bonuses: 'Bonuses earned', noBonuses: 'None earned yet',
    totalLine: 'Progress: 4 of 20', nextLine: 'Next: Dune Breaker',
    skillsTitle: 'Active Skills', skillsTally: '3 of 36',
    elem: { ember: 'Ember', storm: 'Storm', rift: 'Rift', frost: 'Frost' },
    skStatus: { equipped: 'Equipped', learned: 'Learned', pack: 'Scroll in pack', unlearned: 'Not yet learned' },
    scrollLabel: 'Taught by', skillHint: 'Press B to cast, N to cycle learned skills.',
    reactionsTitle: 'Elemental Reactions', reactionsTally: '6',
    rxnCountLine: 'Reactions triggered: 4', introCountLine: 'Swap strikes: 2',
    effectLabel: 'Combat effect', triggerLabel: 'How to trigger',
    triggerHow: 'Prime a foe with one element, then swap weapons or cast another element.',
    bossesTitle: 'Boss Checklist', bossesTally: '2 of 12',
    eightKind: 'Great Feeder', domainKind: 'Domain Duel',
    defeated: 'Defeated', remaining: 'Remaining',
    unlocksLabel: 'Unlocks', bossSummary: 'Eight: 2 of 8, Domains: 0 of 4',
    moreAbove: 'More above', moreBelow: 'More below',
    allElem: 'All', learnedSummary: '3 learned, 33 unseen', synergyLabel: 'Elemental Synergy',
    equipLabel: 'Equip', equippedLabel: 'Equipped', cycleLabel: 'Cycle',
    bossTabLabel: 'Bosses', trophyTabLabel: 'Trophies', trophyTitle: 'Trophy Hall',
    trophyAll: 'All', trophyStory: 'Story', trophyDomain: 'Domain',
    trophyUnlocked: 'Unlocked', trophyLocked: 'Undiscovered', sanctuaryAurasLabel: 'Sanctuary Auras',
  },
};

const SAMPLE_RECIPE_ENTRIES: RecipeGuideEntryView[] = [
  {
    recipeIndex: 1, outKey: 'blade', outName: 'Ember-Fang Katana', outCount: 1, rarity: 3,
    category: 'weapons', station: 'anvil', stationName: 'Anvil', canCraft: false,
    ingredients: [
      { key: 'cinder_bar', name: 'Jalit Bar', need: 6, have: 4, enough: false, source: 'Smelt Jalit Ore at a Maruhar Furnace.' },
      { key: 'ember_dust', name: 'Ember Dust', need: 8, have: 12, enough: true, source: 'Dropped by Angar and Dahaga in the Sand Country.' },
      { key: 'iron_bar', name: 'Iron Bar', need: 4, have: 9, enough: true, source: 'Smelt Iron Ore in any furnace.' },
    ],
  },
  {
    recipeIndex: 2, outKey: 'blade', outName: 'Iron Broadsword', outCount: 1, rarity: 1,
    category: 'weapons', station: 'anvil', stationName: 'Anvil', canCraft: true,
    ingredients: [
      { key: 'iron_bar', name: 'Iron Bar', need: 6, have: 9, enough: true, source: 'Smelt Iron Ore in any furnace.' },
      { key: 'stick', name: 'Stick', need: 2, have: 14, enough: true, source: 'Craft by hand from any planks.' },
    ],
  },
  {
    recipeIndex: 3, outKey: 'bow', outName: 'Gale-String Longbow', outCount: 1, rarity: 2,
    category: 'weapons', station: 'workbench', stationName: 'Workbench', canCraft: false,
    ingredients: [
      { key: 'lumenite', name: 'Hīrak', need: 4, have: 2, enough: false, source: 'Mine Hīrak Ore deep underground with an iron pick.' },
      { key: 'feather', name: 'Storm Plume', need: 6, have: 3, enough: false, source: 'Dropped by Vihanga on the Islands and tempest flyers.' },
      { key: 'weave', name: 'Crystal Fiber', need: 4, have: 7, enough: true, source: 'Craft at the Workbench from Plant Fiber and Crystal.' },
    ],
  },
  {
    recipeIndex: 4, outKey: 'ingot', outName: 'Skydancer Plume-Helm', outCount: 1, rarity: 3,
    category: 'hero_armor', station: 'anvil', stationName: 'Anvil', canCraft: false,
    ingredients: [
      { key: 'aether_bar', name: 'Ākās Bar', need: 5, have: 2, enough: false, source: 'Smelt Ākās Ore found across the floating Islands.' },
      { key: 'feather', name: 'Storm Plume', need: 4, have: 3, enough: false, source: 'Dropped by Vihanga on the Islands and tempest flyers.' },
    ],
  },
  {
    recipeIndex: 5, outKey: 'feather', outName: 'Tempest Glide-Wings', outCount: 1, rarity: 3,
    category: 'wings_mobility', station: 'tinker', stationName: 'Tinker Bench', canCraft: false,
    ingredients: [
      { key: 'feather', name: 'Storm Plume', need: 8, have: 3, enough: false, source: 'Dropped by Vihanga on the Islands and tempest flyers.' },
      { key: 'mana_crystal', name: 'Crystal', need: 6, have: 8, enough: true, source: 'Mine crystal veins or claim from sealed stores.' },
      { key: 'iron_bar', name: 'Iron Bar', need: 4, have: 9, enough: true, source: 'Smelt Iron Ore in any furnace.' },
    ],
  },
  {
    recipeIndex: 6, outKey: 'flask_crit', outName: 'Flask of Precision', outCount: 2, rarity: 2,
    category: 'flasks_alchemy', station: 'alchemy', stationName: 'Alchemy Stand', canCraft: true,
    ingredients: [
      { key: 'mana_crystal', name: 'Crystal', need: 2, have: 8, enough: true, source: 'Mine crystal veins or claim from sealed stores.' },
      { key: 'ember_dust', name: 'Ember Dust', need: 3, have: 12, enough: true, source: 'Dropped by Angar and Dahaga in the Sand Country.' },
    ],
  },
  {
    recipeIndex: 7, outKey: 'warden_bell', outName: 'Hollow Gate Frame', outCount: 4, rarity: 3,
    category: 'relics_stations', station: 'workbench', stationName: 'Workbench', canCraft: false,
    ingredients: [
      { key: 'umbrite_bar', name: 'Antar Bar', need: 6, have: 2, enough: false, source: 'Smelt Antar Ore dug from Seam veins after The Turn.' },
      { key: 'heartroot', name: 'Vanahar Remains', need: 1, have: 1, enough: true, source: 'Dropped by the Vanahar at its woodland altar.' },
    ],
  },
];

const SAMPLE_RECIPE_WORDS: RecipeGuideWords = {
  title: 'Recipes',
  tasksTab: 'Tasks',
  recipesTab: 'Recipes',
  bestiaryTab: 'Bosses',
  readyFilter: 'Ready',
  stationLabel: 'Station',
  readyTag: 'Ready',
  missingTag: 'Missing',
  ingredientsHead: 'Ingredients',
  packHead: 'Pack',
  sourceHead: 'Source: {item}',
  sourceFallback: 'Gathered or forged in the world.',
  emptyReady: 'No craftable recipes in this group yet.',
  moreAbove: 'More above',
  moreBelow: 'More below',
  cats: {
    weapons: 'Weapons',
    hero_armor: 'Hero Armor',
    wings_mobility: 'Wings & Mobility',
    flasks_alchemy: 'Flasks & Alchemy',
    relics_stations: 'Relics & Stations',
  },
  catShort: {
    weapons: 'Weapons',
    hero_armor: 'Armor',
    wings_mobility: 'Wings',
    flasks_alchemy: 'Flasks',
    relics_stations: 'Relics',
  },
};

const SAMPLE_BESTIARY_ITEMS: BestiaryRowView[] = [
  {
    id: 'b_colossus', name: 'Vanahar', category: 'story', tier: 1, tierTag: 'T1',
    realmLabel: 'Living Ground', summonHint: 'Lay a Vanahar Likeness on a Vanahar Altar in the woods.',
    traitLine: 'Growth, weak: Fire, Edge', auraLine: 'Aura: +12 Max Life',
    seen: true, defeated: true, kills: 2, killsTag: 'x2', iconKey: 'heartroot',
    drops: [
      { itemKey: 'heartroot', name: 'Vanahar Remains', rarity: 3, rateText: '100%', isTrophy: false, owned: 2, ownedText: 'x2' },
      { itemKey: 'trophy_colossus', name: 'Iron Horn Trophy', rarity: 4, rateText: 'Trophy', isTrophy: true, owned: 1, ownedText: 'x1' },
      { itemKey: 'oak_log', name: 'Root Timber', rarity: 1, rateText: '100%', isTrophy: false, owned: 18, ownedText: 'x18' },
      { itemKey: 'iron_bar', name: 'Iron Bar', rarity: 1, rateText: '60%', isTrophy: false, owned: 9, ownedText: 'x9' },
      { itemKey: 'salve', name: 'Heartwood Salve', rarity: 2, rateText: '45%', isTrophy: false, owned: 5, ownedText: 'x5' },
      { itemKey: 'blade', name: 'Briar Fang', rarity: 3, rateText: '25%', isTrophy: false, owned: 0, ownedText: '0' },
    ],
  },
  {
    id: 'b_maw', name: 'Maruhar', category: 'story', tier: 1, tierTag: 'T1',
    realmLabel: 'Living Ground', summonHint: 'Lay a Maruhar Lure on a desert altar in Sand Country.',
    traitLine: 'Grit, weak: Weight, Loose', auraLine: 'Aura: +4% Melee',
    seen: true, defeated: true, kills: 1, killsTag: 'x1', iconKey: 'ember_dust',
    drops: [
      { itemKey: 'cinder_bar', name: 'Jalit Ore', rarity: 2, rateText: '100%', isTrophy: false, owned: 6, ownedText: 'x6' },
      { itemKey: 'trophy_maw', name: 'Serpent Fang Trophy', rarity: 4, rateText: 'Trophy', isTrophy: true, owned: 1, ownedText: 'x1' },
      { itemKey: 'ember_dust', name: 'Ember Dust', rarity: 2, rateText: '85%', isTrophy: false, owned: 12, ownedText: 'x12' },
    ],
  },
  {
    id: 'b_warden', name: 'Kankāl', category: 'story', tier: 2, tierTag: 'T2',
    realmLabel: 'Living Ground', summonHint: 'Ring a Kankāl Bell at the Pale Altar to begin The Turn.',
    traitLine: 'Pale, weak: Weight, Sun', auraLine: 'Aura: +5 Armour',
    seen: true, defeated: false, kills: 0, killsTag: '', iconKey: 'warden_bell',
    drops: [
      { itemKey: 'warden_bell', name: 'Kankāl Remains', rarity: 3, rateText: '100%', isTrophy: false, owned: 0, ownedText: '0' },
      { itemKey: 'trophy_warden', name: 'Bone Crest Trophy', rarity: 4, rateText: 'Trophy', isTrophy: true, owned: 0, ownedText: '0' },
      { itemKey: 'umbrite_bar', name: 'Antar Ore', rarity: 3, rateText: '75%', isTrophy: false, owned: 2, ownedText: 'x2' },
    ],
  },
  {
    id: 'b_eclipse', name: 'Veiled Eclipse', category: 'domain', tier: 5, tierTag: 'T5',
    realmLabel: 'Sundered Moon', summonHint: 'Step into the Sundered Moon Domain and break the seal.',
    traitLine: 'Shade, weak: Sun, Fire', auraLine: 'Aura: +4% Crit',
    seen: true, defeated: true, kills: 1, killsTag: 'x1', iconKey: 'blade',
    drops: [
      { itemKey: 'blade', name: 'Cleft-Moon Greatsword', rarity: 5, rateText: '33%', isTrophy: false, owned: 1, ownedText: 'x1' },
      { itemKey: 'trophy_eclipse', name: 'Obsidian Blade Trophy', rarity: 5, rateText: 'Trophy', isTrophy: true, owned: 1, ownedText: 'x1' },
      { itemKey: 'mana_crystal', name: 'Moon Sliver', rarity: 4, rateText: '100%', isTrophy: false, owned: 4, ownedText: 'x4' },
    ],
  },
  {
    id: 'b_tempest', name: 'Vajra-Jīmūt', category: 'domain', tier: 5, tierTag: 'T5',
    realmLabel: 'Tempest Eye', summonHint: 'Enter the Tempest Eye Domain above the floating Islands.',
    traitLine: 'Crystal, weak: Weight, Loose', auraLine: 'Aura: +6% Ranged',
    seen: true, defeated: false, kills: 0, killsTag: '', iconKey: 'feather',
    drops: [
      { itemKey: 'feather', name: 'Vajra Storm Halberd', rarity: 5, rateText: '33%', isTrophy: false, owned: 0, ownedText: '0' },
      { itemKey: 'trophy_tempest', name: 'Tempest Halberd Trophy', rarity: 5, rateText: 'Trophy', isTrophy: true, owned: 0, ownedText: '0' },
    ],
  },
  {
    id: 'b_void', name: 'Kāla-Nāsa', category: 'domain', tier: 6, tierTag: 'T6',
    realmLabel: 'Shattered Night', summonHint: 'Challenge the Void Sovereign inside the Astral Singularity.',
    traitLine: 'Pale, weak: Sun, Edge', auraLine: 'Aura: +6% All Damage',
    seen: false, defeated: false, kills: 0, killsTag: '', iconKey: 'flask_voidward',
    drops: [
      { itemKey: 'blade', name: 'Null-Edge Reaper', rarity: 6, rateText: '35%', isTrophy: false, owned: 0, ownedText: '0' },
      { itemKey: 'trophy_void', name: 'Shattered Night Crown', rarity: 6, rateText: 'Trophy', isTrophy: true, owned: 0, ownedText: '0' },
    ],
  },
  {
    id: 'elder_shade', name: 'Mahātam', category: 'elder', tier: 2, tierTag: 'T2',
    realmLabel: 'Living Ground', summonHint: 'Stalks deep ruin pits after dusk.',
    traitLine: 'Shade, weak: Sun, Fire', auraLine: null,
    seen: true, defeated: true, kills: 1, killsTag: 'x1', iconKey: 'mana_crystal',
    drops: [
      { itemKey: 'mana_crystal', name: 'Mahātam Remains', rarity: 3, rateText: '100%', isTrophy: false, owned: 1, ownedText: 'x1' },
    ],
  },
  {
    id: 'elder_lurker', name: 'Mahākaddam', category: 'elder', tier: 2, tierTag: 'T2',
    realmLabel: 'Living Ground', summonHint: 'Rises from deep marsh mud near sunken stores.',
    traitLine: 'Jelly, weak: Fire, Edge', auraLine: null,
    seen: true, defeated: false, kills: 0, killsTag: '', iconKey: 'spore_sac',
    drops: [
      { itemKey: 'spore_sac', name: 'Mahākaddam Remains', rarity: 3, rateText: '100%', isTrophy: false, owned: 0, ownedText: '0' },
    ],
  },
  {
    id: 'elder_knight', name: 'Mahākavak', category: 'elder', tier: 3, tierTag: 'T3',
    realmLabel: 'The Hollow', summonHint: 'Guards ancient fungal vaults in the Hollow.',
    traitLine: 'Fungus, weak: Fire, Edge', auraLine: null,
    seen: false, defeated: false, kills: 0, killsTag: '', iconKey: 'spore_sac',
    drops: [
      { itemKey: 'spore_sac', name: 'Mahākavak Remains', rarity: 4, rateText: '100%', isTrophy: false, owned: 0, ownedText: '0' },
    ],
  },
];

const SAMPLE_BESTIARY_WORDS: BestiaryWords = {
  title: 'Bestiary',
  tasksTab: 'Tasks',
  recipesTab: 'Recipes',
  bestiaryTab: 'Bosses',
  filters: {
    all: 'All',
    story: 'Story 8',
    domain: 'Domain 5',
    elders: 'Elders',
    undefeated: 'Undefeated',
  },
  filterHead: {
    all: 'All Bosses & Elders',
    story: 'The Eight Story Bosses',
    domain: 'Endgame Domain Bosses',
    elders: 'Older Animals',
    undefeated: 'Undefeated Foes',
  },
  defeatedTally: '4/9',
  dropsHead: 'Drops',
  ratePackHead: 'Rate / Pack',
  emptyFilter: 'No foes remain in this filter.',
  moreAbove: 'More above',
  moreBelow: 'More below',
  slainTag: 'Slain',
  activeTag: 'Unslain',
};

const SAMPLE_LOADOUT: Omit<LoadoutSpreadView, 'relicIdx' | 'onRelic' | 'onCrewMode' | 'trials'> & {
  trials: Omit<LoadoutSpreadView['trials'], 'selectedIdx' | 'onTrial'>;
} = {
  weapon: {
    key: 'blade',
    name: 'Cleft-Moon Greatsword',
    temperTag: '+5',
    temperLevel: 5,
    subLine: 'Star-Forged, Sunder Edge',
  },
  armor: {
    iconKey: 'ingot',
    name: 'Skydancer Regalia',
    countText: '3/3',
    active: true,
    bonusLine: '+28% airborne power, kills refill wings',
  },
  wing: {
    key: 'feather',
    name: 'Solar Cairn Wings',
    tierTag: 'T6',
    subLine: '4.8s, 1.7x, Hover',
  },
  relics: [
    { slot: 0, key: 'feather', name: 'Solar Cairn Wings', rarity: 5 },
    { slot: 1, key: 'mana_crystal', name: 'Storm-Owl Echo', rarity: 4 },
    { slot: 2, key: 'ember_dust', name: 'Duelist Sigil', rarity: 3 },
    { slot: 3, key: 'warden_bell', name: 'Prism Blink', rarity: 4 },
  ],
  stats: {
    atk: '148',
    def: '42',
    crit: '29%',
    spd: '124%',
    res: '+65%',
    hp: '260',
    levelText: 'LV 24',
  },
  flasks: [
    { key: 'flask_resonance', tag: 'RES', name: 'Flask of Resonance', accent: 'cyan.lt', active: true, timeText: '3m' },
    { key: 'flask_gale', tag: 'GALE', name: 'Flask of Gale', accent: 'growth.lt', active: true, timeText: '48s' },
    { key: 'flask_aegis', tag: 'DEF', name: 'Flask of Aegis', accent: 'arm.lt', active: false, timeText: '--' },
    { key: 'flask_crit', tag: 'CRIT', name: 'Flask of Precision', accent: 'ember.lt', active: true, timeText: '2m' },
    { key: 'flask_starlight', tag: 'STAR', name: 'Flask of Starlight', accent: 'violet.lt', active: false, timeText: '--' },
    { key: 'flask_voidward', tag: 'WARD', name: 'Flask of Voidward', accent: 'rose.lt', active: false, timeText: '--' },
  ],
  flaskTally: '3/6',
  trophies: {
    count: 7,
    total: 13,
    tallyText: '7/13',
    auraSummary: '+12 Max Life, +5 Armour, +4% Crit, +4% Melee, +6% Ranged',
    hasAuras: true,
  },
  trials: {
    rows: [
      { key: 'meadow', name: 'Meadow Trial', bossRush: false, cleared: true, grade: 'S', clearsText: 'x4', accent: 'growth' },
      { key: 'hollow', name: 'Hollow Trial', bossRush: false, cleared: true, grade: 'A', clearsText: 'x2', accent: 'violet.lt' },
      { key: 'rift', name: 'Island Trial', bossRush: false, cleared: true, grade: 'B', clearsText: 'x1', accent: 'cyan.lt' },
      { key: 'mythic', name: 'Apex Trial', bossRush: false, cleared: false, grade: null, clearsText: '', accent: 'ember.lt' },
      { key: 'bossrush', name: 'Great Feeder Rush', bossRush: true, cleared: true, grade: 'C', clearsText: 'x1', accent: 'rose.lt' },
    ],
    tallyText: '4/5',
  },
  words: {
    title: 'Hero Build',
    crewTab: 'Crew',
    buildTab: 'Build',
    noWeapon: 'No weapon held',
    noArmor: 'No armour set',
    noWing: 'No wings worn',
    noRelics: 'None worn',
    relicsHead: 'Relics',
    statsHead: 'Combat Stats',
    flasksHead: 'Active Flasks',
    trophiesHead: 'Trophy Auras',
    noTrophies: 'Carry Boss Trophies to awaken auras',
    trialsHead: 'Crucible Trials',
    atkLabel: 'ATK',
    defLabel: 'DEF',
    critLabel: 'CRIT',
    spdLabel: 'SPD',
    resLabel: 'RES',
    hpLabel: 'HP',
    levelTag: 'LV 24',
  },
};

function sample(
  name: string,
  title: string,
  section: JournalSection,
  present = PRESENT,
  awkSpread = 0,
  awkBossTab: CompendiumBossTab = 'bosses',
  guideMode: GuideMode = 'tasks',
  crewMode: CrewMode = 'crew',
): NamedScreen {
  let sec = section;
  const st = {
    chapter: present.chapter, step: present.step, ask: 0, bounty: 0, people: 0, member: 0,
    guideMode, crewMode, bldRelic: 0, bldTrial: 0,
    rcpCat: 'weapons' as RecipeGuideCategory, rcpOnlyReady: false, rcpRow: 0, rcpScroll: 0, rcpIng: -1,
    bstFilter: 'all' as BestiaryFilterKey, bstRow: 0, bstScroll: 0, bstDrop: 0, bstDropScroll: 0,
    awkSpread, awkRow: 0, awkScroll: 0, awkEl: 'all' as CompendiumElementFilter, awkEq: 'root_snare',
    awkBossTab, awkTrophyCat: 'all' as CompendiumTrophyFilter,
  };
  const ch = chapters(present);
  return {
    name, title, world: true,
    build: (ui) => {
      const rcpCounts = {} as Record<RecipeGuideCategory, { total: number; craftable: number }>;
      for (const c of RECIPE_GUIDE_CATEGORIES) {
        const all = SAMPLE_RECIPE_ENTRIES.filter((e) => e.category === c);
        rcpCounts[c] = { total: all.length, craftable: all.filter((e) => e.canCraft).length };
      }
      const rcpItems = SAMPLE_RECIPE_ENTRIES.filter((e) => e.category === st.rcpCat && (!st.rcpOnlyReady || e.canCraft));
      const rcpLen = rcpItems.length;
      const rcpRow = rcpLen ? Math.max(0, Math.min(rcpLen - 1, st.rcpRow)) : 0;
      const rcpMaxScroll = Math.max(0, rcpLen - RECIPE_LIST_VISIBLE);
      const rcpScroll = Math.max(0, Math.min(rcpMaxScroll, st.rcpScroll));
      const rcpSel = rcpItems[rcpRow];
      const rcpIngLen = rcpSel ? Math.min(5, rcpSel.ingredients.length) : 0;
      let rcpIngIdx = 0;
      if (rcpSel && rcpIngLen > 0) {
        if (st.rcpIng >= 0 && st.rcpIng < rcpIngLen) rcpIngIdx = st.rcpIng;
        else {
          const miss = rcpSel.ingredients.slice(0, rcpIngLen).findIndex((i) => !i.enough);
          rcpIngIdx = miss >= 0 ? miss : 0;
        }
      }
      const recipes: RecipeCodexView = {
        category: st.rcpCat,
        onlyReady: st.rcpOnlyReady,
        row: rcpRow,
        scroll: rcpScroll,
        ingIdx: rcpIngIdx,
        counts: rcpCounts,
        items: rcpItems,
        words: SAMPLE_RECIPE_WORDS,
        onCategory: (cat) => { st.rcpCat = cat; st.rcpRow = 0; st.rcpScroll = 0; st.rcpIng = -1; ui.invalidate(); },
        onToggleReady: () => { st.rcpOnlyReady = !st.rcpOnlyReady; st.rcpRow = 0; st.rcpScroll = 0; st.rcpIng = -1; ui.invalidate(); },
        onRow: (i) => {
          st.rcpRow = rcpLen ? Math.max(0, Math.min(rcpLen - 1, i)) : 0;
          if (st.rcpRow < st.rcpScroll) st.rcpScroll = st.rcpRow;
          else if (st.rcpRow >= st.rcpScroll + RECIPE_LIST_VISIBLE) st.rcpScroll = st.rcpRow - RECIPE_LIST_VISIBLE + 1;
          st.rcpIng = -1;
          ui.invalidate();
        },
        onScroll: (d) => { st.rcpScroll = Math.max(0, Math.min(rcpMaxScroll, st.rcpScroll + d)); ui.invalidate(); },
        onIngredient: (i) => { st.rcpIng = i; ui.invalidate(); },
        onTasksMode: () => { st.guideMode = 'tasks'; ui.invalidate(); },
        onBestiaryMode: () => { st.guideMode = 'bestiary'; ui.invalidate(); },
      };
      const bstItems = SAMPLE_BESTIARY_ITEMS.filter((e) => {
        if (st.bstFilter === 'story') return e.category === 'story';
        if (st.bstFilter === 'domain') return e.category === 'domain';
        if (st.bstFilter === 'elders') return e.category === 'elder';
        if (st.bstFilter === 'undefeated') return !e.defeated;
        return true;
      });
      const bstLen = bstItems.length;
      const bstRow = bstLen ? Math.max(0, Math.min(bstLen - 1, st.bstRow)) : 0;
      const bstMaxScroll = Math.max(0, bstLen - BESTIARY_LIST_VISIBLE);
      const bstScroll = Math.max(0, Math.min(bstMaxScroll, st.bstScroll));
      const bstSel = bstItems[bstRow];
      const bstDropLen = bstSel ? bstSel.drops.length : 0;
      const bstDrop = bstDropLen ? Math.max(0, Math.min(bstDropLen - 1, st.bstDrop)) : 0;
      const bstDropMaxScroll = Math.max(0, bstDropLen - BESTIARY_DROPS_VISIBLE);
      const bstDropScroll = Math.max(0, Math.min(bstDropMaxScroll, st.bstDropScroll));
      const bstDefeated = bstItems.filter((e) => e.defeated).length;
      const filter = st.bstFilter;
      const bestiary: BestiaryView = {
        filter,
        row: bstRow,
        scroll: bstScroll,
        dropIdx: bstDrop,
        dropScroll: bstDropScroll,
        items: bstItems,
        words: {
          ...SAMPLE_BESTIARY_WORDS,
          defeatedTally: st.bstFilter === 'undefeated' ? String(bstLen) : `${bstDefeated}/${bstLen}`,
        },
        onFilter: (f) => { st.bstFilter = f; st.bstRow = 0; st.bstScroll = 0; st.bstDrop = 0; st.bstDropScroll = 0; ui.invalidate(); },
        onRow: (i) => {
          st.bstRow = bstLen ? Math.max(0, Math.min(bstLen - 1, i)) : 0;
          if (st.bstRow < st.bstScroll) st.bstScroll = st.bstRow;
          else if (st.bstRow >= st.bstScroll + BESTIARY_LIST_VISIBLE) st.bstScroll = st.bstRow - BESTIARY_LIST_VISIBLE + 1;
          st.bstDrop = 0;
          st.bstDropScroll = 0;
          ui.invalidate();
        },
        onScroll: (d) => { st.bstScroll = Math.max(0, Math.min(bstMaxScroll, st.bstScroll + d)); ui.invalidate(); },
        onDrop: (i) => {
          st.bstDrop = bstDropLen ? Math.max(0, Math.min(bstDropLen - 1, i)) : 0;
          if (st.bstDrop < st.bstDropScroll) st.bstDropScroll = st.bstDrop;
          else if (st.bstDrop >= st.bstDropScroll + BESTIARY_DROPS_VISIBLE) st.bstDropScroll = st.bstDrop - BESTIARY_DROPS_VISIBLE + 1;
          ui.invalidate();
        },
        onDropScroll: (d) => { st.bstDropScroll = Math.max(0, Math.min(bstDropMaxScroll, st.bstDropScroll + d)); ui.invalidate(); },
        onTasksMode: () => { st.guideMode = 'tasks'; ui.invalidate(); },
        onRecipesMode: () => { st.guideMode = 'recipes'; ui.invalidate(); },
      };
      const allSk = SAMPLE_AWAKENING.skills.items.map((sk) => ({
        ...sk,
        status: (sk.status === 'equipped' || sk.status === 'learned')
          ? (sk.key === st.awkEq ? 'equipped' as const : 'learned' as const)
          : sk.status,
      }));
      const filteredSk = st.awkEl === 'all' ? allSk : allSk.filter((sk) => sk.element === st.awkEl);
      const learnedSk = allSk.filter((sk) => sk.status === 'equipped' || sk.status === 'learned');
      const filteredTr = st.awkTrophyCat === 'all'
        ? SAMPLE_TROPHIES
        : SAMPLE_TROPHIES.filter((t) => t.category === st.awkTrophyCat);
      const awakening: AwakeningCompendiumView = {
        ...SAMPLE_AWAKENING,
        skills: {
          ...SAMPLE_AWAKENING.skills,
          elemFilter: st.awkEl,
          items: filteredSk,
          onFilter: (f) => { st.awkEl = f; st.awkRow = 0; st.awkScroll = 0; ui.invalidate(); },
          onEquip: (k) => { st.awkEq = k; ui.invalidate(); },
          onCycle: (dir) => {
            if (!learnedSk.length) return;
            const i = learnedSk.findIndex((sk) => sk.key === st.awkEq);
            st.awkEq = learnedSk[(Math.max(0, i) + dir + learnedSk.length) % learnedSk.length].key ?? st.awkEq;
            ui.invalidate();
          },
        },
        trophies: {
          ...SAMPLE_AWAKENING.trophies!,
          activeTab: st.awkBossTab,
          catFilter: st.awkTrophyCat,
          items: filteredTr,
          onTab: (tab) => { st.awkBossTab = tab; st.awkRow = 0; st.awkScroll = 0; ui.invalidate(); },
          onFilter: (f) => { st.awkTrophyCat = f; st.awkRow = 0; st.awkScroll = 0; ui.invalidate(); },
        },
      };
      return journalScreen({
        section: sec, chapters: ch, chapter: st.chapter, step: st.step,
        guideMode: st.guideMode,
        onGuideMode: (mode) => { st.guideMode = mode; ui.invalidate(); },
        recipes,
        bestiary,
        awakening,
        awakeningSpread: st.awkSpread,
        awakeningRow: st.awkRow,
        awakeningScroll: st.awkScroll,
        onAwakeningRow: (i) => {
          st.awkRow = i;
          if (i < st.awkScroll) st.awkScroll = i;
          else if (i >= st.awkScroll + AWAKENING_LIST_VISIBLE) st.awkScroll = i - AWAKENING_LIST_VISIBLE + 1;
          ui.invalidate();
        },
        onAwakeningScroll: (d) => {
          const max = Math.max(0, awakeningRowCount(awakening, st.awkSpread) - AWAKENING_LIST_VISIBLE);
          st.awkScroll = Math.max(0, Math.min(max, st.awkScroll + d));
          ui.invalidate();
        },
      town: SAMPLE_TOWN,
      bountyIdx: st.bounty,
      onBountyChoose: (i) => { st.bounty = i; ui.invalidate(); },
      onBountyAction: () => { ui.invalidate(); },
      words: {
        tabs: ['Guide', 'Awakening', 'Asked', 'Standing', 'Crew'], asked: 'Asked', open: `${ASKED.length} open`, none: 'Nobody has asked anything yet', tonight: 'Tonight',
        standing: 'Standing', raised: 'Raised by', lowered: 'Lowered by', opens: 'What each notch opens',
        crew: 'Crew', level: 'Level', away: 'away', worn: 'Worn', said: 'They say', skills: 'Skills',
      },
      tonight: ['Nihān stone, Sukhā'], asked: ASKED, ask: st.ask, peoples: PEOPLE, people: st.people,
      crew: CREW.map((m) => ({
        seat: m.seat, name: m.name, self: m.seat === 1, online: m.online, fallen: m.online && m.life === 0, right: m.online ? String(m.level) : 'away',
        lines: [{ text: `Level ${m.level}, ${m.job}`, c: 'ink' }, { text: m.online ? `In ${m.place}` : 'Not here now', c: m.online ? 'ink' : 'ink.faded' }],
        where: m.seat !== 1 && m.online && m.at ? `${count(Math.round(Math.hypot(m.at[0], m.at[1])))} m from you` : null,
        worn: m.worn,
        wornNames: m.worn.filter((k): k is string => !!k).map((k) => k[0].toUpperCase() + k.slice(1)).join(', ') || 'Nothing worn',
        trees: [['blade', 'Melee', m.level], ['bow', 'Ranged', 0], ['crystal', 'Crystal-work', 2], ['tonic', 'Totem', 0], ['pick', 'Cutting', 1]].map(([icon, tree, n]) => ({ icon: icon as string, ranks: n as number, nodes: Array.from({ length: 8 }, (_, i) => (i < (n as number) ? 1 : 0)), tip: `${tree}: ${n} ranks taken` })),
        body: { head: m.worn[0] ? STONE : BARE, body: m.worn[1] ? STONE : BARE, legs: m.worn[2] ? STONE : BARE },
      })),
      member: st.member,
      crewMode: st.crewMode,
      onCrewMode: (mode) => { st.crewMode = mode; ui.invalidate(); },
      loadout: {
        ...SAMPLE_LOADOUT,
        relicIdx: st.bldRelic,
        onRelic: (i) => { st.bldRelic = i; ui.invalidate(); },
        trials: {
          ...SAMPLE_LOADOUT.trials,
          selectedIdx: st.bldTrial,
          onTrial: (i) => { st.bldTrial = i; ui.invalidate(); },
        },
        onCrewMode: () => { st.crewMode = 'crew'; ui.invalidate(); },
      },
      onSection: (s) => { sec = s; ui.invalidate(); },
      onPage: (i) => {
        if (sec === 'awakening') { st.awkSpread = i; st.awkRow = 0; st.awkScroll = 0; }
        else if (sec === 'standing') st.people = i;
        else { st.chapter = i; st.step = i === present.chapter ? present.step : 0; }
        ui.invalidate();
      },
      onChoose: (i) => {
        if (sec === 'guide') st.step = i; else if (sec === 'asked') { st.bounty = -1; st.ask = i; } else if (sec === 'crew') st.member = i;
        ui.invalidate();
      },
      onClose: () => go('hud'),
      }, ui);
    },
  };
}

export const SCREENS: NamedScreen[] = [
  sample('journal', 'Journal: the Guide', 'guide'),
  sample('journal-recipes', 'Journal: recipe codex', 'guide', PRESENT, 0, 'bosses', 'recipes'),
  sample('journal-bestiary', 'Journal: boss bestiary', 'guide', PRESENT, 0, 'bosses', 'bestiary'),
  sample('journal-later', 'Journal: the Guide further on, steps done, present, next and later', 'guide', { chapter: 1, step: 3, have: 0 }),
  sample('journal-awakening', 'Journal: awakening', 'awakening'),
  sample('journal-awakening-skills', 'Journal: awakening active skills', 'awakening', PRESENT, 4),
  sample('journal-trophies', 'Trophy Hall', 'awakening', PRESENT, 6, 'trophies'),
  sample('journal-asked', 'Journal: asked', 'asked'),
  sample('journal-standing', 'Journal: standing', 'standing'),
  sample('journal-crew', 'Journal: the crew', 'crew'),
  sample('journal-loadout', 'Journal: hero build & trials', 'crew', PRESENT, 0, 'bosses', 'tasks', 'build'),
];
