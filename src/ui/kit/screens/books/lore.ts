// Interactive Lore Codex & Adventure Deeds spread inside the Journal's Crew section.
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

export const LORE_LIST_VISIBLE = 6;

export const LORE_CATEGORY_KEYS = ['sites', 'eight', 'realms', 'ledger'] as const;
export type LoreCategoryKey = (typeof LORE_CATEGORY_KEYS)[number];
export type LoreMasteryRank = 'novice' | 'wayfarer' | 'veteran' | 'champion' | 'ascendant';

export interface LoreEntryView {
  readonly id: string;
  readonly category: Exclude<LoreCategoryKey, 'ledger'>;
  readonly title: string;
  readonly veiledTitle: string;
  readonly subtitle: string;
  readonly discovered: boolean;
  readonly loreStepCount: number;
  readonly loreStepTotal: number;
  readonly stepTag: string;
  readonly bodyText: string;
  readonly veiledHint: string;
  readonly footerTag: string;
}

export interface LedgerRowView {
  readonly id: string;
  readonly label: string;
  readonly valueText: string;
  readonly frac: number;
  readonly complete: boolean;
}

export interface LoreCodexWords {
  readonly title: string;
  readonly crewTab: string;
  readonly buildTab: string;
  readonly milestonesTab: string;
  readonly loreTab: string;
  readonly catLabels: Readonly<Record<LoreCategoryKey, string>>;
  readonly ledgerTitle: string;
  readonly discoveredTag: string;
  readonly veiledTag: string;
  readonly masteryHead: string;
  readonly stepsHead: string;
  readonly emptyText: string;
}

export interface LoreCodexView {
  readonly activeCategory: LoreCategoryKey;
  readonly entries: readonly LoreEntryView[];
  readonly rowIdx: number;
  readonly scroll: number;
  readonly discoveryTally: string;
  readonly completionPct: number;
  readonly masteryRank: LoreMasteryRank;
  readonly masteryRankLabel: string;
  readonly masteryScorePct: number;
  readonly masteryScoreText: string;
  readonly bossSummaryLine: string;
  readonly worldSummaryLine: string;
  readonly gearSummaryLine: string;
  readonly ledgerRows: readonly LedgerRowView[];
  readonly words: LoreCodexWords;
  onCrewMode(): void;
  onBuildMode(): void;
  onMilestonesMode(): void;
  onCategory(cat: LoreCategoryKey): void;
  onRow(i: number): void;
  onScroll(d: number): void;
}

const PW = PAGE_TEXT.w;
const LIST_TOP = 51;
const ROW_H = 15;
const LIST_W = 113;

const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];

const CAT_ACCENTS: Readonly<Record<LoreCategoryKey, Colour>> = {
  sites: 'growth.dk',
  eight: 'blood.dk',
  realms: 'violet.dk',
  ledger: 'ember.dk',
};

const RANK_TONES: Readonly<Record<LoreMasteryRank, Colour>> = {
  novice: 'clay.dk',
  wayfarer: 'growth.dk',
  veteran: 'arm.dk',
  champion: 'ember.dk',
  ascendant: 'violet.dk',
};

