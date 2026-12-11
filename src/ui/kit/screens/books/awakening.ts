// The Awakening Compendium inside the Journal book: 7 two-page spreads (Acts I-IV, 36 Active Skills,
// 6 Elemental Reactions, and 12 Boss Checklist). Pure kit layout: carries no prose of its own, reads
// every word from the view, and uses only the 49 named palette tones.
import { measure } from '../../font/measure';
import { cut, wrap } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import { button } from '../../parts/button';
import { channel } from '../../parts/gauges';
import { frameWell } from '../../parts/well';
import type { Surface } from '../../surface';
import { inkLine, para, whereLine } from '../books-common';

export type CompendiumElement = 'ember' | 'storm' | 'rift' | 'frost';
export type CompendiumElementFilter = 'all' | CompendiumElement;

export interface CompendiumSkillReactionView {
  partner: CompendiumElement;
  partnerName: string;
  name: string;
  line: string;
}

export interface CompendiumMilestoneView {
  title: string;
  state: 'done' | 'now' | 'next' | 'later';
  orderText: string;
  guidance: string;
  rewardText: string;
}

export interface CompendiumActView {
  title: string;
  tally: string;
  done: number;
  total: number;
  milestones: CompendiumMilestoneView[];
}

export interface CompendiumSkillView {
  key?: string;
  name: string;
  element: CompendiumElement;
  tierText: string;
  costText: string;
  cdText: string;
  metaText?: string;
  status: 'equipped' | 'learned' | 'pack' | 'unlearned';
  scrollName: string;
  desc?: string;
  reactions?: CompendiumSkillReactionView[];
}

export interface CompendiumReactionView {
  name: string;
  pair: [CompendiumElement, CompendiumElement];
  desc: string;
}

export interface CompendiumBossView {
  name: string;
  realm: string;
  defeated: boolean;
  unlockNote: string;
  isDomain: boolean;
}

export type CompendiumBossTab = 'bosses' | 'trophies';
export type CompendiumTrophyFilter = 'all' | 'story' | 'domain';
export type CompendiumTrophyArchetype =
  | 'antler_crown'
  | 'serpent_fang'
  | 'obsidian_blade'
  | 'tempest_halberd'
  | 'frost_spire'
  | 'solar_halo'
  | 'shattered_night_crown'
  | 'iron_horn'
  | 'bone_crest'
  | 'tidal_trident'
  | 'prism_shard'
  | 'mire_skull'
  | 'ember_mask';

export interface CompendiumTrophyView {
  id: string;
  title: string;
  category: 'story' | 'domain';
  order: number;
  tier: number;
  tierTag: string;
  kindLine: string;
  archetype: CompendiumTrophyArchetype;
  archetypeLabel: string;
  accentColour: Colour;
  coreColour: Colour;
  unlocked: boolean;
  auraLabel: string;
  auraBonusText: string;
}

export interface CompendiumTrophiesView {
  activeTab: CompendiumBossTab;
  catFilter: CompendiumTrophyFilter;
  unlocked: number;
  total: number;
  storyUnlocked: number;
  storyTotal: number;
  domainUnlocked: number;
  domainTotal: number;
  tally: string;
  countsLine: string;
  auraSummary: string;
  hasAuras: boolean;
  items: CompendiumTrophyView[];
  onTab?(tab: CompendiumBossTab): void;
  onFilter?(cat: CompendiumTrophyFilter): void;
}

export interface CompendiumWords {
  state: Record<'done' | 'now' | 'next' | 'later', string>;
  reward: string;
  bonuses: string;
  noBonuses: string;
  totalLine: string;
  nextLine: string;
  skillsTitle: string;
  skillsTally: string;
  elem: Record<CompendiumElement, string>;
  skStatus: Record<'equipped' | 'learned' | 'pack' | 'unlearned', string>;
  scrollLabel: string;
  skillHint: string;
  reactionsTitle: string;
  reactionsTally: string;
  rxnCountLine: string;
  introCountLine: string;
  effectLabel: string;
  triggerLabel: string;
  triggerHow: string;
  bossesTitle: string;
  bossesTally: string;
  eightKind: string;
  domainKind: string;
  defeated: string;
  remaining: string;
  unlocksLabel: string;
  bossSummary: string;
  moreAbove: string;
  moreBelow: string;
  allElem?: string;
  learnedSummary?: string;
  synergyLabel?: string;
  equipLabel?: string;
  equippedLabel?: string;
  cycleLabel?: string;
  bossTabLabel?: string;
  trophyTabLabel?: string;
  trophyTitle?: string;
  trophyAll?: string;
  trophyStory?: string;
  trophyDomain?: string;
  trophyUnlocked?: string;
  trophyLocked?: string;
  sanctuaryAurasLabel?: string;
}

