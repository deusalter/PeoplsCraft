// The skill tree's mock on the kit page (section 6, Skill tree): the crew's jobs as the mock drew them, read through the
// view the game fills (books/skills.ts).
import { cut } from '../font/wrap';
import type { NodeState } from '../art/tree';
import type { Colour } from '../palette';
import { CREW } from '../sample/crew';
import { JOBS, TAKEN, TO_SPEND } from '../sample/skills';
import {
  type DeckElement,
  type SkillDeckGroupView,
  type SkillDeckItemView,
  type SkillDeckView,
  type SkillNodeView,
  type SkillTreeView,
  skillsScreen,
} from './books/skills';
import { go } from './books-common';
import type { NamedScreen } from './index';


const SHAPE_SAYS: Record<string, string> = { square: 'a step anyone may take', cut: 'its own skill', spiked: 'a mark it ends in' };
const SHAPE_KIND: Record<string, string> = { square: 'Step', cut: 'Own skill', spiked: 'End mark' };
const taken: Record<number, Record<string, number>> = Object.fromEntries(Object.entries(TAKEN).map(([k, v]) => [k, { ...v }]));
const st = { toSpend: TO_SPEND };

function sampleTrees(seat: number, me: boolean): SkillTreeView[] {
  const t = taken[seat] ?? {};
  return JOBS.map((job) => ({
    key: job.key, name: job.name, icon: job.icon, links: job.links,
    nodes: job.nodes.map((n): SkillNodeView => {
      const rank = t[n.id] ?? 0;
      const near = job.links.some(([a, b]) => (a === n.id && (t[b] ?? 0) > 0) || (b === n.id && (t[a] ?? 0) > 0));
      const state: NodeState = rank > 0 ? 'earned' : n.col === 0 || near ? 'open' : 'locked';
      const needs = job.links.filter(([, b]) => b === n.id).map(([a]) => job.nodes.find((m) => m.id === a)!.name);
      const third = rank >= n.ranks ? { text: 'Full', c: 'growth.dk' as Colour }
        : state === 'locked' ? { text: `{cross} Needs ${needs.join(' or ')}`, c: 'blood.dk' as Colour }
        : me && st.toSpend <= 0 ? { text: '{cross} No points to spend', c: 'blood.dk' as Colour }
        : { text: needs.length ? `Needs: ${needs.join(' or ')}` : 'Needs nothing: a first step', c: 'ink.faded' as Colour };
      return {
        id: n.id, col: n.col, row: n.row, shape: n.shape, state, icon: n.icon, name: n.name, does: n.does, rank, max: n.ranks, gone: 0,
        kindRank: `${SHAPE_KIND[n.shape]}, ${rank} of ${n.ranks}`, third,
        tip: { lines: [
          { text: n.name, c: state === 'locked' ? 'root.4' : 'salt' }, { text: `${job.name}, ${SHAPE_SAYS[n.shape]}`, c: 'root.4' },
          { text: n.does, c: 'salt' }, { text: `Rank ${rank} of ${n.ranks}`, c: 'root.4' },
          ...(state === 'locked' ? [{ text: 'Take a step joined to it first', c: 'blood.lt' as const }] : []),
        ] },
        take: me && st.toSpend > 0 && state !== 'locked' && rank < n.ranks, keep: false, letgo: false,
      };
    }),
  }));
}