const RANK_TEXT: Readonly<Record<LoreMasteryRank, Colour>> = {
  novice: 'salt',
  wayfarer: 'salt',
  veteran: 'salt',
  champion: 'ember.hi',
  ascendant: 'salt',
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

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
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

/** Build the left and right page nodes (each 126 x 148) for the Journal Lore Codex & Adventure Deeds spread. */
export function loreCodexPages(v: LoreCodexView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const rankTone = RANK_TONES[v.masteryRank];
  const rankTextCol = RANK_TEXT[v.masteryRank];

  // ---- Left Page (126 x 148): 4 Mode Pills + Discovery/Mastery Banner + 4 Category Pills + List / Crest ----
  const left: Node[] = [
    smallPill('lr.mode.crew', 0, 0, 28, cutSmall(w.crewTab, 24), false, () => v.onCrewMode()),
    smallPill('lr.mode.build', 30, 0, 30, cutSmall(w.buildTab, 26), false, () => v.onBuildMode()),
    smallPill('lr.mode.milestones', 62, 0, 32, cutSmall(w.milestonesTab, 28), false, () => v.onMilestonesMode()),
    smallPill('lr.mode.lore', 96, 0, 30, cutSmall(w.loreTab, 26), true, () => {}, { activeBg: 'violet.dk' }),
  ];

  // y = 14..34: Recessed clay Discovery & Mastery Banner (w = 126, h = 20)
  const rankTxt = cutSmall(v.masteryRankLabel, 44);
  const rankPillW = Math.min(48, measure(rankTxt, SMALL) + 6);
  const tallyTxt = cutSmall(v.discoveryTally, Math.max(20, PW - 8 - rankPillW - 4));
  const pctFrac = Math.max(0, Math.min(1, v.completionPct / 100));

  left.push({
    x: 0,
    y: 14,
    w: PW,
    h: 20,
    read: { text: `${v.discoveryTally} ${v.masteryRankLabel}` },
    paint: (g) => {
      g.fill(0, 0, PW, 20, 'clay.sh');
      g.fill(1, 1, PW - 2, 18, 'clay.face');
      // Line 1 (y = 3): discovery tally on left + color-coded Mastery Rank pill on right
      g.text(tallyTxt, 4, 4, 'ink', false, SMALL);
      const pillX = PW - 4 - rankPillW;
      g.fill(pillX, 2, rankPillW, 9, 'root.0');
      g.fill(pillX + 1, 3, rankPillW - 2, 7, rankTone);
      g.text(rankTxt, centreX(rankTxt, pillX, rankPillW, SMALL), 4, rankTextCol, false, SMALL);
      // Line 2 (y = 12, h = 4): sleek progress bar across x = 4..122
      const barW = PW - 8;
      g.fill(4, 12, barW, 4, 'root.0');
      g.fill(5, 13, barW - 2, 2, 'clay.sh');
      const fillW = Math.round((barW - 2) * pctFrac);
      if (fillW > 0) g.fill(5, 13, fillW, 2, rankTone);
    },
  });

  // y = 37..48: 4 Category Filter Pills (h = 11)
  left.push(
    smallPill('lr.cat.sites', 0, 37, 30, cutSmall(w.catLabels.sites, 26), v.activeCategory === 'sites', () => v.onCategory('sites'), { activeBg: CAT_ACCENTS.sites }),
    smallPill('lr.cat.eight', 32, 37, 30, cutSmall(w.catLabels.eight, 26), v.activeCategory === 'eight', () => v.onCategory('eight'), { activeBg: CAT_ACCENTS.eight }),
    smallPill('lr.cat.realms', 64, 37, 30, cutSmall(w.catLabels.realms, 26), v.activeCategory === 'realms', () => v.onCategory('realms'), { activeBg: CAT_ACCENTS.realms }),
    smallPill('lr.cat.ledger', 96, 37, 30, cutSmall(w.catLabels.ledger, 26), v.activeCategory === 'ledger', () => v.onCategory('ledger'), { activeBg: CAT_ACCENTS.ledger }),
  );

  // ---- Ledger / Adventure Deeds Mode ----
  if (v.activeCategory === 'ledger') {
    const masteryHeadTxt = cutSmall(w.masteryHead, PW - 8);
    const rankBigTxt = cut(v.masteryRankLabel, PW - 10);
    const scoreTxt = cutSmall(v.masteryScoreText, 30);
    const scoreW = measure(scoreTxt, SMALL);
    const scoreFrac = Math.max(0, Math.min(1, v.masteryScorePct / 100));
    const crestBarFill: Colour = v.masteryRank === 'ascendant' ? 'violet.dk' : 'ember.dk';
    const rankTitleCol: Colour = v.masteryRank === 'novice' ? 'ink' : rankTone;

    const bossSumTxt = cutSmall(v.bossSummaryLine, PW - 8);
    const worldSumTxt = cutSmall(v.worldSummaryLine, PW - 8);
    const gearSumTxt = cutSmall(v.gearSummaryLine, PW - 8);
    const discSumTxt = cutSmall(v.discoveryTally, PW - 8);

    // y = 52..90 (h = 38): Sculpted Mastery Rank Card
    left.push({
      id: 'lr.crest',
      x: 0,
      y: 52,
      w: PW,
      h: 38,
      read: { text: `${w.masteryHead} ${v.masteryRankLabel} ${v.masteryScoreText}` },
      paint: (g) => {
        g.fill(0, 0, PW, 38, 'clay.sh');
        g.fill(1, 1, PW - 2, 36, 'clay.face');
        g.fill(2, 2, PW - 4, 1, rankTone);
        g.text(masteryHeadTxt, centreX(masteryHeadTxt, 0, PW, SMALL), 5, 'ink.faded', false, SMALL);
        g.text(rankBigTxt, centreX(rankBigTxt, 0, PW), 13, rankTitleCol);
        const barW = Math.max(40, PW - 12 - scoreW - 4);
        g.fill(6, 27, barW, 5, 'root.0');
        g.fill(7, 28, barW - 2, 3, 'clay.sh');
        const fw = Math.round((barW - 2) * scoreFrac);
        if (fw > 0) g.fill(7, 28, fw, 3, crestBarFill);
        g.text(scoreTxt, PW - 6 - scoreW, 27, 'ink', false, SMALL);
      },
    });

    // y = 94..117 (h = 23): Bosses & World Summary Card
    left.push({
      id: 'lr.sum.world',
      x: 0,
      y: 94,
      w: PW,
      h: 23,
      read: { text: `${v.bossSummaryLine} ${v.worldSummaryLine}` },
      paint: (g) => {
        g.fill(0, 0, PW, 23, 'clay.sh');
        g.fill(1, 1, PW - 2, 21, 'clay.face');
        g.text(bossSumTxt, 4, 4, 'ink', false, SMALL);
        g.text(worldSumTxt, 4, 13, 'ink.faded', false, SMALL);
      },
    });

    // y = 121..144 (h = 23): Gear/Trials & Lore Summary Card
    left.push({
      id: 'lr.sum.gear',
      x: 0,
      y: 121,
      w: PW,
      h: 23,
      read: { text: `${v.gearSummaryLine} ${v.discoveryTally}` },
      paint: (g) => {
        g.fill(0, 0, PW, 23, 'clay.sh');
        g.fill(1, 1, PW - 2, 21, 'clay.face');
        g.text(gearSumTxt, 4, 4, 'ink', false, SMALL);
        g.text(discSumTxt, 4, 13, 'violet.dk', false, SMALL);
      },
    });

    // ---- Right Page (126 x 148): Full 9-Row Adventure Scorecard ----
    const right: Node[] = [
      pageHeading({ x: 0, y: 0, w: PW, text: cut(w.ledgerTitle, PW) }),
    ];

    const ledgerSlice = v.ledgerRows.slice(0, 9);
    ledgerSlice.forEach((row, i) => {
      const valTxt = cutSmall(row.valueText, 40);
      const valW = measure(valTxt, SMALL);
      const lblTxt = cutSmall(row.label, Math.max(20, PW - valW - 4));
      const rFrac = Math.max(0, Math.min(1, row.frac));
      const rowY = 15 + i * 14;
      right.push({
        id: `lr.lg.${i}`,
        x: 0,
        y: rowY,
        w: PW,
        h: 14,
        read: { text: `${row.label} ${row.valueText}` },
        paint: (g) => {
          g.text(lblTxt, 0, 1, 'ink', false, SMALL);
          g.text(valTxt, PW - valW, 1, row.complete ? 'growth.dk' : 'ink', false, SMALL);
          g.fill(0, 8, PW, 2, 'clay.sh');
          const fw = Math.round(PW * rFrac);
          if (fw > 0) g.fill(0, 8, fw, 2, row.complete ? 'growth.dk' : 'ember.dk');
        },
      });
    });

    return { left, right };
  }

  // ---- Lore Categories Mode (sites | eight | realms) ----
  const entries = v.entries;
  if (!entries.length) {
    left.push(para(0, 56, PW, w.emptyText, 'ink.faded', 3));
    return { left, right: [] };
  }

  const maxScroll = Math.max(0, entries.length - LORE_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = Math.max(0, Math.min(entries.length - 1, v.rowIdx));
  const scrollable = entries.length > LORE_LIST_VISIBLE;
  const visible = Math.min(LORE_LIST_VISIBLE, entries.length - at);

  for (let k = 0; k < visible; k++) {
    const idx = at + k;
    const entry = entries[idx];
    const tagTxt = cutSmall(entry.stepTag, 22);
    const tagW = measure(tagTxt, SMALL);
    const titleMaxW = Math.max(16, LIST_W - 10 - tagW - 3);
    const titleTxt = cut(entry.discovered ? entry.title : entry.veiledTitle, titleMaxW);
    const fullSteps = entry.discovered && entry.loreStepTotal > 0 && entry.loreStepCount >= entry.loreStepTotal;
    const stepFrac = entry.discovered && entry.loreStepTotal > 0
      ? Math.max(0, Math.min(1, entry.loreStepCount / entry.loreStepTotal))
      : 0;

    const rowNode = pageRow({
      id: `lr.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: LIST_W,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        if (entry.discovered) g.text('{check}', 0, 1, 'growth.dk');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded', 3);
        g.text(titleTxt, 10, 1, entry.discovered ? 'ink' : 'ink.faded');
        g.text(tagTxt, LIST_W - 2 - tagW, 3, fullSteps ? 'growth.dk' : entry.discovered ? 'ember.dk' : 'ink.faded', false, SMALL);
        // Line 2 (y = 11, h = 2): micro chronicle progress bar
        g.fill(10, 11, 99, 2, 'clay.sh');
        const fw = Math.round(99 * stepFrac);
        if (fw > 0) g.fill(10, 11, fw, 2, fullSteps ? 'growth' : 'violet.dk');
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
    if (at > 0) left.push(scrollArrow('lr.up', 115, LIST_TOP, -1, () => v.onScroll(-1)));
    if (at < maxScroll) left.push(scrollArrow('lr.down', 115, LIST_TOP + LORE_LIST_VISIBLE * ROW_H - 10, 1, () => v.onScroll(1)));
  }

  // ---- Right Page (126 x 148): Selected Lore Entry Detail Panel ----
  const sel = entries[chosen];
  if (!sel) return { left, right: [] };

  const selTitle = cut(sel.discovered ? sel.title : sel.veiledTitle, PW);
  const statusTxt = cutSmall(sel.discovered ? w.discoveredTag : w.veiledTag, 48);
  const statusW = measure(statusTxt, SMALL);
  const subTxt = cutSmall(sel.subtitle, Math.max(20, PW - statusW - 4));
  const stepsHeadTxt = cutSmall(w.stepsHead, 70);
  const stepTagTxt = cutSmall(sel.stepTag, 32);
  const stepTagW = measure(stepTagTxt, SMALL);
  const footerTxt = cutSmall(sel.footerTag, PW);
  const pipTotal = Math.max(1, Math.min(7, sel.loreStepTotal));
  const pipCount = Math.max(0, Math.min(pipTotal, sel.loreStepCount));
  const pipsComplete = sel.discovered && pipCount >= pipTotal;

  const right: Node[] = [
    // y = 0..12: Heading
    pageHeading({ x: 0, y: 0, w: PW, text: selTitle }),
    // y = 14..24: Subtitle + Discovery Tag (single merged node -> zero overlap)
    {
      x: 0,
      y: 14,
      w: PW,
      h: 10,
      read: { text: `${sel.subtitle} ${sel.discovered ? w.discoveredTag : w.veiledTag}` },
      paint: (g) => {
        g.text(subTxt, 0, 2, 'ink.faded', false, SMALL);
        g.text(statusTxt, PW - statusW, 2, sel.discovered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 26: Rule
    rule(26),
    // y = 29..109: Chronicle Body or Veiled Hint (max 8 lines -> h <= 80, strictly above y = 116)
    para(0, 29, PW, sel.discovered ? sel.bodyText : sel.veiledHint, sel.discovered ? 'ink' : 'ink.faded', 8),
    // y = 116: Lower Rule
    rule(116),
    // y = 119..147: Chronicle Step Pips & Footer Tag
    {
      id: 'lr.steps',
      x: 0,
      y: 119,
      w: PW,
      h: 28,
      read: { text: `${w.stepsHead} ${sel.stepTag} ${sel.footerTag}` },
      paint: (g) => {
        g.text(stepsHeadTxt, 0, 1, 'ink.faded', false, SMALL);
        g.text(stepTagTxt, PW - stepTagW, 1, pipsComplete ? 'growth.dk' : sel.discovered ? 'ink' : 'ink.faded', false, SMALL);
        const gap = 2;
        const pipW = Math.max(4, Math.floor((PW - gap * (pipTotal - 1)) / pipTotal));
        for (let p = 0; p < pipTotal; p++) {
          const px = p * (pipW + gap);
          g.fill(px, 10, pipW, 5, 'root.0');
          const fillCol: Colour = p < pipCount
            ? (pipsComplete ? 'growth' : 'violet.lt')
            : 'clay.sh';
          g.fill(px + 1, 11, pipW - 2, 3, fillCol);
        }
        if (footerTxt) {
          g.text(footerTxt, 0, 19, sel.discovered ? 'ember.dk' : 'ink.faded', false, SMALL);
        }
      },
    },
  ];

  return { left, right };
}