export interface AwakeningCompendiumView {
  acts: CompendiumActView[];
  bonusesText: string;
  skills: {
    learned: number;
    total: number;
    elemFilter?: CompendiumElementFilter;
    elemCounts?: Partial<Record<CompendiumElement, { learned: number; total: number }>>;
    onFilter?(f: CompendiumElementFilter): void;
    onEquip?(key: string): void;
    onCycle?(dir: -1 | 1): void;
    items: CompendiumSkillView[];
  };
  reactions: {
    items: CompendiumReactionView[];
  };
  bosses: {
    defeated: number;
    total: number;
    items: CompendiumBossView[];
  };
  trophies?: CompendiumTrophiesView;
  words: CompendiumWords;
}

export const AWAKENING_SPREADS = 7;
export const AWAKENING_LIST_VISIBLE = 10;

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const STEP_X = 10;
const LIST_W = PW - 13;

const OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];
const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];

const ELEM_COLOUR: Record<CompendiumElement, Colour> = {
  ember: 'ember',
  storm: 'arm.lt',
  rift: 'violet.dk',
  frost: 'cyan.dk',
};

function paintMark(g: Surface, rows: string[], x: number, c: Colour, y = 3): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c);
  });
}

/** Framed 5x7 element pip so light tones (arm.lt) read cleanly on clay paper. */
function paintPip(g: Surface, el: CompendiumElement, x: number, y: number): void {
  g.fill(x, y, 5, 7, 'root.0');
  g.fill(x + 1, y + 1, 3, 5, ELEM_COLOUR[el]);
}

/** Framed 5x7 trophy archetype pip painted in its two named kit colours (dimmed when undiscovered). */
function paintTrophyPip(g: Surface, accent: Colour, core: Colour, unlocked: boolean, x: number, y: number): void {
  g.fill(x, y, 5, 7, unlocked ? 'root.0' : 'clay.dk');
  g.fill(x + 1, y + 1, 3, 3, unlocked ? accent : 'stone.face');
  g.fill(x + 1, y + 4, 3, 2, unlocked ? core : 'stone.dk');
}

/** 11x11 sculpted pixel-art crests for all 13 Boss Trophy archetypes (K=outline, A=accent, C=core, H=highlight). */
const TROPHY_CRESTS: Readonly<Record<CompendiumTrophyArchetype, readonly string[]>> = {
  iron_horn: [
    '.K.......K.',
    'KAK.....KAK',
    'KAHK...KHAK',
    'KACK...KCAK',
    '.KACCKCCAK.',
    '..KAAAAAK..',
    '..KACCKAK..',
    '...KCCCK...',
    '...KAAAK...',
    '....KCK....',
    '....KKK....',
  ],
  serpent_fang: [
    '....KKK....',
    '...KAAAK...',
    '..KAHCCAK..',
    '..KAK.KAK..',
    '.KAK...KAK.',
    '.KAK..KCAK.',
    '..K..KCHAK.',
    '....KCAK...',
    '...KCAK....',
    '..KAAK.....',
    '..KKK......',
  ],
  bone_crest: [
    '..K..K..K..',
    '.KAKKAKKAK.',
    '.KAHKAKHAK.',
    '..KAAAAAK..',
    '.KACCKCCAK.',
    '.KAKKCKKAK.',
    '.KACCKCCAK.',
    '..KAAAAAK..',
    '...KAKAK...',
    '...KCKCK...',
    '....KKK....',
  ],
  mire_skull: [
    '...KKKKK...',
    '..KAHAAAK..',
    '.KAAHCAAAK.',
    'KAAACCCAAAK',
    '.KKKKKKKKK.',
    '..KAAAAAK..',
    '..KCKAKCK..',
    '..KAAAAAK..',
    '...KAKAK...',
    '...KCKCK...',
    '....KKK....',
  ],
  tidal_trident: [
    '.K...K...K.',
    'KAK.KHK.KAK',
    'KAK.KAK.KAK',
    'KACKKAKKCAK',
    '.KAAAAAAAK.',
    '..KKKCKKK..',
    '....KAK....',
    '....KCK....',
    '....KAK....',
    '....KCK....',
    '....KKK....',
  ],
  prism_shard: [
    '.....K.....',
    '....KHK....',
    '...KAHAK...',
    '.K.KACAK.K.',
    'KAKKCCCKKAK',
    'KCKKCHCKKCK',
    'KAKKCCCKKAK',
    '.K.KACAK.K.',
    '...KAAAK...',
    '....KCK....',
    '.....K.....',
  ],
  antler_crown: [
    'K..K...K..K',
    'KAKK...KKAK',
    '.KAK...KAK.',
    'KAKAK.KAKAK',
    '.KKAK.KAKK.',
    '..KAKKKAK..',
    '..KAHCHAK..',
    '..KACCKAK..',
    '...KAAAK...',
    '....KCK....',
    '....KKK....',
  ],
  ember_mask: [
    '.K.......K.',
    'KAKKKKKKKAK',
    '.KAHAAAHAK.',
    '.KACCCCCAK.',
    '.KAKKCKKAK.',
    '.KACCKCCAK.',
    '..KAAAAAK..',
    '..KACKCAK..',
    '...KCCCK...',
    '....KAK....',
    '....KKK....',
  ],
  obsidian_blade: [
    '........KKK',
    '.......KHAK',
    '......KACAK',
    '.....KACAK.',
    '....KACAK..',
    '.K.KACAK...',
    '.KKACAK....',
    '..KCCK.....',
    '.KCKAK.....',
    'KAK..K.....',
    'KK.........',
  ],
  tempest_halberd: [
    '.....K.....',
    '....KHK....',
    '...KAHAK...',
    '..KACCKAKK.',
    '.KAHCCKAAAK',
    '.KAAKKKACAK',
    '..KK.KAKCK.',
    '.....KAK...',
    '.....KCK...',
    '.....KAK...',
    '.....KKK...',
  ],
  frost_spire: [
    '.....K.....',
    '....KHK....',
    '.K..KAK..K.',
    '.KAKKCKKAK.',
    '..KAHCHAK..',
    'KKKCCKCCKKK',
    '..KAHCHAK..',
    '.KAKKCKKAK.',
    '.K..KAK..K.',
    '....KCK....',
    '.....K.....',
  ],
  solar_halo: [
    '.....K.....',
    '.K..KAK..K.',
    '..KKAHAKK..',
    '..KAHCHAK..',
    '.KAHCCCHAK.',
    'KAKCCHCCKAK',
    '.KAHCCCHAK.',
    '..KAHCHAK..',
    '..KKAAAKK..',
    '.K..KAK..K.',
    '.....K.....',
  ],
  shattered_night_crown: [
    '.....K.....',
    '.K..KHK..K.',
    'KAK..K..KAK',
    'KAHK...KHAK',
    'KACK.K.KCAK',
    'KAAKKCKKAAK',
    'KACCKHKCCAK',
    '.KAAAAAAAK.',
    '.KCCCKCCCK.',
    '..KKKKKKK..',
    '...........',
  ],
};

