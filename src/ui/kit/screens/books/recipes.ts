// Interactive Recipe & Material Source Codex spread inside the Journal's Guide section (Terraria Guide loop).
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import { paintSlot } from '../../parts/slot';
import type { Surface } from '../../surface';
import { inkLine, para } from '../books-common';

export const RECIPE_LIST_VISIBLE = 8;

export type RecipeGuideCategory =
  | 'weapons'
  | 'hero_armor'
  | 'wings_mobility'
  | 'flasks_alchemy'
  | 'relics_stations';

export const RECIPE_GUIDE_CATEGORIES: readonly RecipeGuideCategory[] = [
  'weapons',
  'hero_armor',
  'wings_mobility',
  'flasks_alchemy',
  'relics_stations',
];

export interface RecipeGuideIngredientView {
  key: string;
  name: string;
  need: number;
  have: number;
  enough: boolean;
  source: string;
}

export interface RecipeGuideEntryView {
  recipeIndex: number;
  outKey: string;
  outName: string;
  outCount: number;
  rarity: number;
  category: RecipeGuideCategory;
  station: string;
  stationName: string;
  ingredients: RecipeGuideIngredientView[];
  canCraft: boolean;
}

export interface RecipeGuideWords {
  title: string;
  tasksTab: string;
  recipesTab: string;
  bestiaryTab?: string;
  readyFilter: string;
  stationLabel: string;
  readyTag: string;
  missingTag: string;
  ingredientsHead: string;
  packHead: string;
  sourceHead: string;
  sourceFallback: string;
  emptyReady: string;
  moreAbove: string;
  moreBelow: string;
  pinLabel?: string;
  unpinLabel?: string;
  cats: Record<RecipeGuideCategory, string>;
  catShort: Record<RecipeGuideCategory, string>;
}

export interface RecipeCodexView {
  category: RecipeGuideCategory;
  onlyReady: boolean;
  row: number;
  scroll: number;
  ingIdx: number;
  counts: Record<RecipeGuideCategory, { total: number; craftable: number }>;
  items: RecipeGuideEntryView[];
  words: RecipeGuideWords;
  pinnedRecipeId?: string | null;
  onCategory(cat: RecipeGuideCategory): void;
  onToggleReady(): void;
  onRow(i: number): void;
  onScroll(d: number): void;
  onIngredient(i: number): void;
  onTasksMode(): void;
  onBestiaryMode?(): void;
  onTogglePin?(outKey: string): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const LIST_W = 113;
const LIST_TOP = 51;
const ROW_H = 12;

const OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];

function paintMark(g: Surface, rows: string[], x: number, c: Colour, y = 3): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c);
  });
}

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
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

/** Compact 11px pill using SMALL font so short category/mode labels never clip or ellipsize. */
export function smallPill(
  id: string,
  x: number,
  y: number,
  w: number,
  label: string,
  active: boolean,
  onPress: () => void,
  opts?: { activeBg?: Colour; tip?: string },
): Node {
  const activeBg: Colour = opts?.activeBg ?? 'root.2';
  return {
    id, x, y, w, h: 11, takes: true, focus: true,
    read: { label: opts?.tip ?? label, on: active },
    tip: opts?.tip ? (live) => (live.hover ? { lines: [{ text: opts.tip!, c: 'salt' }], delay: 0.35 } : null) : undefined,
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 11, border);
      g.fill(1, 1, w - 2, 9, active ? activeBg : live.hover ? 'clay.lt' : 'clay.face');
      const t = cut(label, w - 4, SMALL);
      g.text(t, centreX(t, 0, w, SMALL), 3, active ? 'salt' : 'ink', false, SMALL);
    },
  };
}

