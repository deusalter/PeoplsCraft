// Interactive World Encounters & Realms Guide spread inside the Journal's Guide section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import type { Surface } from '../../surface';
import { inkLine, para } from '../books-common';
import { smallPill } from './recipes';

export const ENCOUNTER_LIST_VISIBLE = 8;

export const ENCOUNTER_FILTER_KEYS = [
  'all',
  'events',
  'dungeons',
  'trials',
  'realms',
] as const;

export type EncounterFilterKey = (typeof ENCOUNTER_FILTER_KEYS)[number];

export interface EncounterRowView {
  readonly id: string;
  readonly category: Exclude<EncounterFilterKey, 'all'>;
  readonly name: string;
  readonly realmLabel: string;
  readonly tier: number;
  readonly tierTag: string;
  readonly levelTag: string;
  readonly recommendedLevel: number;
  readonly triggerHint: string;
  readonly rewardSummary: string;
  readonly tacticalTip: string;
  readonly discovered: boolean;
  readonly cleared: boolean;
  readonly clearCount: number;
  readonly bestGrade: string | null;
  readonly gradeTag?: string | null;
  readonly activeNow: boolean;
  readonly statusTag: string;
}

export interface EncounterGuideWords {
  readonly title: string;
  readonly bestiaryTab: string;
  readonly tasksTab: string;
  readonly worldTab?: string;
  readonly crucibleTab?: string;
  readonly filters: Readonly<Record<EncounterFilterKey, string>>;
  readonly filterHead: Readonly<Record<EncounterFilterKey, string>>;
  readonly clearedTally: string;
  readonly triggerHead: string;
  readonly rewardsHead: string;
  readonly tipHead: string;
  readonly emptyFilter: string;
  readonly moreAbove: string;
  readonly moreBelow: string;
}

export interface EncounterGuideView {
  readonly ['filter']: EncounterFilterKey;
  readonly row: number;
  readonly scroll: number;
  readonly items: readonly EncounterRowView[];
  readonly words: EncounterGuideWords;
  onFilter(f: EncounterFilterKey): void;
  onRow(i: number): void;
  onScroll(d: number): void;
  onBestiaryMode(): void;
  onTasksMode(): void;
  onCrucibleMode?(): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const LIST_W = 113;
const LIST_TOP = 51;
const ROW_H = 12;

const OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];
const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];
const LIVE_MARK = ['..#..', '.#+#.', '#+++#', '.#+#.', '..#..'];

function paintMark(g: Surface, rows: readonly string[], x: number, c: Colour, y: number, inner?: Colour): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      const ch = r[i];
      if (ch === '#') g.fill(x + i, y + j, 1, 1, c);
      else if (ch === '+' && inner) g.fill(x + i, y + j, 1, 1, inner);
    }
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

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