function paintTrophyCrest(
  g: Surface,
  archetype: CompendiumTrophyArchetype,
  accent: Colour,
  core: Colour,
  unlocked: boolean,
  ox: number,
  oy: number,
): void {
  const rows = TROPHY_CRESTS[archetype];
  const map: Record<string, Colour> = unlocked
    ? { K: 'root.0', A: accent, C: core, H: 'salt' }
    : { K: 'clay.dk', A: 'stone.face', C: 'stone.dk', H: 'stone.lt' };
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j];
    for (let i = 0; i < r.length; i++) {
      const c = map[r[i]];
      if (c) g.fill(ox + i * 2, oy + j * 2, 2, 2, c);
    }
  }
}

function scrollArrow(id: string, x: number, y: number, d: -1 | 1, says: string, onPress: () => void): Node {
  return {
    id, x, y, w: 11, h: 10, takes: true, focus: true,
    tip: (live) => (live.hover ? { lines: [{ text: says, c: 'salt' }], delay: 0.4 } : null),
    on: { click: () => onPress() },
    paint: (s, live) => {
      if (live.hover || live.focus) s.fill(0, 0, 11, 10, 'clay.face');
      for (let k = 0; k < 5; k++) {
        const w = d > 0 ? 9 - k * 2 : 1 + k * 2;
        s.fill(1 + Math.floor((9 - w) / 2), 2 + k, w, 1, 'ink');
      }
    },
  };
}

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

/** Number of selectable rows on spread `spread` (0..6). */
export function awakeningRowCount(v: AwakeningCompendiumView, spread: number): number {
  if (spread >= 0 && spread < 4) return v.acts[spread]?.milestones.length ?? 0;
  if (spread === 4) return v.skills.items.length;
  if (spread === 5) return v.reactions.items.length;
  if (spread === 6) {
    return v.trophies?.activeTab === 'trophies' ? v.trophies.items.length : v.bosses.items.length;
  }
  return 0;
}

/** Whether spread `spread` uses a scrolled list (Skills or Boss Checklist). */
export function awakeningIsScrolled(spread: number): boolean {
  return spread === 4 || spread === 6;
}

