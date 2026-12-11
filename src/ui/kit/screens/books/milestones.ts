// Interactive Progression Milestones & Achievements spread inside the Journal's Crew section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_TEXT, pageRow } from '../../parts/book';
import type { Surface } from '../../surface';
import { para } from '../books-common';
import { smallPill } from './recipes';

export type MilestoneCategory = 'explorer' | 'artisan' | 'slayer' | 'ascendant';
export type MilestoneGroup = 'all' | MilestoneCategory;
export type MilestoneMedal = 'bronze' | 'silver' | 'gold' | 'mythic';

export const MILESTONE_LIST_VISIBLE = 5;

export const MILESTONE_GROUP_KEYS: readonly MilestoneGroup[] = [
  'all',
  'explorer',
  'artisan',
  'slayer',
  'ascendant',
] as const;

export interface MilestoneStepCheckView {
  readonly label: string;
  readonly done: boolean;
}

export interface MilestoneRowView {
  readonly id: string;
  readonly category: MilestoneCategory;
  readonly categoryLabel: string;
  readonly title: string;
  readonly description: string;
  readonly tip: string;
  readonly current: number;
  readonly target: number;
  readonly frac: number;
  readonly done: boolean;
  readonly progressText: string;
  readonly steps: readonly MilestoneStepCheckView[];
}

export interface MilestonesSpreadWords {
  readonly title: string;
  readonly crewTab: string;
  readonly buildTab: string;
  readonly milestonesTab: string;
  readonly loreTab?: string;
  readonly groupLabels: Readonly<Record<MilestoneGroup, string>>;
  readonly reqHead: string;
  readonly nextHead: string;
  readonly allDoneText: string;
  readonly emptyText: string;
}

export interface MilestonesSpreadView {
  readonly activeGroup: MilestoneGroup;
  readonly rows: readonly MilestoneRowView[];
  readonly rowIdx: number;
  readonly scroll: number;
  readonly tallyText: string;
  readonly completionPct: number;
  readonly medal: MilestoneMedal;
  readonly medalLabel: string;
  readonly nextTitle: string;
  readonly nextProgress: string;
  readonly allDone: boolean;
  readonly words: MilestonesSpreadWords;
  onCrewMode(): void;
  onBuildMode(): void;
  onLoreMode?(): void;
  onGroup(grp: MilestoneGroup): void;
  onRow(i: number): void;
  onScroll(d: number): void;
}

const PW = PAGE_TEXT.w;
const LIST_TOP = 62;
const ROW_H = 16;
const LIST_W = 113;

const OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];

const GROUP_ACCENTS: Readonly<Record<MilestoneGroup, Colour>> = {
  all: 'root.2',
  explorer: 'growth.dk',
  artisan: 'ember.dk',
  slayer: 'blood.dk',
  ascendant: 'violet.dk',
};

const MEDAL_TONES: Readonly<Record<MilestoneMedal, Colour>> = {
  bronze: 'clay.dk',
  silver: 'stone.lt',
  gold: 'ember.dk',
  mythic: 'violet.dk',
};

const MEDAL_TEXT: Readonly<Record<MilestoneMedal, Colour>> = {
  bronze: 'salt',
  silver: 'ink',
  gold: 'ember.hi',
  mythic: 'salt',
};

function paintMark(g: Surface, rows: readonly string[], x: number, c: Colour, y: number): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c);
  });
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

/** Wrap text for SMALL font to at most `maxLines` lines, truncating overflow with ASCII `...`. */
function wrapSmall(text: string, maxW: number, maxLines: number): string[] {
  const clean = cleanSmall(text);
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next, SMALL) <= maxW) {
      cur = next;
      continue;
    }
    if (lines.length + 1 >= maxLines) {
      const rest = cur ? `${cur} ${words.slice(i).join(' ')}` : words.slice(i).join(' ');
      lines.push(cutSmall(rest, maxW));
      return lines;
    }
    if (cur) {
      lines.push(cur);
      cur = w;
    } else {
      lines.push(cutSmall(w, maxW));
      cur = '';
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function categoryChip(
  id: string,
  x: number,
  y: number,
  w: number,
  label: string,
  active: boolean,
  activeBg: Colour,
  onPress: () => void,
): Node {
  const txt = cutSmall(label, w - 4);
  return {
    id,
    x,
    y,
    w,
    h: 9,
    takes: true,
    focus: true,
    read: { label, on: active },
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 9, border);
      g.fill(1, 1, w - 2, 7, active ? activeBg : live.hover ? 'clay.lt' : 'clay.face');
      g.text(txt, centreX(txt, 0, w, SMALL), 2, active ? 'salt' : 'ink', false, SMALL);
    },
  };
}