function scrollArrow(id: string, x: number, y: number, d: -1 | 1, says: string, onPress: () => void): Node {
  return {
    id,
    x,
    y,
    w: 11,
    h: 10,
    takes: true,
    focus: true,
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

function smallHeading(y: number, text: string, c: Colour): Node {
  const txt = cutSmall(text, PW);
  return {
    x: 0,
    y,
    w: PW,
    h: 7,
    read: { text },
    paint: (g) => {
      g.text(txt, 0, 1, c, false, SMALL);
    },
  };
}

/** Build the left and right page nodes (each 126 x 148) for the Journal World Encounters & Realms Guide. */
export function encounterGuidePages(v: EncounterGuideView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const items = v.items;
  const maxScroll = Math.max(0, items.length - ENCOUNTER_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = items.length ? Math.max(0, Math.min(items.length - 1, v.row)) : 0;
  const tallyW = measure(w.clearedTally);
  const anyCleared = w.clearedTally.length > 0 && !w.clearedTally.startsWith('0/');

  // ---- Left Page (126 x 148): Header + 2-Row Category Filter Pills + Tally + 8-Row Scrollable List ----
  const hasCrucible = Boolean(v.onCrucibleMode && w.crucibleTab);
  const topHeader: Node[] = hasCrucible
    ? [
      smallPill('enc.mode.tasks', 0, 0, 25, cutSmall(w.tasksTab, 21), false, () => v.onTasksMode()),
      smallPill('enc.mode.bestiary', 27, 0, 29, cutSmall(w.bestiaryTab, 25), false, () => v.onBestiaryMode()),
      smallPill('enc.mode.encounters', 58, 0, 27, cutSmall(w.worldTab ?? w.title, 23), true, () => {}, { activeBg: 'ember.dk' }),
      smallPill('enc.mode.crucible', 87, 0, 39, cutSmall(w.crucibleTab!, 35), false, () => v.onCrucibleMode?.()),
    ]
    : [
      pageHeading({ x: 0, y: 0, w: 54, text: cut(w.title, 54) }),
      smallPill('enc.mode.bestiary', 56, 0, 34, cutSmall(w.bestiaryTab, 30), false, () => v.onBestiaryMode()),
      smallPill('enc.mode.tasks', 92, 0, 34, cutSmall(w.tasksTab, 30), false, () => v.onTasksMode()),
    ];

  const left: Node[] = [
    ...topHeader,
    // Row 1 filters (y = 14): All (0..26) | Events (28..74) | Dungeons (76..126)
    smallPill('enc.cat.all', 0, 14, 26, cutSmall(w.filters.all, 22), v.filter === 'all', () => v.onFilter('all'), { tip: w.filterHead.all }),
    smallPill('enc.cat.events', 28, 14, 46, cutSmall(w.filters.events, 42), v.filter === 'events', () => v.onFilter('events'), { tip: w.filterHead.events, activeBg: 'ember.dk' }),
    smallPill('enc.cat.dungeons', 76, 14, 50, cutSmall(w.filters.dungeons, 46), v.filter === 'dungeons', () => v.onFilter('dungeons'), { tip: w.filterHead.dungeons, activeBg: 'violet.dk' }),
    // Row 2 filters (y = 27): Trials (0..60) | Realms (62..126)
    smallPill('enc.cat.trials', 0, 27, 60, cutSmall(w.filters.trials, 56), v.filter === 'trials', () => v.onFilter('trials'), { tip: w.filterHead.trials, activeBg: 'blood.dk' }),
    smallPill('enc.cat.realms', 62, 27, 64, cutSmall(w.filters.realms, 60), v.filter === 'realms', () => v.onFilter('realms'), { tip: w.filterHead.realms, activeBg: 'arm.dk' }),
    // Active filter heading + cleared tally (y = 40..50)
    inkLine(0, 40, Math.max(12, PW - tallyW - 4), cut(w.filterHead[v.filter], Math.max(12, PW - tallyW - 4)), 'ink'),
    inkLine(PW - tallyW - 2, 40, tallyW + 2, w.clearedTally, anyCleared ? 'growth.dk' : 'ink.faded', true),
  ];

  if (!items.length) {
    left.push(para(0, 56, PW, w.emptyFilter, 'ink.faded', 3));
    return { left, right: [] };
  }

  const count = Math.min(ENCOUNTER_LIST_VISIBLE, items.length - at);
  for (let k = 0; k < count; k++) {
    const idx = at + k;
    const entry = items[idx];
    const badgeRaw = entry.bestGrade ? `${entry.tierTag} ${entry.bestGrade}` : entry.tierTag;
    const badge = cutSmall(badgeRaw, 32);
    const badgeW = badge ? measure(badge, SMALL) : 0;
    const rowNode = pageRow({
      id: `enc.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: LIST_W,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        if (entry.activeNow) {
          paintMark(g, LIVE_MARK, 1, 'ember.dk', 3, 'ember.hi');
        } else if (entry.cleared) {
          g.text('{check}', 0, 1, 'growth.dk');
        } else if (entry.discovered) {
          paintMark(g, OPEN_MARK, 1, 'ink', 3);
        } else {
          paintMark(g, LOCK_MARK, 1, 'ink.faded', 3);
        }
        const nameX = 9;
        const maxW = Math.max(12, LIST_W - nameX - (badgeW ? badgeW + 4 : 2));
        const nameCol: Colour = entry.activeNow || entry.cleared || entry.discovered ? 'ink' : 'ink.faded';
        g.text(cut(entry.name, maxW), nameX, 1, nameCol);
        if (badge) {
          const badgeCol: Colour = entry.activeNow ? 'ember.dk' : entry.cleared ? 'growth.dk' : 'ink.faded';
          g.text(badge, LIST_W - 2 - badgeW, 3, badgeCol, false, SMALL);
        }
      },
    });
    rowNode.on = {
      ...rowNode.on,
      wheel: (ev) => {
        v.onScroll(ev.notches > 0 ? 1 : -1);
        return true;
      },
    };
    left.push(rowNode);
  }

  if (at > 0) left.push(scrollArrow('enc.up', 115, LIST_TOP, -1, w.moreAbove, () => v.onScroll(-1)));
  if (at < maxScroll) left.push(scrollArrow('enc.down', 115, PAGE_FOOT - 10, 1, w.moreBelow, () => v.onScroll(1)));

  // ---- Right Page (126 x 148): Selected Encounter Tactical Briefing Card ----
  const sel = items[chosen];
  if (!sel) return { left, right: [] };

  const statusC: Colour = sel.activeNow
    ? 'ember.dk'
    : sel.cleared
      ? 'growth.dk'
      : sel.discovered
        ? 'ink'
        : 'ink.faded';
  const statusW = measure(sel.statusTag);

  const tierTxt = cutSmall(sel.tierTag, 24);
  const tierW = measure(tierTxt, SMALL);
  const rightMetaRaw = sel.gradeTag ?? sel.bestGrade ?? sel.statusTag;
  const rightMetaTxt = cutSmall(rightMetaRaw, 54);
  const rightMetaW = measure(rightMetaTxt, SMALL);
  const midStart = 3 + tierW + 4;
  const midEnd = PW - 3 - rightMetaW - 4;
  const midAvail = Math.max(0, midEnd - midStart);
  const levelTxt = midAvail >= 12 ? cutSmall(sel.levelTag, midAvail) : '';

  const right: Node[] = [
    // y = 0..12: Encounter name heading
    pageHeading({ x: 0, y: 0, w: PW, text: cut(sel.name, PW) }),
    // y = 14..24: Realm label on left + colour-coded status tag on right
    inkLine(0, 14, Math.max(12, PW - statusW - 4), cut(sel.realmLabel, Math.max(12, PW - statusW - 4)), 'ink.faded'),
    inkLine(PW - statusW - 2, 14, statusW + 2, sel.statusTag, statusC, true),
    // y = 25: Divider rule
    rule(25),
    // y = 28..56: Trigger heading + 2-line wrapped trigger hint
    smallHeading(28, w.triggerHead, 'ink.faded'),
    para(0, 36, PW, sel.triggerHint, 'ink', 2),
    // y = 58..69: Compact metadata strip (h = 11) with Tier, Level, and Grade/Status in SMALL
    {
      x: 0,
      y: 58,
      w: PW,
      h: 11,
      read: { text: [sel.tierTag, sel.levelTag, rightMetaRaw].filter(Boolean).join(' ') },
      paint: (g) => {
        g.fill(0, 0, PW, 11, 'clay.sh');
        g.fill(1, 1, PW - 2, 9, 'clay.face');
        if (tierTxt) g.text(tierTxt, 3, 3, 'ink', false, SMALL);
        if (levelTxt) g.text(levelTxt, centreX(levelTxt, midStart, midAvail, SMALL), 3, 'ink.faded', false, SMALL);
        if (rightMetaTxt) {
          const rightCol: Colour = sel.bestGrade ? 'ember.dk' : statusC;
          g.text(rightMetaTxt, PW - 3 - rightMetaW, 3, rightCol, false, SMALL);
        }
      },
    },
    // y = 72: Divider rule
    rule(72),
    // y = 75..103: Rewards heading + 2-line wrapped reward summary
    smallHeading(75, w.rewardsHead, 'ink.faded'),
    para(0, 83, PW, sel.rewardSummary, 'ink', 2),
    // y = 105: Divider rule
    rule(105),
    // y = 108..146: Tactical tip heading + 3-line wrapped tactical tip
    smallHeading(108, w.tipHead, 'ember.dk'),
    para(0, 116, PW, sel.tacticalTip, 'ink', 3),
  ];

  return { left, right };
}