function actPages(
  v: AwakeningCompendiumView,
  actIdx: number,
  row: number,
  onRow: (i: number) => void,
): { left: Node[]; right: Node[] } {
  const act = v.acts[actIdx];
  if (!act) return { left: [], right: [] };
  const w = v.words;
  const tallyW = measure(act.tally);
  const left: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(act.title, PW - tallyW - 4) }),
    inkLine(PW - tallyW - 2, 0, tallyW + 2, act.tally, 'ink.faded', true),
    channel({ x: 0, y: 15, len: PW, f: act.done / Math.max(1, act.total), ramp: 'clay', segments: act.total }),
  ];

  let rowY = 26;
  const chosen = Math.max(0, Math.min(act.milestones.length - 1, row));
  act.milestones.forEach((m, i) => {
    const lines = wrap(m.title, PW - STEP_X - 1).slice(0, 2).map((l) => l.text);
    const h = Math.max(10, lines.length * 10);
    if (rowY + h > PAGE_FOOT - 14) return;
    left.push(pageRow({
      id: `awk.row.${i}`, x: 0, y: rowY, w: PW, h, chosen: i === chosen, onChoose: () => onRow(i),
      paint: (g) => {
        if (m.state === 'done') g.text('{check}', 0, 0, 'growth.dk');
        else if (m.state === 'now') g.text('{step}', 2, 0, 'ink');
        else if (m.state === 'next') paintMark(g, OPEN_MARK, 1, 'ink');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded');
        const c: Colour = m.state === 'now' || m.state === 'next' ? 'ink' : 'ink.faded';
        lines.forEach((t, k) => g.text(t, STEP_X, k * 10, c));
      },
    }));
    rowY += h;
  });

  if (rowY + 14 <= PAGE_FOOT) {
    left.push(rule(PAGE_FOOT - 14));
    left.push(inkLine(0, PAGE_FOOT - 11, PW, w.totalLine, 'ink.faded'));
  }

  const m = act.milestones[chosen];
  if (!m) return { left, right: [] };
  const head = pageHeading({ x: 0, y: 0, w: PW, text: m.title, rows: 2 });
  const stateColour: Colour = m.state === 'done' ? 'growth.dk' : m.state === 'now' ? 'ember.dk' : m.state === 'next' ? 'ink' : 'ink.faded';
  const right: Node[] = [
    head,
    inkLine(0, head.h + 2, 60, w.state[m.state], stateColour),
    inkLine(60, head.h + 2, PW - 60, m.orderText, 'ink.faded', true),
  ];

  let ry = head.h + 14;
  const guide = whereLine(0, ry, PW, m.guidance, 3);
  right.push(guide);
  ry += guide.h + 4;

  if (m.rewardText && ry + 20 <= PAGE_FOOT) {
    right.push(inkLine(0, ry, PW, w.reward, 'ink.faded'));
    ry += 10;
    const rw = para(0, ry, PW, m.rewardText, 'ink', 2);
    right.push(rw);
    ry += rw.h + 4;
  }

  const footTop = Math.max(ry, 102);
  if (footTop + 24 <= PAGE_FOOT) {
    right.push(rule(footTop));
    right.push(inkLine(0, footTop + 3, PW, w.bonuses, 'ink.faded'));
    const bText = v.bonusesText || w.noBonuses;
    const bColour: Colour = v.bonusesText ? 'arm.dk' : 'ink.faded';
    const bMax = Math.max(1, Math.min(2, Math.floor((PAGE_FOOT - (footTop + 13)) / 10)));
    const bNode = para(0, footTop + 13, PW, bText, bColour, bMax);
    right.push(bNode);
    const nextY = footTop + 13 + bNode.h + 2;
    if (w.nextLine && nextY + 10 <= PAGE_FOOT) {
      right.push(inkLine(0, nextY, PW, w.nextLine, 'ink.faded'));
    }
  }

  return { left, right };
}

const FILTER_ELEMS: readonly CompendiumElement[] = ['ember', 'storm', 'rift', 'frost'];

function filterPill(
  id: string,
  x: number,
  y: number,
  w: number,
  el: CompendiumElementFilter,
  label: string,
  tipText: string,
  active: boolean,
  onPress: () => void,
): Node {
  return {
    id, x, y, w, h: 12, takes: true, focus: true,
    read: { label: tipText, on: active },
    tip: (live) => (live.hover ? { lines: [{ text: tipText, c: 'salt' }], delay: 0.3 } : null),
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 12, border);
      g.fill(1, 1, w - 2, 10, active ? 'root.2' : live.hover ? 'clay.lt' : 'clay.face');
      if (el === 'all') {
        const t = cut(label, w - 4);
        const tx = Math.max(2, Math.floor((w - measure(t)) / 2));
        g.text(t, tx, 2, active ? 'salt' : 'ink', active);
      } else {
        paintPip(g, el, 2, 2);
        const t = cut(label, w - 10);
        g.text(t, 8, 2, active ? 'salt' : 'ink', active);
      }
    },
  };
}

