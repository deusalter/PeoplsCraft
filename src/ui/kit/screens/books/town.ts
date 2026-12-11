// Interactive Town Roster, Prosperity & Services spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import type { Surface } from '../../surface';
import { para } from '../books-common';
import { smallPill } from './recipes';

export type TownRosterGroup = 'all' | 'housed' | 'seeking';

export const TOWN_LIST_VISIBLE = 5;

export const TOWN_GROUP_KEYS: readonly TownRosterGroup[] = [
  'all',
  'housed',
  'seeking',
] as const;

export interface TownStockRowView {
  readonly itemKey: string;
  readonly name: string;
  readonly priceLabel: string;
  readonly unlocked: boolean;
}

export interface TownsfolkRowView {
  readonly key: string;
  readonly name: string;
  readonly specialty: string;
  readonly housed: boolean;
  readonly readyToArrive: boolean;
  readonly statusLabel: string;
  readonly standingShort: string;
  readonly standingText: string;
  readonly comfortLabel: string;
  readonly bedTierLabel: string;
  readonly perkLine: string;
  readonly arrivalHint: string;
  readonly stockHead: string;
  readonly stock: readonly TownStockRowView[];
}

export interface TownRosterSpreadWords {
  readonly title: string;
  readonly standingTab: string;
  readonly townTab: string;
  readonly atlasTab: string;
  readonly studioTab?: string;
  readonly groupLabels: Readonly<Record<TownRosterGroup, string>>;
  readonly emptyText: string;
}

export interface TownRosterSpreadView {
  readonly activeGroup: TownRosterGroup;
  readonly rows: readonly TownsfolkRowView[];
  readonly rowIdx: number;
  readonly scroll: number;
  readonly rankLine: string;
  readonly housedLine: string;
  readonly housedCount: number;
  readonly prosperityFrac: number;
  readonly isMaxRank: boolean;
  readonly nextRankLine: string;
  readonly auraLine: string;
  readonly auraActive: boolean;
  readonly words: TownRosterSpreadWords;
  onStandingMode(): void;
  onAtlasMode(): void;
  onStudioMode?(): void;
  onGroup(grp: TownRosterGroup): void;
  onRow(i: number): void;
  onScroll(d: number): void;
}

const PW = PAGE_TEXT.w;
const LIST_TOP = 54;
const ROW_H = 18;
const SCROLL_LIST_W = 113;

const DOT_MARK = ['.###.', '#####', '.###.'];