function scrollArrow(id: string, x: number, y: number, d: -1 | 1, onPress: () => void): Node {
  return {
    id,
    x,
    y,
    w: 11,
    h: 10,
    takes: true,
    focus: true,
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

/** Build the left and right page nodes (each 126 x 148) for the Journal Progression Milestones & Achievements spread. */
export function milestonesPages(v: MilestonesSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const rows = v.rows;
  const maxScroll = Math.max(0, rows.length - MILESTONE_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = rows.length ? Math.max(0, Math.min(rows.length - 1, v.rowIdx)) : 0;

  // ---- Left Page (126 x 148): 3 or 4 Mode Pills + Completion & Medal Banner + 5 Category Chips + 5 Scrollable Rows ----
  const left: Node[] = v.onLoreMode && w.loreTab
    ? [
      smallPill('ms.mode.crew', 0, 0, 28, cutSmall(w.crewTab, 24), false, () => v.onCrewMode()),
      smallPill('ms.mode.build', 30, 0, 30, cutSmall(w.buildTab, 26), false, () => v.onBuildMode()),
      smallPill('ms.mode.milestones', 62, 0, 32, cutSmall(w.milestonesTab, 28), true, () => {}),
      smallPill('ms.mode.lore', 96, 0, 30, cutSmall(w.loreTab, 26), false, () => v.onLoreMode?.()),
    ]
    : [
      smallPill('ms.mode.crew', 0, 0, 38, cutSmall(w.crewTab, 34), false, () => v.onCrewMode()),
      smallPill('ms.mode.build', 40, 0, 40, cutSmall(w.buildTab, 36), false, () => v.onBuildMode()),
      smallPill('ms.mode.milestones', 82, 0, 44, cutSmall(w.milestonesTab, 40), true, () => {}),
    ];

  // y = 14..36: Recessed clay Completion & Medal Banner (w = PW, h = 22)
  const medalTone = MEDAL_TONES[v.medal];
  const medalTextCol = MEDAL_TEXT[v.medal];
  const medalTxt = cutSmall(v.medalLabel, 42);
  const medalPillW = Math.min(48, measure(medalTxt, SMALL) + 6);
  const tallyTxt = cutSmall(v.tallyText, Math.max(20, PW - 8 - medalPillW - 4));
  const pctFrac = Math.max(0, Math.min(1, v.completionPct / 100));

  left.push({
    x: 0,
    y: 14,
    w: PW,
    h: 22,
    read: { text: `${v.tallyText} ${v.medalLabel}` },
    paint: (g) => {
      g.fill(0, 0, PW, 22, 'clay.sh');
      g.fill(1, 1, PW - 2, 20, 'clay.face');
      // Line 1 (y = 3): Completion tally on left + medal badge on right
      g.text(tallyTxt, 4, 4, 'ink', false, SMALL);
      const pillX = PW - 4 - medalPillW;
      g.fill(pillX, 2, medalPillW, 9, 'root.0');
      g.fill(pillX + 1, 3, medalPillW - 2, 7, medalTone);
      g.text(medalTxt, centreX(medalTxt, pillX, medalPillW, SMALL), 4, medalTextCol, false, SMALL);
      // Line 2 (y = 13, h = 5): Completion bar (w = PW - 8, root.0 border, medal tone fill)
      const barW = PW - 8;
      g.fill(4, 13, barW, 5, 'root.0');
      g.fill(5, 14, barW - 2, 3, 'clay.sh');
      const fillW = Math.round((barW - 2) * pctFrac);
      if (fillW > 0) g.fill(5, 14, fillW, 3, medalTone);
    },
  });

  // y = 39..59: 5 compact category chips in 2 neat rows
  left.push(
    categoryChip('ms.g.all', 0, 39, 40, w.groupLabels.all, v.activeGroup === 'all', GROUP_ACCENTS.all, () => v.onGroup('all')),
    categoryChip('ms.g.explorer', 43, 39, 40, w.groupLabels.explorer, v.activeGroup === 'explorer', GROUP_ACCENTS.explorer, () => v.onGroup('explorer')),
    categoryChip('ms.g.artisan', 86, 39, 40, w.groupLabels.artisan, v.activeGroup === 'artisan', GROUP_ACCENTS.artisan, () => v.onGroup('artisan')),
    categoryChip('ms.g.slayer', 0, 50, 61, w.groupLabels.slayer, v.activeGroup === 'slayer', GROUP_ACCENTS.slayer, () => v.onGroup('slayer')),
    categoryChip('ms.g.ascendant', 65, 50, 61, w.groupLabels.ascendant, v.activeGroup === 'ascendant', GROUP_ACCENTS.ascendant, () => v.onGroup('ascendant')),
  );

  if (!rows.length) {
    left.push(para(0, 66, PW, w.emptyText, 'ink.faded', 3));
    return { left, right: [] };
  }

  const scrollable = rows.length > MILESTONE_LIST_VISIBLE;
  const visible = Math.min(MILESTONE_LIST_VISIBLE, rows.length - at);

  for (let k = 0; k < visible; k++) {
    const idx = at + k;
    const r = rows[idx];
    const progTxt = cutSmall(r.progressText, 28);
    const progW = measure(progTxt, SMALL);
    const titleMaxW = Math.min(74, Math.max(16, LIST_W - 10 - progW - 3));
    const titleTxt = cut(r.title, titleMaxW);
    const rFrac = Math.max(0, Math.min(1, r.frac));

    const rowNode = pageRow({
      id: `ms.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: LIST_W,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        // Line 1 (y = 1): Check / hollow pip + title + right-aligned progress/DONE
        if (r.done) g.text('{check}', 0, 1, 'growth.dk');
        else paintMark(g, OPEN_MARK, 1, 'ink.faded', 3);
        g.text(titleTxt, 10, 1, r.done ? 'ink' : 'ink.faded');
        g.text(progTxt, LIST_W - 2 - progW, 3, r.done ? 'growth.dk' : 'ink.faded', false, SMALL);
        // Line 2 (y = 11, h = 3): Mini progress pip bar (x = 10, w = 99, h = 3)
        g.fill(10, 11, 99, 3, 'clay.sh');
        const fw = Math.round(99 * rFrac);
        if (fw > 0) g.fill(10, 11, fw, 3, r.done ? 'growth' : 'arm');
      },
    });
    rowNode.on = {
      ...rowNode.on,
      wheel: (ev) => {
        if (!scrollable) return false;
        v.onScroll(ev.notches > 0 ? 1 : -1);
        return true;
      },
    };
    left.push(rowNode);
  }

  if (scrollable) {
    if (at > 0) left.push(scrollArrow('ms.up', 115, LIST_TOP, -1, () => v.onScroll(-1)));
    if (at < maxScroll) left.push(scrollArrow('ms.down', 115, LIST_TOP + MILESTONE_LIST_VISIBLE * ROW_H - 10, 1, () => v.onScroll(1)));
  }

  // ---- Right Page (126 x 148): Strictly Disjoint Showcase, Checklist, Unlock Tip & Next-Goal Spotlight ----
  const sel = rows[chosen];
  if (!sel) return { left, right: [] };

  const crestTxt = cutSmall(sel.categoryLabel, 46);
  const crestW = measure(crestTxt, SMALL);
  const crestCol = GROUP_ACCENTS[sel.category];
  const selTitleMaxW = Math.min(76, Math.max(24, PW - crestW - 4));
  const selTitleTxt = cut(sel.title, selTitleMaxW);

  const descLines = wrapSmall(sel.description, PW - 8, 2);
  const selProgTxt = cutSmall(sel.progressText, 30);
  const selProgW = measure(selProgTxt, SMALL);
  const selFrac = Math.max(0, Math.min(1, sel.frac));

  const reqHeadTxt = cutSmall(w.reqHead, PW);
  const steps = sel.steps.slice(0, 3);
  const tipLines = wrapSmall(sel.tip, PW - 8, 3);

  const nextHeadTxt = cutSmall(w.nextHead, PW - 8);
  const nextProgTxt = v.allDone ? '' : cutSmall(v.nextProgress, 26);
  const nextProgW = nextProgTxt ? measure(nextProgTxt, SMALL) : 0;
  const nextTitleTxt = v.allDone
    ? cutSmall(w.allDoneText, PW - 8)
    : cutSmall(v.nextTitle, Math.max(20, PW - 8 - nextProgW - 4));

  const right: Node[] = [
    // y = 0..12: Single merged heading node (title + right-aligned category crest + clay.sh underline)
    {
      x: 0,
      y: 0,
      w: PW,
      h: 12,
      read: { text: `${sel.title} ${sel.categoryLabel}` },
      paint: (g) => {
        g.text(selTitleTxt, 0, 0, 'ink');
        g.text(crestTxt, PW - crestW, 3, crestCol, false, SMALL);
        g.fill(0, 11, PW, 1, 'clay.sh');
      },
    },
    // y = 14..42: Recessed clay Showcase Progress Card (w = PW, h = 28)
    {
      x: 0,
      y: 14,
      w: PW,
      h: 28,
      read: { text: `${sel.description} ${sel.progressText}` },
      paint: (g) => {
        g.fill(0, 0, PW, 28, 'clay.sh');
        g.fill(1, 1, PW - 2, 26, 'clay.face');
        descLines.forEach((line, i) => {
          g.text(line, 4, 3 + i * 7, 'ink', false, SMALL);
        });
        const barW = PW - 38;
        g.fill(4, 19, barW, 5, 'root.0');
        g.fill(5, 20, barW - 2, 3, 'clay.sh');
        const fw = Math.round((barW - 2) * selFrac);
        if (fw > 0) g.fill(5, 20, fw, 3, sel.done ? 'growth' : 'arm');
        g.text(selProgTxt, PW - 4 - selProgW, 19, sel.done ? 'growth.dk' : 'arm.dk', false, SMALL);
      },
    },
    // y = 46..84: Requirement Checklist (w = PW, h = 38)
    {
      x: 0,
      y: 46,
      w: PW,
      h: 38,
      read: { text: `${w.reqHead}: ${steps.map((st) => st.label).join(', ')}` },
      paint: (g) => {
        g.text(reqHeadTxt, 0, 0, 'ink.faded', false, SMALL);
        g.fill(0, 7, PW, 1, 'clay.sh');
        steps.forEach((st, i) => {
          const ry = 9 + i * 10;
          if (st.done) {
            g.text('{check}', 0, ry, 'growth.dk');
            g.text(cutSmall(st.label, PW - 12), 10, ry + 2, 'ink', false, SMALL);
          } else {
            g.text('-', 2, ry + 2, 'ink.faded', false, SMALL);
            g.text(cutSmall(st.label, PW - 12), 10, ry + 2, 'ink.faded', false, SMALL);
          }
        });
      },
    },
    // y = 88..114: Recessed clay Unlock Tip Box (w = PW, h = 26)
    {
      x: 0,
      y: 88,
      w: PW,
      h: 26,
      read: { text: sel.tip },
      paint: (g) => {
        g.fill(0, 0, PW, 26, 'clay.sh');
        g.fill(1, 1, PW - 2, 24, 'clay.face');
        tipLines.forEach((line, i) => {
          g.text(line, 4, 3 + i * 7, 'ink.faded', false, SMALL);
        });
      },
    },
    // y = 118..144: Recessed clay Next-Goal Spotlight (w = PW, h = 26)
    {
      x: 0,
      y: 118,
      w: PW,
      h: 26,
      read: { text: v.allDone ? w.allDoneText : `${w.nextHead} ${v.nextTitle} ${v.nextProgress}` },
      paint: (g) => {
        g.fill(0, 0, PW, 26, 'clay.sh');
        g.fill(1, 1, PW - 2, 24, 'clay.face');
        g.text(nextHeadTxt, 4, 3, 'ember.dk', false, SMALL);
        g.text(nextTitleTxt, 4, 13, v.allDone ? 'growth.dk' : 'ink', false, SMALL);
        if (nextProgTxt) g.text(nextProgTxt, PW - 4 - nextProgW, 13, 'arm.dk', false, SMALL);
      },
    },
  ];

  return { left, right };
}