function skillPages(
  v: AwakeningCompendiumView,
  row: number,
  scroll: number,
  onRow: (i: number) => void,
  onScroll: (d: number) => void,
): { left: Node[]; right: Node[] } {
  const w = v.words;
  const items = v.skills.items;
  const tallyW = measure(w.skillsTally);
  const maxScroll = Math.max(0, items.length - AWAKENING_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, scroll));
  const chosen = Math.max(0, Math.min(items.length - 1, row));
  const hasFilters = Boolean(v.skills.onFilter);
  const activeFilter: CompendiumElementFilter = v.skills.elemFilter ?? 'all';

  const left: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.skillsTitle, PW - tallyW - 4) }),
    inkLine(PW - tallyW - 2, 0, tallyW + 2, w.skillsTally, 'ink.faded', true),
    channel({ x: 0, y: 13, len: PW, f: v.skills.learned / Math.max(1, v.skills.total), ramp: 'clay' }),
  ];

  let listTop = 26;
  let rowH = 12;
  if (hasFilters) {
    const allLabel = w.allElem ?? '';
    left.push(filterPill(
      'awk.el.all', 0, 22, 22, 'all', allLabel,
      `${allLabel} (${v.skills.learned}/${v.skills.total})`,
      activeFilter === 'all',
      () => v.skills.onFilter?.('all'),
    ));
    FILTER_ELEMS.forEach((el, i) => {
      const cnt = v.skills.elemCounts?.[el];
      const init = w.elem[el].slice(0, 1);
      const shortLbl = cnt ? `${init}${cnt.learned}` : init;
      const tipLbl = cnt ? `${w.elem[el]} (${cnt.learned}/${cnt.total})` : w.elem[el];
      left.push(filterPill(
        `awk.el.${el}`, 24 + i * 26, 22, 24, el, shortLbl, tipLbl,
        activeFilter === el,
        () => v.skills.onFilter?.(el),
      ));
    });
    if (w.learnedSummary) {
      left.push(inkLine(0, 36, PW, w.learnedSummary, 'ink.faded'));
    }
    listTop = 47;
    rowH = 10;
  }

  const count = Math.min(AWAKENING_LIST_VISIBLE, items.length - at);
  for (let k = 0; k < count; k++) {
    const idx = at + k;
    const sk = items[idx];
    const rowNode = pageRow({
      id: `awk.row.${k}`, x: 0, y: listTop + k * rowH, w: LIST_W, h: rowH,
      chosen: idx === chosen, onChoose: () => onRow(idx),
      paint: (g) => {
        const ty = rowH >= 12 ? 1 : 0;
        paintPip(g, sk.element, 1, rowH >= 12 ? 2 : 1);
        if (sk.status === 'equipped') g.text('{step}', 8, ty, 'ember.dk');
        else if (sk.status === 'learned') g.text('{check}', 7, ty, 'growth.dk');
        else if (sk.status === 'pack') paintMark(g, OPEN_MARK, 8, 'arm.dk', rowH >= 12 ? 3 : 2);
        const nameX = 16;
        const c: Colour = sk.status === 'unlearned' ? 'ink.faded' : 'ink';
        g.text(cut(sk.name, LIST_W - nameX - 1), nameX, ty, c);
      },
    });
    rowNode.on = { ...rowNode.on, wheel: (ev) => { onScroll(ev.notches > 0 ? 1 : -1); return true; } };
    left.push(rowNode);
  }

  if (at > 0) left.push(scrollArrow('awk.up', PW - 11, listTop, -1, w.moreAbove, () => onScroll(-1)));
  if (at < maxScroll) left.push(scrollArrow('awk.down', PW - 11, listTop + (AWAKENING_LIST_VISIBLE - 1) * rowH, 1, w.moreBelow, () => onScroll(1)));

  const sk = items[chosen];
  if (!sk) return { left, right: [] };
  const statusC: Colour = sk.status === 'equipped' ? 'ember.dk' : sk.status === 'learned' ? 'growth.dk' : sk.status === 'pack' ? 'arm.dk' : 'ink.faded';

  if (sk.desc || sk.reactions?.length || v.skills.onEquip) {
    const head = pageHeading({ x: 0, y: 0, w: PW, text: cut(sk.name, PW) });
    const right: Node[] = [
      head,
      {
        x: 0, y: 14, w: PW, h: 10,
        paint: (g) => {
          paintPip(g, sk.element, 0, 1);
          g.text(w.elem[sk.element], 8, 0, 'ink');
        },
      },
      inkLine(PW - 48, 14, 48, sk.tierText, 'ink.faded', true),
      inkLine(0, 24, PW, w.skStatus[sk.status], statusC),
      inkLine(0, 34, PW, sk.metaText ?? `${sk.costText}, ${sk.cdText}`, 'ink.faded'),
    ];
    if (sk.desc) {
      right.push(para(0, 45, PW, sk.desc, 'ink', 3));
    }
    if (sk.reactions?.length) {
      right.push(rule(77));
      right.push(inkLine(0, 80, PW, w.synergyLabel ?? w.reactionsTitle, 'ink.faded'));
      sk.reactions.slice(0, 3).forEach((rx, k) => {
        const ly = 91 + k * 10;
        right.push({
          x: 0, y: ly, w: PW, h: 10,
          paint: (g) => {
            paintPip(g, rx.partner, 0, 1);
            g.text(cut(rx.line, PW - 8), 8, 0, 'ink');
          },
        });
      });
    }
    right.push(rule(123));
    if (v.skills.onEquip || v.skills.onCycle) {
      const equipLbl = sk.status === 'equipped' ? (w.equippedLabel ?? w.skStatus.equipped) : (w.equipLabel ?? '');
      const canEquip = Boolean(sk.key && sk.status === 'learned' && v.skills.onEquip);
      const canCycle = Boolean(v.skills.learned >= 2 && v.skills.onCycle);
      right.push(button({
        id: 'btn:awk-equip', x: 0, y: 127, w: 60, h: 16, ramp: 'clay',
        label: equipLbl, disabled: !canEquip,
        onPress: () => { if (sk.key) v.skills.onEquip?.(sk.key); },
      }));
      right.push(button({
        id: 'btn:awk-cycle', x: 64, y: 127, w: 62, h: 16, ramp: 'clay',
        label: w.cycleLabel ?? '', disabled: !canCycle,
        onPress: () => v.skills.onCycle?.(1),
      }));
    } else {
      right.push(para(0, 126, PW, w.skillHint, 'ink.faded', 2));
    }
    return { left, right };
  }

  const head = pageHeading({ x: 0, y: 0, w: PW, text: sk.name, rows: 2 });
  const y0 = head.h + 3;
  const right: Node[] = [
    head,
    {
      x: 0, y: y0, w: PW, h: 10,
      paint: (g) => {
        paintPip(g, sk.element, 0, 1);
        g.text(w.elem[sk.element], 8, 0, 'ink');
      },
    },
    inkLine(PW - 56, y0, 56, sk.tierText, 'ink.faded', true),
    inkLine(0, y0 + 13, PW, w.skStatus[sk.status], statusC),
    inkLine(0, y0 + 26, PW, sk.costText, 'ink'),
    inkLine(0, y0 + 37, PW, sk.cdText, 'ink'),
    rule(y0 + 51),
    inkLine(0, y0 + 55, PW, w.scrollLabel, 'ink.faded'),
    para(0, y0 + 66, PW, sk.scrollName, 'ink', 2),
    rule(PAGE_FOOT - 24),
    para(0, PAGE_FOOT - 20, PW, w.skillHint, 'ink.faded', 2),
  ];
  return { left, right };
}