const SAMPLE_DECK_GROUPS: SkillDeckGroupView[] = [
  {
    element: 'ember', name: 'Ember', learnedCount: 2, undiscoveredCount: 7, total: 9,
    skills: [
      {
        key: 'stone_bulwark', name: 'Stone-Bulwark', scrollName: 'Stone-Bulwark Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T1, 14 Arm, 11s', shortMeta: 'T1 11s', status: 'learned', learned: true, equipped: false,
        desc: 'Slams an arc of stone spires that knock foes back and fortify armour.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'ember_brand', name: 'Ember-Brand', scrollName: 'Ember-Brand Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T2, 12 Arm, 8s', shortMeta: 'T2 8s', status: 'equipped', learned: true, equipped: true,
        desc: 'Brands an aimed foe for a delayed fiery shockwave around the target.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'sand_step', name: 'Sand-Step', scrollName: 'Sand-Step Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T2, 10 Arm, 6s', shortMeta: 'T2 6s', status: 'pack', learned: false, equipped: false,
        desc: 'Dashes forward through foes with brief evasion and a golden exit blast.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'quicksand_sink', name: 'Quicksand-Sink', scrollName: 'Quicksand-Sink Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T3, 15 Arm, 11s', shortMeta: 'T3 11s', status: 'undiscovered', learned: false, equipped: false,
        desc: 'Opens a desert sinkhole ahead that drags foes inward and grinds them.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'iron_meteor', name: 'Iron-Meteor', scrollName: 'Iron-Meteor Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T3, 16 Arm, 10s', shortMeta: 'T3 10s', status: 'undiscovered', learned: false, equipped: false,
        desc: 'Marks an aimed spot and drops a gilded anvil for heavy stagger.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'volcanic_spire', name: 'Volcanic-Spire', scrollName: 'Volcanic-Spire Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T3, 15 Arm, 9s', shortMeta: 'T3 9s', status: 'undiscovered', learned: false, equipped: false,
        desc: 'Erupts 3 staggered magma spires forward that launch and burn foes.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'crimson_blossom', name: 'Crimson-Blossom', scrollName: 'Crimson-Blossom Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T4, 17 Arm, 10s', shortMeta: 'T4 10s', status: 'undiscovered', learned: false, equipped: false,
        desc: 'Sweeps a 6-petal obsidian razor bloom around you, mending life per hit.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'solar_aegis', name: 'Solar-Aegis', scrollName: 'Solar-Aegis Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T5, 20 Arm, 14s', shortMeta: 'T5 14s', status: 'undiscovered', learned: false, equipped: false,
        desc: 'Erupts a molten shield and grants a ward that reflects the next blow.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
      {
        key: 'solar_pillar', name: 'Solar-Pillar', scrollName: 'Solar-Pillar Scroll', element: 'ember', elementName: 'Ember',
        meta: 'T5, 21 Arm, 13s', shortMeta: 'T5 13s', status: 'undiscovered', learned: false, equipped: false,
        desc: 'Calls down a molten sun-forge beam that sears and scorches the target.',
        reactions: [
          { partner: 'storm', partnerName: 'Storm', name: 'Overload Nova', line: 'Storm -> Overload Nova' },
          { partner: 'rift', partnerName: 'Rift', name: 'Eclipse Detonation', line: 'Rift -> Eclipse Detonation' },
          { partner: 'frost', partnerName: 'Frost', name: 'Thermal Shatter', line: 'Frost -> Thermal Shatter' },
        ],
      },
    ],
  },
  {
    element: 'storm', name: 'Storm', learnedCount: 2, undiscoveredCount: 7, total: 9,
    skills: [
      'Root-Snare', 'Gale-Vault', 'Briar-Whip', 'Bog-Miasma', 'Thunder-Step',
      'Tempest-Spear', 'Jade-Tempest', 'Sky-Breaker', 'Comet-Barrage',
    ].map((name, idx): SkillDeckItemView => ({
      key: name.toLowerCase().replace('-', '_'), name, scrollName: `${name} Scroll`, element: 'storm', elementName: 'Storm',
      meta: `T${Math.min(6, 1 + Math.floor(idx / 2))}, ${10 + idx} Arm, ${7 + (idx % 5)}s`,
      shortMeta: `T${Math.min(6, 1 + Math.floor(idx / 2))} ${7 + (idx % 5)}s`,
      status: idx < 2 ? 'learned' : 'undiscovered', learned: idx < 2, equipped: false,
      desc: 'Channels storm force across the battlefield to stagger and control foes.',
      reactions: [
        { partner: 'ember', partnerName: 'Ember', name: 'Overload Nova', line: 'Ember -> Overload Nova' },
        { partner: 'rift', partnerName: 'Rift', name: 'Gravity Arc', line: 'Rift -> Gravity Arc' },
        { partner: 'frost', partnerName: 'Frost', name: 'Superconduct', line: 'Frost -> Superconduct' },
      ],
    })),
  },
  {
    element: 'rift', name: 'Rift', learnedCount: 1, undiscoveredCount: 8, total: 9,
    skills: [
      'Gravity-Well', 'Shadow-Swap', 'Gloom-Chains', 'Moth-Swarm', 'Astral-Well',
      'Void-Rift-Cut', 'Lunar-Rift', 'Eclipse-Domain', 'Abyssal-Crown',
    ].map((name, idx): SkillDeckItemView => ({
      key: name.toLowerCase().replace(/-/g, '_'), name, scrollName: `${name} Scroll`, element: 'rift', elementName: 'Rift',
      meta: `T${Math.min(6, 3 + Math.floor(idx / 3))}, ${14 + idx} Arm, ${9 + (idx % 5)}s`,
      shortMeta: `T${Math.min(6, 3 + Math.floor(idx / 3))} ${9 + (idx % 5)}s`,
      status: idx === 0 ? 'learned' : 'undiscovered', learned: idx === 0, equipped: false,
      desc: 'Tears spatial seams that pull foes inward and detonate in rift bursts.',
      reactions: [
        { partner: 'ember', partnerName: 'Ember', name: 'Eclipse Detonation', line: 'Ember -> Eclipse Detonation' },
        { partner: 'storm', partnerName: 'Storm', name: 'Gravity Arc', line: 'Storm -> Gravity Arc' },
        { partner: 'frost', partnerName: 'Frost', name: 'Crystal Collapse', line: 'Frost -> Crystal Collapse' },
      ],
    })),
  },
  {
    element: 'frost', name: 'Frost', learnedCount: 1, undiscoveredCount: 8, total: 9,
    skills: [
      'Frost-Ring', 'Glacial-Lance', 'Aurora-Shroud', 'Spore-Nova', 'Tidal-Surge',
      'Prism-Clone', 'Mirror-Aegis', 'Prism-Beam', 'Star-Chorus',
    ].map((name, idx): SkillDeckItemView => ({
      key: name.toLowerCase().replace('-', '_'), name, scrollName: `${name} Scroll`, element: 'frost', elementName: 'Frost',
      meta: `T${Math.min(6, 2 + Math.floor(idx / 2))}, ${13 + idx} Arm, ${8 + (idx % 5)}s`,
      shortMeta: `T${Math.min(6, 2 + Math.floor(idx / 2))} ${8 + (idx % 5)}s`,
      status: idx === 0 ? 'learned' : idx === 1 ? 'pack' : 'undiscovered', learned: idx === 0, equipped: false,
      desc: 'Crystallises rime and prism energy to pin, guard and refract strikes.',
      reactions: [
        { partner: 'ember', partnerName: 'Ember', name: 'Thermal Shatter', line: 'Ember -> Thermal Shatter' },
        { partner: 'storm', partnerName: 'Storm', name: 'Superconduct', line: 'Storm -> Superconduct' },
        { partner: 'rift', partnerName: 'Rift', name: 'Crystal Collapse', line: 'Rift -> Crystal Collapse' },
      ],
    })),
  },
];

function sample(name: string, title: string, job: number, whose: number, chosen: string, startDeck = false): NamedScreen {
  const s = { job, whose, chosen, activeDeck: startDeck, deckEl: 'ember' as DeckElement, deckChosen: 'ember_brand', equipped: 'ember_brand' };
  return {
    name, title, world: true,
    build: (ui) => {
      const owner = CREW[s.whose], me = s.whose === 0;
      const groups: SkillDeckGroupView[] = SAMPLE_DECK_GROUPS.map((g) => ({
        ...g,
        skills: g.skills.map((sk) => ({
          ...sk,
          equipped: sk.learned && sk.key === s.equipped,
          status: sk.learned ? (sk.key === s.equipped ? 'equipped' : 'learned') : sk.status,
        })),
      }));
      const learned = groups.flatMap((g) => g.skills).filter((sk) => sk.learned);
      const deck: SkillDeckView = {
        activeDeck: s.activeDeck,
        icon: 'patterns',
        tabName: 'Scroll Deck',
        element: s.deckEl,
        chosen: s.deckChosen,
        learnedCount: learned.length,
        undiscoveredCount: 36 - learned.length,
        total: 36,
        groups,
        words: {
          title: 'Scroll Deck',
          head: `Learned ${learned.length} of 36`,
          status: { equipped: 'Equipped', learned: 'Learned', pack: 'Scroll in pack', undiscovered: 'Undiscovered' },
          synergy: 'Elemental Synergy',
          scrollLabel: 'Taught by',
          equip: 'Equip',
          equipped: 'Equipped',
          cycle: 'Cycle',
          hint: 'Press B to cast, N to cycle.',
        },
        onDeckMode: (on) => { s.activeDeck = on; ui.invalidate(); },
        onElement: (el) => {
          s.deckEl = el;
          const gr = groups.find((g) => g.element === el);
          s.deckChosen = gr?.skills[0]?.key ?? '';
          ui.invalidate();
        },
        onChoose: (k) => { s.deckChosen = k; ui.invalidate(); },
        onEquip: (k) => { s.equipped = k; ui.invalidate(); },
        onCycle: (dir) => {
          if (!learned.length) return;
          const idx = learned.findIndex((sk) => sk.key === s.equipped);
          s.equipped = learned[(Math.max(0, idx) + dir + learned.length) % learned.length].key;
          ui.invalidate();
        },
      };
      return skillsScreen({
        trees: sampleTrees(owner.seat, me), tree: s.job, deck, whose: s.whose, chosen: s.chosen,
        crew: CREW.map((m) => ({ seat: m.seat, name: `${m.name}${m.seat === CREW[0].seat ? ' (you)' : ''}, level ${m.level}${m.online ? '' : ', away'}` })),
        head: me ? { text: `${st.toSpend} to spend`, c: 'growth.dk' } : { text: `${cut(owner.name, 90)} (read only)`, c: 'ink.faded' },
        words: { take: 'Take', keep: 'Take back', letgo: 'Let go' },
        onTree: (i) => { s.activeDeck = false; s.job = i; s.chosen = JOBS[i].nodes[0].id; ui.invalidate(); },
        onWhose: (i) => { s.whose = i; ui.invalidate(); },
        onChoose: (id) => { s.chosen = id; ui.invalidate(); },
        onTake: (id) => {
          const mine = (taken[CREW[0].seat] ??= {});
          const n = JOBS[s.job].nodes.find((x) => x.id === id)!;
          if (st.toSpend <= 0 || (mine[id] ?? 0) >= n.ranks || s.whose !== 0) { ui.cue('refuse'); return; }
          mine[id] = (mine[id] ?? 0) + 1;
          st.toSpend--;
          ui.cue('press');
          ui.invalidate();
        },
        onKeep: () => {}, onLetGo: () => {},
        onClose: () => go('hud'),
      }, ui);
    },
  };
}

export const SCREENS: NamedScreen[] = [
  sample('skills', 'Skill tree: melee, your own', 0, 0, 'melee.3'),
  sample('skills-friend', 'Skill tree: another of the crew, read only', 4, 7, 'cutter.11'),
  sample('skills-deck', 'Skill tree: 36-skill scroll deck & elemental synergy', 0, 0, 'melee.3', true),
];