/** Build the left and right page nodes (each 126 x 148) for the Journal Recipe & Source Codex. */
export function recipeCodexPages(v: RecipeCodexView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const items = v.items;
  const maxScroll = Math.max(0, items.length - RECIPE_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = items.length ? Math.max(0, Math.min(items.length - 1, v.row)) : 0;
  const cnt = v.counts[v.category] ?? { total: items.length, craftable: items.filter((e) => e.canCraft).length };
  const tally = `${cnt.craftable}/${cnt.total}`;
  const tallyW = measure(tally);

  const hasBestiary = Boolean(v.onBestiaryMode && w.bestiaryTab);
  const left: Node[] = [
    ...(hasBestiary
      ? [
        pageHeading({ x: 0, y: 0, w: 54, text: cut(w.title, 54) }),
        smallPill('rcp.mode.tasks', 56, 0, 34, w.tasksTab, false, () => v.onTasksMode()),
        smallPill('rcp.mode.bestiary', 92, 0, 34, w.bestiaryTab!, false, () => v.onBestiaryMode?.()),
      ]
      : [
        pageHeading({ x: 0, y: 0, w: 88, text: cut(w.title, 88) }),
        smallPill('rcp.mode.tasks', 92, 0, 34, w.tasksTab, false, () => v.onTasksMode()),
      ]),
    // Row 1: Weapons | Armor | Wings (0..44, 46..82, 84..126)
    smallPill('rcp.cat.weapons', 0, 14, 44, w.catShort.weapons, v.category === 'weapons', () => v.onCategory('weapons'), { tip: w.cats.weapons }),
    smallPill('rcp.cat.hero_armor', 46, 14, 36, w.catShort.hero_armor, v.category === 'hero_armor', () => v.onCategory('hero_armor'), { tip: w.cats.hero_armor }),
    smallPill('rcp.cat.wings_mobility', 84, 14, 42, w.catShort.wings_mobility, v.category === 'wings_mobility', () => v.onCategory('wings_mobility'), { tip: w.cats.wings_mobility }),
    // Row 2: Flasks | Relics | Ready filter (0..44, 46..90, 92..126)
    smallPill('rcp.cat.flasks_alchemy', 0, 27, 44, w.catShort.flasks_alchemy, v.category === 'flasks_alchemy', () => v.onCategory('flasks_alchemy'), { tip: w.cats.flasks_alchemy }),
    smallPill('rcp.cat.relics_stations', 46, 27, 44, w.catShort.relics_stations, v.category === 'relics_stations', () => v.onCategory('relics_stations'), { tip: w.cats.relics_stations }),
    smallPill('rcp.only_ready', 92, 27, 34, w.readyFilter, v.onlyReady, () => v.onToggleReady(), { activeBg: 'growth.dk' }),
    // Category subtitle + craftable/total tally
    inkLine(0, 40, PW - tallyW - 4, w.cats[v.category], 'ink'),
    inkLine(PW - tallyW - 2, 40, tallyW + 2, tally, cnt.craftable > 0 ? 'growth.dk' : 'ink.faded', true),
  ];

  if (!items.length) {
    left.push(para(0, 56, PW, w.emptyReady, 'ink.faded', 3));
    return { left, right: [] };
  }

  const count = Math.min(RECIPE_LIST_VISIBLE, items.length - at);
  for (let k = 0; k < count; k++) {
    const idx = at + k;
    const entry = items[idx];
    const badge = entry.outCount > 1 ? `x${entry.outCount}` : '';
    const badgeW = badge ? measure(badge, SMALL) : 0;
    const rowNode = pageRow({
      id: `rcp.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: LIST_W,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        if (entry.canCraft) g.text('{check}', 0, 1, 'growth.dk');
        else paintMark(g, OPEN_MARK, 1, 'ink.faded', 3);
        const nameX = 10;
        const maxW = Math.max(12, LIST_W - nameX - (badgeW ? badgeW + 4 : 2));
        g.text(cut(entry.outName, maxW), nameX, 1, entry.canCraft ? 'ink' : 'ink.faded');
        if (badge) g.text(badge, LIST_W - 2 - badgeW, 3, 'ink.faded', false, SMALL);
      },
    });
    rowNode.on = { ...rowNode.on, wheel: (ev) => { v.onScroll(ev.notches > 0 ? 1 : -1); return true; } };
    left.push(rowNode);
  }

  if (at > 0) left.push(scrollArrow('rcp.up', 115, LIST_TOP, -1, w.moreAbove, () => v.onScroll(-1)));
  if (at < maxScroll) left.push(scrollArrow('rcp.down', 115, PAGE_FOOT - 10, 1, w.moreBelow, () => v.onScroll(1)));

  const entry = items[chosen];
  if (!entry) return { left, right: [] };

  const hasPin = Boolean(v.onTogglePin);
  const isPinned = Boolean(hasPin && v.pinnedRecipeId === entry.outKey);
  const nameW = hasPin ? 69 : 105;
  const nameBox = box(entry.outName, nameW, 2);
  const statusText = entry.canCraft ? w.readyTag : w.missingTag;
  const statusW = measure(statusText);
  const packW = measure(w.packHead);

  const right: Node[] = [
    {
      x: 0, y: 0, w: 18, h: 18,
      paint: (g, live) => paintSlot(g, { ramp: 'clay', stack: { icon: entry.outKey, n: entry.outCount } }, live),
    },
    {
      x: 21, y: 0, w: nameW, h: Math.min(20, Math.max(10, nameBox.h)),
      paint: (g) => { for (const l of nameBox.lines) g.text(l.text, 0, l.y, 'ink'); },
    },
    ...(hasPin
      ? [smallPill(
        'rcp.pin',
        92,
        0,
        34,
        isPinned ? (w.unpinLabel ?? '') : (w.pinLabel ?? ''),
        isPinned,
        () => v.onTogglePin?.(entry.outKey),
        { activeBg: 'ember.dk' },
      )]
      : []),
    inkLine(0, 22, PW - statusW - 4, entry.stationName, 'ink.faded'),
    inkLine(PW - statusW - 2, 22, statusW + 2, statusText, entry.canCraft ? 'growth.dk' : 'blood.dk', true),
    rule(33),
    inkLine(0, 36, PW - packW - 4, w.ingredientsHead, 'ink.faded'),
    inkLine(PW - packW - 2, 36, packW + 2, w.packHead, 'ink.faded', true),
  ];

  const ings = entry.ingredients.slice(0, 5);
  const activeIngIdx = ings.length ? Math.max(0, Math.min(ings.length - 1, v.ingIdx)) : 0;
  ings.forEach((ing, i) => {
    const qty = `${ing.have}/${ing.need}`;
    const qtyW = measure(qty, SMALL);
    right.push(pageRow({
      id: `rcp.ing.${i}`,
      x: 0,
      y: 47 + i * 10,
      w: PW,
      h: 10,
      chosen: i === activeIngIdx,
      onChoose: () => v.onIngredient(i),
      paint: (g) => {
        if (ing.enough) g.text('{check}', 0, 0, 'growth.dk');
        else g.text('{cross}', 1, 0, 'blood.dk');
        const maxW = Math.max(12, PW - 10 - qtyW - 4);
        g.text(cut(ing.name, maxW), 10, 0, ing.enough ? 'ink' : 'blood.dk');
        g.text(qty, PW - 2 - qtyW, 2, ing.enough ? 'growth.dk' : 'blood.dk', false, SMALL);
      },
    }));
  });

  right.push(rule(99));
  const activeIng = ings[activeIngIdx];
  if (activeIng) {
    const sourceHeading = w.sourceHead.includes('{item}')
      ? w.sourceHead.replace('{item}', activeIng.name)
      : w.sourceHead;
    right.push(inkLine(0, 102, PW, cut(sourceHeading, PW), 'ink.faded'));
    right.push(para(0, 114, PW, activeIng.source || w.sourceFallback, 'ink', 3));
  }

  return { left, right };
}