function reactionPages(
  v: AwakeningCompendiumView,
  row: number,
  onRow: (i: number) => void,
): { left: Node[]; right: Node[] } {
  const w = v.words;
  const items = v.reactions.items;
  const tallyW = measure(w.reactionsTally);
  const chosen = Math.max(0, Math.min(items.length - 1, row));

  const left: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.reactionsTitle, PW - tallyW - 4) }),
    inkLine(PW - tallyW - 2, 0, tallyW + 2, w.reactionsTally, 'ink.faded', true),
    inkLine(0, 14, PW, w.rxnCountLine, 'ink'),
    inkLine(0, 24, PW, w.introCountLine, 'ink.faded'),
    rule(36),
  ];

  items.forEach((rx, i) => {
    left.push(pageRow({
      id: `awk.row.${i}`, x: 0, y: 40 + i * 16, w: PW, h: 16,
      chosen: i === chosen, onChoose: () => onRow(i),
      paint: (g) => {
        paintPip(g, rx.pair[0], 1, 4);
        paintPip(g, rx.pair[1], 7, 4);
        g.text(cut(rx.name, PW - 16), 15, 3, 'ink');
      },
    }));
  });

  const rx = items[chosen];
  if (!rx) return { left, right: [] };
  const head = pageHeading({ x: 0, y: 0, w: PW, text: rx.name, rows: 2 });
  const fy = head.h + 4;
  const elA = w.elem[rx.pair[0]];
  const elB = w.elem[rx.pair[1]];
  const ax = 7;
  const plusX = ax + measure(elA) + 4;
  const pipBX = plusX + measure('+') + 4;
  const bx = pipBX + 7;

  const right: Node[] = [
    head,
    {
      x: 0, y: fy, w: PW, h: 10,
      paint: (g) => {
        paintPip(g, rx.pair[0], 0, 1);
        g.text(elA, ax, 0, 'ink');
        g.text('+', plusX, 0, 'ink.faded');
        paintPip(g, rx.pair[1], pipBX, 1);
        g.text(cut(elB, Math.max(10, PW - bx)), bx, 0, 'ink');
      },
    },
    inkLine(0, fy + 15, PW, w.effectLabel, 'ink.faded'),
    para(0, fy + 26, PW, rx.desc, 'ink', 4),
    rule(PAGE_FOOT - 44),
    inkLine(0, PAGE_FOOT - 41, PW, w.triggerLabel, 'ink.faded'),
    para(0, PAGE_FOOT - 30, PW, w.triggerHow, 'ink.faded', 3),
  ];

  return { left, right };
}

function modePill(
  id: string,
  x: number,
  y: number,
  w: number,
  label: string,
  active: boolean,
  onPress: () => void,
): Node {
  return {
    id, x, y, w, h: 12, takes: true, focus: true,
    read: { label, on: active },
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 12, border);
      g.fill(1, 1, w - 2, 10, active ? 'root.2' : live.hover ? 'clay.lt' : 'clay.face');
      const t = cut(label, w - 4);
      const tx = Math.max(2, Math.floor((w - measure(t)) / 2));
      g.text(t, tx, 2, active ? 'salt' : 'ink', active);
    },
  };
}