const GROUP_ACCENTS: Readonly<Record<TownRosterGroup, Colour>> = {
  all: 'root.2',
  housed: 'growth.dk',
  seeking: 'arm.dk',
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

function groupChip(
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
    h: 10,
    takes: true,
    focus: true,
    read: { label, on: active },
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 10, border);
      g.fill(1, 1, w - 2, 8, active ? activeBg : live.hover ? 'clay.lt' : 'clay.face');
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

/** Build the left and right page nodes (each 126 x 148) for the Journal Living Town Roster spread. */
export function townRosterPages(v: TownRosterSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const rows = v.rows;
  const maxScroll = Math.max(0, rows.length - TOWN_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = rows.length ? Math.max(0, Math.min(rows.length - 1, v.rowIdx)) : 0;

  // ---- Left Page (126 x 148): Mode Pills + Town Prosperity Box + 3 Filter Chips + 5 Scrollable Rows ----
  const left: Node[] = v.onStudioMode && w.studioTab
    ? [
      smallPill('jr.town.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.town.town', 40, 0, 26, cutSmall(w.townTab, 22), true, () => {}),
      smallPill('jr.town.atlas', 68, 0, 28, cutSmall(w.atlasTab, 24), false, () => v.onAtlasMode()),
      smallPill('jr.town.studio', 98, 0, 28, cutSmall(w.studioTab, 24), false, () => v.onStudioMode?.()),
    ]
    : [
      smallPill('jr.town.standing', 0, 0, 44, cutSmall(w.standingTab, 40), false, () => v.onStandingMode()),
      smallPill('jr.town.town', 46, 0, 38, cutSmall(w.townTab, 34), true, () => {}),
      smallPill('jr.town.atlas', 86, 0, 40, cutSmall(w.atlasTab, 36), false, () => v.onAtlasMode()),
    ];

  // y = 14..38: Recessed clay Town Prosperity Box (w = 126, h = 24)
  const housedTxt = cutSmall(v.housedLine, 54);
  const housedW = measure(housedTxt, SMALL);
  const rankTxt = cutSmall(v.rankLine, Math.max(20, PW - 8 - housedW - 4));
  const nextTxt = cutSmall(v.nextRankLine, PW - 8);
  const frac = Math.max(0, Math.min(1, v.prosperityFrac));

  left.push({
    x: 0,
    y: 14,
    w: PW,
    h: 24,
    read: { text: `${v.rankLine} ${v.housedLine} ${v.nextRankLine}` },
    paint: (g) => {
      g.fill(0, 0, PW, 24, 'clay.sh');
      g.fill(1, 1, PW - 2, 22, 'clay.face');
      // Line 1 (y = 3..8): Rank + Housed count
      g.text(rankTxt, 4, 3, 'ink', false, SMALL);
      g.text(housedTxt, PW - 4 - housedW, 3, v.housedCount > 0 ? 'growth.dk' : 'ink.faded', false, SMALL);
      // Line 2 (y = 11..15): Prosperity progress bar (w = PW - 8, h = 4)
      const barW = PW - 8;
      g.fill(4, 11, barW, 4, 'clay.pit');
      g.fill(5, 12, barW - 2, 2, 'clay.sh');
      const fillW = Math.round((barW - 2) * frac);
      if (fillW > 0) {
        g.fill(5, 12, fillW, 1, v.isMaxRank ? 'ember.lt' : 'growth.lt');
        g.fill(5, 13, fillW, 1, v.isMaxRank ? 'ember' : 'growth');
      }
      // Line 3 (y = 17..22): Next rank summary
      g.text(nextTxt, 4, 17, 'ink.faded', false, SMALL);
    },
  });

  // y = 41..51: 3 compact group chips (x = 0, 43, 86; w = 40; h = 10)
  TOWN_GROUP_KEYS.forEach((gKey, i) => {
    left.push(groupChip(
      `jr.town.g.${gKey}`,
      i * 43,
      41,
      40,
      w.groupLabels[gKey],
      v.activeGroup === gKey,
      GROUP_ACCENTS[gKey],
      () => v.onGroup(gKey),
    ));
  });

  if (!rows.length) {
    left.push(para(0, 60, PW, w.emptyText, 'ink.faded', 3));
    return { left, right: [] };
  }

  const scrollable = rows.length > TOWN_LIST_VISIBLE;
  const listW = scrollable ? SCROLL_LIST_W : PW;
  const visible = Math.min(TOWN_LIST_VISIBLE, rows.length - at);

  for (let k = 0; k < visible; k++) {
    const idx = at + k;
    const r = rows[idx];
    const badgeTxt = cutSmall(r.statusLabel, 34);
    const badgeW = measure(badgeTxt, SMALL);
    const badgeCol: Colour = r.housed ? 'growth.dk' : r.readyToArrive ? 'arm.dk' : 'ink.faded';
    const stTxt = cutSmall(r.standingShort, 28);
    const stW = measure(stTxt, SMALL);
    const specTxt = cutSmall(r.specialty, Math.max(12, listW - 9 - stW - 4));

    const rowNode = pageRow({
      id: `jr.town.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: listW,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        // Line 1 (y = 1..10): Status indicator + Name + right-aligned status badge
        if (r.housed) g.text('{check}', 0, 1, 'growth.dk');
        else if (r.readyToArrive) g.text('{step}', 2, 1, 'arm.dk');
        else paintMark(g, DOT_MARK, 1, 'ink.faded', 4);
        const maxNameW = Math.max(12, listW - 9 - badgeW - 4);
        g.text(cut(r.name, maxNameW), 9, 1, r.housed || r.readyToArrive ? 'ink' : 'ink.faded');
        g.text(badgeTxt, listW - 2 - badgeW, 3, badgeCol, false, SMALL);
        // Line 2 (y = 11..16): Specialty + right-aligned standing notch
        g.text(specTxt, 9, 11, 'ink.faded', false, SMALL);
        g.text(stTxt, listW - 2 - stW, 11, 'ink.faded', false, SMALL);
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
    if (at > 0) left.push(scrollArrow('jr.town.up', 115, LIST_TOP, -1, () => v.onScroll(-1)));
    if (at < maxScroll) left.push(scrollArrow('jr.town.down', 115, LIST_TOP + TOWN_LIST_VISIBLE * ROW_H - 10, 1, () => v.onScroll(1)));
  }

  // ---- Right Page (126 x 148): Townsfolk Detail, Housing/Comfort, Stock Preview & Arrival/Aura ----
  const sel = rows[chosen];
  if (!sel) return { left, right: [] };

  const specHeadTxt = cutSmall(sel.specialty, 48);
  const specHeadW = measure(specHeadTxt, SMALL);
  const stHeadTxt = cutSmall(sel.standingText, 38);
  const stHeadW = measure(stHeadTxt, SMALL);
  const cmfTxt = cutSmall(sel.comfortLabel, Math.max(20, PW - 8 - stHeadW - 4));
  const bedTxt = cutSmall(sel.bedTierLabel, PW - 8);
  const perkTxt = cutSmall(sel.perkLine, PW - 8);
  const stockHeadTxt = cutSmall(sel.stockHead, PW);
  const stockRows = sel.stock.slice(0, 4);
  const hintLines = wrapSmall(sel.arrivalHint, PW - 8, 2);
  const auraLines = wrapSmall(v.auraLine, PW - 8, 2);

  const right: Node[] = [
    // y = 0..12: Townsfolk name + right-aligned specialty + clay.sh rule in one non-overlapping heading node
    {
      x: 0,
      y: 0,
      w: PW,
      h: 12,
      read: { text: `${sel.name} ${sel.specialty}` },
      paint: (g) => {
        g.text(cut(sel.name, Math.max(40, PW - specHeadW - 4)), 0, 0, 'ink');
        g.text(specHeadTxt, PW - specHeadW, 3, 'ink.faded', false, SMALL);
        g.fill(0, 11, PW, 1, 'clay.sh');
      },
    },
    // y = 14..42: Recessed clay Housing & Comfort Box (w = 126, h = 28)
    {
      x: 0,
      y: 14,
      w: PW,
      h: 28,
      read: { text: `${sel.comfortLabel} ${sel.standingText} ${sel.bedTierLabel} ${sel.perkLine}` },
      paint: (g) => {
        g.fill(0, 0, PW, 28, 'clay.sh');
        g.fill(1, 1, PW - 2, 26, 'clay.face');
        g.text(cmfTxt, 4, 3, sel.housed ? 'growth.dk' : 'ink.faded', false, SMALL);
        g.text(stHeadTxt, PW - 4 - stHeadW, 3, 'arm.dk', false, SMALL);
        g.text(bedTxt, 4, 11, 'ink', false, SMALL);
        g.text(perkTxt, 4, 19, 'ink.faded', false, SMALL);
      },
    },
    // y = 46..101: Trade Stock Preview (header + 4 compact rows)
    {
      x: 0,
      y: 46,
      w: PW,
      h: 55,
      read: { text: sel.stockHead },
      paint: (g) => {
        g.text(stockHeadTxt, 0, 0, 'ink.faded', false, SMALL);
        g.fill(0, 7, PW, 1, 'clay.sh');
        stockRows.forEach((it, i) => {
          const ry = 9 + i * 11;
          const pTxt = cutSmall(it.priceLabel, 38);
          const pW = measure(pTxt, SMALL);
          const nTxt = cutSmall(it.name, Math.max(16, PW - 4 - pW - 4));
          g.text(nTxt, 2, ry + 2, it.unlocked ? 'ink' : 'ink.faded', false, SMALL);
          g.text(pTxt, PW - 2 - pW, ry + 2, it.unlocked ? 'ember.dk' : 'ink.faded', false, SMALL);
        });
      },
    },
    // y = 104..144: Recessed clay Arrival & Services Box (w = 126, h = 40)
    {
      x: 0,
      y: 104,
      w: PW,
      h: 40,
      read: { text: `${sel.arrivalHint} ${v.auraLine}` },
      paint: (g) => {
        g.fill(0, 0, PW, 40, 'clay.sh');
        g.fill(1, 1, PW - 2, 38, 'clay.face');
        hintLines.forEach((line, i) => {
          g.text(line, 4, 3 + i * 8, 'ink', false, SMALL);
        });
        g.fill(3, 20, PW - 6, 1, 'clay.sh');
        auraLines.forEach((line, i) => {
          g.text(line, 4, 22 + i * 8, v.auraActive ? 'growth.dk' : 'ink.faded', false, SMALL);
        });
      },
    },
  ];

  return { left, right };
}
