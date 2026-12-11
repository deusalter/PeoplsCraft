// Interactive 13-Boss & Elder Bestiary spread inside the Journal's Guide section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import { paintSlot } from '../../parts/slot';
import { inkLine, para } from '../books-common';
import { smallPill } from './recipes';

export const BESTIARY_LIST_VISIBLE = 8;
export const BESTIARY_DROPS_VISIBLE = 5;

export type BestiaryFilterKey = 'all' | 'story' | 'domain' | 'elders' | 'undefeated';

export const BESTIARY_FILTER_KEYS: readonly BestiaryFilterKey[] = [
  'all',
  'story',
  'domain',
  'elders',
  'undefeated',
] as const;

export interface BestiaryDropView {
  itemKey: string;
  name: string;
  rarity: number;
  rateText: string;
  isTrophy: boolean;
  owned: number;
  ownedText: string;
}

export interface BestiaryRowView {
  id: string;
  name: string;
  category: 'story' | 'domain' | 'elder';
  tier: number;
  tierTag: string;
  realmLabel: string;
  summonHint: string;
  traitLine: string;
  auraLine: string | null;
  seen: boolean;
  defeated: boolean;
  kills: number;
  killsTag: string;
  iconKey: string;
  drops: BestiaryDropView[];
}

export interface BestiaryWords {
  title: string;
  tasksTab: string;
  recipesTab: string;
  bestiaryTab: string;
  encountersTab?: string;
  filters: Record<BestiaryFilterKey, string>;
  filterHead: Record<BestiaryFilterKey, string>;
  defeatedTally: string;
  dropsHead: string;
  ratePackHead: string;
  emptyFilter: string;
  moreAbove: string;
  moreBelow: string;
  slainTag: string;
  activeTag: string;
}