function bossTabBar(v: AwakeningCompendiumView): Node[] {
  const tr = v.trophies;
  if (!tr?.onTab) return [];
  const w = v.words;
  return [
    modePill('awk.btab.bosses', 0, 21, 62, w.bossTabLabel ?? w.bossesTitle, tr.activeTab === 'bosses', () => tr.onTab?.('bosses')),
    modePill('awk.btab.trophies', 64, 21, 62, w.trophyTabLabel ?? w.trophyTitle ?? '', tr.activeTab === 'trophies', () => tr.onTab?.('trophies')),
  ];
}

function trophyPages(
  v: AwakeningCompendiumView,
  row: number,
  scroll: number,
  onRow: (i: number) => void,
  onScroll: (d: number) => void,
): { left: Node[]; right: Node[] } {
  const tr = v.trophies!;
  const w = v.words;
  const items = tr.items;
  const tallyW = measure(tr.tally);
  const maxScroll = Math.max(0, items.length - AWAKENING_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, scroll));
  const chosen = Math.max(0, Math.min(items.length - 1, row));

  const left: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.trophyTitle ?? '', PW - tallyW - 4) }),
    inkLine(PW - tallyW - 2, 0, tallyW + 2, tr.tally, 'ink.faded', true),
    channel({
      x: 0, y: 13, len: PW,
      f: tr.unlocked / Math.max(1, tr.total),
      ramp: 'clay',
    }),
    ...bossTabBar(v),
    modePill('awk.tcat.all', 0, 35, 38, w.trophyAll ?? w.allElem ?? '', tr.catFilter === 'all', () => tr.onFilter?.('all')),
    modePill('awk.tcat.story', 40, 35, 42, w.trophyStory ?? '', tr.catFilter === 'story', () => tr.onFilter?.('story')),
    modePill('awk.tcat.domain', 84, 35, 42, w.trophyDomain ?? '', tr.catFilter === 'domain', () => tr.onFilter?.('domain')),
  ];

  const listTop = 48;
  const rowH = 10;
  const count = Math.min(AWAKENING_LIST_VISIBLE, items.length - at);
  for (let k = 0; k < count; k++) {
    const idx = at + k;
    const t = items[idx];
    const tierW = measure(t.tierTag);
    const rowNode = pageRow({
      id: `awk.row.${k}`, x: 0, y: listTop + k * rowH, w: LIST_W, h: rowH,
      chosen: idx === chosen, onChoose: () => onRow(idx),
      paint: (g) => {
        if (t.unlocked) g.text('{check}', 0, 0, 'growth.dk');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded', 2);
        paintTrophyPip(g, t.accentColour, t.coreColour, t.unlocked, 9, 1);
        const nameX = 16;
        const nameW = Math.max(16, LIST_W - nameX - tierW - 4);
        g.text(cut(t.title, nameW), nameX, 0, t.unlocked ? 'ink' : 'ink.faded');
        g.text(t.tierTag, LIST_W - 1 - tierW, 0, t.unlocked && t.category === 'domain' ? 'violet.dk' : 'ink.faded');
      },
    });
    rowNode.on = { ...rowNode.on, wheel: (ev) => { onScroll(ev.notches > 0 ? 1 : -1); return true; } };
    left.push(rowNode);
  }

  if (at > 0) left.push(scrollArrow('awk.up', PW - 11, listTop, -1, w.moreAbove, () => onScroll(-1)));
  if (at < maxScroll) left.push(scrollArrow('awk.down', PW - 11, listTop + (AWAKENING_LIST_VISIBLE - 1) * rowH, 1, w.moreBelow, () => onScroll(1)));

  const t = items[chosen];
  if (!t) return { left, right: [] };

  const statusText = t.unlocked ? (w.trophyUnlocked ?? '') : (w.trophyLocked ?? '');
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(t.title, PW) }),
    inkLine(0, 14, PW, t.kindLine, t.category === 'domain' ? 'violet.dk' : 'ink.faded'),
    frameWell({
      x: 0, y: 26, w: 26, h: 26, host: 'clay', floor: t.unlocked ? 'root.1' : 'clay.sh',
      kids: [{
        x: 0, y: 0, w: 24, h: 24,
        paint: (g) => paintTrophyCrest(g, t.archetype, t.accentColour, t.coreColour, t.unlocked, 1, 1),
      }],
    }),
    {
      x: 30, y: 26, w: PW - 30, h: 10,
      paint: (g) => {
        if (t.unlocked) g.text('{check}', 0, 0, 'growth.dk');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded', 2);
        g.text(cut(statusText, PW - 40), 10, 0, t.unlocked ? 'growth.dk' : 'ink.faded');
      },
    },
    para(30, 37, PW - 30, t.archetypeLabel, t.unlocked ? 'ink' : 'ink.faded', 2),
    inkLine(0, 59, PW, t.auraLabel, t.unlocked ? 'arm.dk' : 'ink.faded'),
    rule(73),
    inkLine(0, 77, PW, w.sanctuaryAurasLabel ?? '', 'ink'),
    inkLine(0, 88, PW, tr.countsLine, 'ink.faded'),
    para(0, 101, PW, tr.auraSummary, tr.hasAuras ? 'growth.dk' : 'ink.faded', 4),
  ];

  return { left, right };
}

function bossPages(
  v: AwakeningCompendiumView,
  row: number,
  scroll: number,
  onRow: (i: number) => void,
  onScroll: (d: number) => void,
): { left: Node[]; right: Node[] } {
  if (v.trophies?.activeTab === 'trophies') {
    return trophyPages(v, row, scroll, onRow, onScroll);
  }
  const w = v.words;
  const items = v.bosses.items;
  const tallyW = measure(w.bossesTally);
  const maxScroll = Math.max(0, items.length - AWAKENING_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, scroll));
  const chosen = Math.max(0, Math.min(items.length - 1, row));
  const hasTabs = Boolean(v.trophies?.onTab);

  const left: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.bossesTitle, PW - tallyW - 4) }),
    inkLine(PW - tallyW - 2, 0, tallyW + 2, w.bossesTally, 'ink.faded', true),
    channel({
      x: 0, y: hasTabs ? 13 : 15, len: PW,
      f: v.bosses.defeated / Math.max(1, v.bosses.total),
      ramp: 'clay',
      segments: v.bosses.total <= 12 ? v.bosses.total : undefined,
    }),
    ...bossTabBar(v),
  ];

  const listTop = hasTabs ? 36 : 26;
  const rowH = hasTabs ? 11 : 12;
  const count = Math.min(AWAKENING_LIST_VISIBLE, items.length - at);
  for (let k = 0; k < count; k++) {
    const idx = at + k;
    const b = items[idx];
    const rowNode = pageRow({
      id: `awk.row.${k}`, x: 0, y: listTop + k * rowH, w: LIST_W, h: rowH,
      chosen: idx === chosen, onChoose: () => onRow(idx),
      paint: (g) => {
        const ty = rowH >= 12 ? 1 : 0;
        if (b.defeated) g.text('{check}', 0, ty, 'growth.dk');
        else paintMark(g, OPEN_MARK, 1, 'ink', rowH >= 12 ? 3 : 2);
        const rightPad = b.isDomain ? 10 : 2;
        g.text(cut(b.name, LIST_W - STEP_X - rightPad), STEP_X, ty, b.defeated ? 'ink.faded' : 'ink');
        if (b.isDomain) g.text('{skull}', LIST_W - 8, ty, b.defeated ? 'ink.faded' : 'violet.dk');
      },
    });
    rowNode.on = { ...rowNode.on, wheel: (ev) => { onScroll(ev.notches > 0 ? 1 : -1); return true; } };
    left.push(rowNode);
  }

  if (at > 0) left.push(scrollArrow('awk.up', PW - 11, listTop, -1, w.moreAbove, () => onScroll(-1)));
  if (at < maxScroll) left.push(scrollArrow('awk.down', PW - 11, listTop + (AWAKENING_LIST_VISIBLE - 1) * rowH + (rowH >= 12 ? 2 : 1), 1, w.moreBelow, () => onScroll(1)));

  const b = items[chosen];
  if (!b) return { left, right: [] };
  const head = pageHeading({ x: 0, y: 0, w: PW, text: b.name, rows: 2 });
  const y0 = head.h + 3;
  const realmNode = whereLine(0, y0 + 14, PW, b.realm, 2);
  const uY = y0 + 14 + realmNode.h + 5;
  const uLines = Math.max(1, Math.min(4, Math.floor((PAGE_FOOT - 18 - (uY + 11)) / 10)));

  const right: Node[] = [
    head,
    inkLine(0, y0, 68, b.isDomain ? w.domainKind : w.eightKind, b.isDomain ? 'violet.dk' : 'ink.faded'),
    inkLine(68, y0, PW - 68, b.defeated ? w.defeated : w.remaining, b.defeated ? 'growth.dk' : 'blood.dk', true),
    realmNode,
    inkLine(0, uY, PW, w.unlocksLabel, 'ink.faded'),
    para(0, uY + 11, PW, b.unlockNote, 'ink', uLines),
    rule(PAGE_FOOT - 14),
    inkLine(0, PAGE_FOOT - 11, PW, w.bossSummary, 'ink.faded'),
  ];

  return { left, right };
}

/** Build the left and right page nodes for one of the 7 Awakening Compendium spreads (0..6). */
export function awakeningPages(
  v: AwakeningCompendiumView,
  spread: number,
  row: number,
  scroll: number,
  onRow: (i: number) => void,
  onScroll: (d: number) => void,
): { left: Node[]; right: Node[] } {
  const sp = Math.max(0, Math.min(AWAKENING_SPREADS - 1, spread));
  if (sp < 4) return actPages(v, sp, row, onRow);
  if (sp === 4) return skillPages(v, row, scroll, onRow, onScroll);
  if (sp === 5) return reactionPages(v, row, onRow);
  return bossPages(v, row, scroll, onRow, onScroll);
}