export interface BestiaryView {
  ['filter']: BestiaryFilterKey;
  row: number;
  scroll: number;
  dropIdx: number;
  dropScroll: number;
  items: BestiaryRowView[];
  words: BestiaryWords;
  onFilter(f: BestiaryFilterKey): void;
  onRow(i: number): void;
  onScroll(d: number): void;
  onDrop(i: number): void;
  onDropScroll(d: number): void;
  onTasksMode(): void;
  onRecipesMode(): void;
  onEncountersMode?(): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const LIST_W = 113;
const LIST_TOP = 51;
const ROW_H = 12;
const DROPS_TOP = 77;
const DROP_ROW_H = 14;

const RARITY_ACCENTS: readonly Colour[] = [
  'clay.sh',
  'growth',
  'arm',
  'violet.lt',
  'ember',
  'rose.lt',
  'ember.hi',
];

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

/** Normalize text to the exact glyph set supported by SMALL (ASCII uppercase/digits + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\|/g, '/')
    .replace(/;/g, ',')
    .replace(/&/g, '+')
    .replace(/…/g, '...')
    .replace(/[^A-Za-z0-9 :.,\-+/%'()!?]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  const clean = cleanSmall(text);
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  if (dotsW > maxW) return '';
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd().replace(/[,:\s/-]+$/, '') + dots;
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

/** Build the left and right page nodes (each 126 x 148) for the Journal Boss & Elder Bestiary. */
export function bestiaryPages(v: BestiaryView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const items = v.items;
  const maxScroll = Math.max(0, items.length - BESTIARY_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = items.length ? Math.max(0, Math.min(items.length - 1, v.row)) : 0;
  const tallyW = measure(w.defeatedTally);
  const anyDefeated = w.defeatedTally.length > 0 && !w.defeatedTally.startsWith('0/');

  const hasEncounters = Boolean(v.onEncountersMode && w.encountersTab);
  const topHeader: Node[] = hasEncounters
    ? [
      pageHeading({ x: 0, y: 0, w: 40, text: cut(w.title, 40) }),
      smallPill('bst.mode.tasks', 42, 0, 24, cutSmall(w.tasksTab, 20), false, () => v.onTasksMode()),
      smallPill('bst.mode.recipes', 68, 0, 31, cutSmall(w.recipesTab, 27), false, () => v.onRecipesMode()),
      smallPill('bst.mode.encounters', 100, 0, 26, cutSmall(w.encountersTab!, 22), false, () => v.onEncountersMode?.()),
    ]
    : [
      pageHeading({ x: 0, y: 0, w: 54, text: cut(w.title, 54) }),
      smallPill('bst.mode.tasks', 56, 0, 34, cutSmall(w.tasksTab, 30), false, () => v.onTasksMode()),
      smallPill('bst.mode.recipes', 92, 0, 34, cutSmall(w.recipesTab, 30), false, () => v.onRecipesMode()),
    ];

  const left: Node[] = [
    ...topHeader,
    // Row 1: All (0..28) | Story 8 (30..76) | Domain 5 (78..126)
    smallPill('bst.cat.all', 0, 14, 28, w.filters.all, v.filter === 'all', () => v.onFilter('all'), { tip: w.filterHead.all }),
    smallPill('bst.cat.story', 30, 14, 46, w.filters.story, v.filter === 'story', () => v.onFilter('story'), { tip: w.filterHead.story }),
    smallPill('bst.cat.domain', 78, 14, 48, w.filters.domain, v.filter === 'domain', () => v.onFilter('domain'), { tip: w.filterHead.domain, activeBg: 'violet.dk' }),
    // Row 2: Elders (0..52) | Undefeated (54..126)
    smallPill('bst.cat.elders', 0, 27, 52, w.filters.elders, v.filter === 'elders', () => v.onFilter('elders'), { tip: w.filterHead.elders, activeBg: 'ember.dk' }),
    smallPill('bst.cat.undefeated', 54, 27, 72, w.filters.undefeated, v.filter === 'undefeated', () => v.onFilter('undefeated'), { tip: w.filterHead.undefeated, activeBg: 'blood.dk' }),
    // Active filter heading + defeated tally
    inkLine(0, 40, Math.max(12, PW - tallyW - 4), cut(w.filterHead[v.filter], Math.max(12, PW - tallyW - 4)), 'ink'),
    inkLine(PW - tallyW - 2, 40, tallyW + 2, w.defeatedTally, anyDefeated && v.filter !== 'undefeated' ? 'growth.dk' : 'ink.faded', true),
  ];

  if (!items.length) {
    left.push(para(0, 56, PW, w.emptyFilter, 'ink.faded', 3));
    return { left, right: [] };
  }

  const count = Math.min(BESTIARY_LIST_VISIBLE, items.length - at);
  for (let k = 0; k < count; k++) {
    const idx = at + k;
    const entry = items[idx];
    const badge = entry.kills > 0 && entry.killsTag ? `${entry.tierTag} ${entry.killsTag}` : entry.tierTag;
    const badgeW = badge ? measure(badge, SMALL) : 0;
    const rowNode = pageRow({
      id: `bst.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: LIST_W,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        if (entry.defeated) {
          g.text('{check}', 0, 1, 'growth.dk');
        } else {
          const markC: Colour = entry.category === 'domain' ? 'violet.dk' : entry.category === 'elder' ? 'ember.dk' : 'blood.dk';
          g.text('{skull}', 0, 1, markC);
        }
        const nameX = 9;
        const maxW = Math.max(12, LIST_W - nameX - (badgeW ? badgeW + 4 : 2));
        g.text(cut(entry.name, maxW), nameX, 1, entry.defeated || entry.seen ? 'ink' : 'ink.faded');
        if (badge) g.text(badge, LIST_W - 2 - badgeW, 3, entry.defeated ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    });
    rowNode.on = { ...rowNode.on, wheel: (ev) => { v.onScroll(ev.notches > 0 ? 1 : -1); return true; } };
    left.push(rowNode);
  }

  if (at > 0) left.push(scrollArrow('bst.up', 115, LIST_TOP, -1, w.moreAbove, () => v.onScroll(-1)));
  if (at < maxScroll) left.push(scrollArrow('bst.down', 115, PAGE_FOOT - 10, 1, w.moreBelow, () => v.onScroll(1)));

  const entry = items[chosen];
  if (!entry) return { left, right: [] };

  const statusStr = entry.defeated
    ? (entry.kills > 0 && entry.killsTag ? `${w.slainTag} ${entry.killsTag}` : w.slainTag)
    : w.activeTag;
  const statusW = measure(statusStr, SMALL);
  const nameRoom = Math.max(24, 105 - statusW - 3);
  const metaLine = `${entry.realmLabel}, ${entry.tierTag}`;
  const rpW = measure(w.ratePackHead);
  const traitText = cut(entry.traitLine, PW, SMALL);

  const right: Node[] = [
    {
      x: 0, y: 0, w: 18, h: 18,
      paint: (g, live) => paintSlot(g, { ramp: 'clay', stack: { icon: entry.iconKey, n: 1 } }, live),
    },
    inkLine(21, 0, nameRoom, cut(entry.name, nameRoom), 'ink'),
    {
      x: 126 - statusW, y: 2, w: statusW, h: 7,
      read: { text: statusStr },
      paint: (g) => { g.text(statusStr, 0, 0, entry.defeated ? 'growth.dk' : 'ink.faded', false, SMALL); },
    },
    inkLine(21, 10, 105, cut(metaLine, 105), entry.defeated ? 'growth.dk' : 'ink.faded'),
    {
      x: 0, y: 22, w: PW, h: 8,
      read: { text: traitText },
      paint: (g) => { g.text(traitText, 0, 0, entry.traitLine.includes(':') ? 'ember.dk' : 'ink.faded', false, SMALL); },
    },
    para(0, 32, PW, entry.summonHint, 'ink', 2),
  ];

  if (entry.auraLine) {
    right.push(inkLine(0, 53, PW, cut(entry.auraLine, PW), entry.defeated ? 'growth.dk' : 'ink.faded'));
  }

  right.push(rule(64));
  right.push(inkLine(0, 66, Math.max(12, PW - rpW - 4), w.dropsHead, 'ink.faded'));
  right.push(inkLine(PW - rpW - 2, 66, rpW + 2, w.ratePackHead, 'ink.faded', true));

  const drops = entry.drops;
  const hasDropScroll = drops.length > BESTIARY_DROPS_VISIBLE;
  const maxDropScroll = Math.max(0, drops.length - BESTIARY_DROPS_VISIBLE);
  const dAt = Math.max(0, Math.min(maxDropScroll, v.dropScroll));
  const dChosen = drops.length ? Math.max(0, Math.min(drops.length - 1, v.dropIdx)) : 0;
  const dropListW = hasDropScroll ? LIST_W : PW;
  const dropCount = Math.min(BESTIARY_DROPS_VISIBLE, drops.length - dAt);

  for (let k = 0; k < dropCount; k++) {
    const dIdx = dAt + k;
    const d = drops[dIdx];
    const ownedW = measure(d.ownedText, SMALL);
    const rateW = measure(d.rateText, SMALL);
    const badgesW = rateW + 3 + ownedW;
    const accent = RARITY_ACCENTS[Math.max(0, Math.min(RARITY_ACCENTS.length - 1, d.rarity))];

    const dropNode = pageRow({
      id: `bst.drop.${k}`,
      x: 0,
      y: DROPS_TOP + k * DROP_ROW_H,
      w: dropListW,
      h: DROP_ROW_H,
      chosen: dIdx === dChosen,
      onChoose: () => v.onDrop(dIdx),
      paint: (g) => {
        // 12x12 mini icon frame at (0, 1)
        g.fill(0, 1, 12, 12, 'root.0');
        g.fill(1, 2, 10, 10, 'clay.face');
        // Subtle fallback diamond emblem in rarity tone beneath item icon
        g.fill(5, 4, 2, 6, accent);
        g.fill(3, 6, 6, 2, accent);
        g.fill(5, 6, 2, 2, 'salt');
        g.clip(1, 2, 10, 10);
        g.icon(d.itemKey, -2, -1);
        g.unclip();
        // Rarity accent dot at top-left interior
        g.fill(1, 2, 2, 2, accent);
        // Gold trophy pip at bottom-right when this drop is a Trophy
        if (d.isTrophy) {
          g.fill(8, 9, 3, 3, 'root.0');
          g.fill(9, 10, 2, 2, 'ember.hi');
        }
        const nameX = 14;
        const maxNameW = Math.max(12, dropListW - nameX - badgesW - 5);
        g.text(cut(d.name, maxNameW), nameX, 2, d.owned > 0 ? 'ink' : 'ink.faded');
        const ownedX = dropListW - 2 - ownedW;
        const rateX = ownedX - 3 - rateW;
        g.text(d.rateText, rateX, 4, d.isTrophy ? 'ember.dk' : 'ink.faded', false, SMALL);
        g.text(d.ownedText, ownedX, 4, d.owned > 0 ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    });
    dropNode.on = {
      ...dropNode.on,
      wheel: (ev) => {
        if (!hasDropScroll) return false;
        v.onDropScroll(ev.notches > 0 ? 1 : -1);
        return true;
      },
    };
    right.push(dropNode);
  }

  if (hasDropScroll) {
    if (dAt > 0) right.push(scrollArrow('bst.drop.up', 115, DROPS_TOP, -1, w.moreAbove, () => v.onDropScroll(-1)));
    if (dAt < maxDropScroll) right.push(scrollArrow('bst.drop.down', 115, PAGE_FOOT - 10, 1, w.moreBelow, () => v.onDropScroll(1)));
  }

  return { left, right };
}
