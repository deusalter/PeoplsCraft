// Interactive Sanctuary Market Stalls & Artifact Reliquary spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { para } from '../books-common';
import { smallPill } from './recipes';

export const MARKET_STALL_KEYS = [
  'blacksmith_stall',
  'apothecary_cart',
  'cartographer_kiosk',
  'relic_curio_stand',
] as const;
export type MarketStallKey = (typeof MARKET_STALL_KEYS)[number];

export const RELIQUARY_CATEGORY_KEYS = ['all', 'trophies', 'orbs', 'statues'] as const;
export type ReliquaryCategoryKey = (typeof RELIQUARY_CATEGORY_KEYS)[number];

export const RELIQUARY_LIST_VISIBLE = 4;

export interface MarketStallCardView {
  readonly id: MarketStallKey;
  readonly name: string;
  readonly specialty: string;
  readonly featuredStock: string;
  readonly tierLabel: string;
  readonly costLabel: string;
  readonly unlocked: boolean;
  readonly affordable: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface ReliquaryRowView {
  readonly id: string;
  readonly groupLabel: string;
  readonly name: string;
  readonly auraText: string;
  readonly unlocked: boolean;
  readonly pinned: boolean;
  readonly statusLabel: string;
  readonly pinLabel: string;
  readonly accent: Colour;
}

export interface MarketReliquaryWords {
  readonly townTab: string;
  readonly atlasTab: string;
  readonly shrinesTab: string;
  readonly reliquaryTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly catLabels: Readonly<Record<ReliquaryCategoryKey, string>>;
  readonly pinBtn: string;
  readonly pinnedBtn: string;
  readonly emptyText: string;
}

export interface MarketReliquarySpreadView {
  readonly stalls: readonly MarketStallCardView[];
  readonly stallsTally: string;
  readonly selectedStallId: MarketStallKey;
  readonly trackedStallId: MarketStallKey | null;
  readonly activeCategory: ReliquaryCategoryKey;
  readonly rows: readonly ReliquaryRowView[];
  readonly rowIdx: number;
  readonly scroll: number;
  readonly collectionTally: string;
  readonly unlockedCount: number;
  readonly totalCount: number;
  readonly auraSummary: string;
  readonly pinnedItemId: string | null;
  readonly words: MarketReliquaryWords;
  onTownMode(): void;
  onAtlasMode(): void;
  onShrinesMode(): void;
  onSelectStall(id: MarketStallKey): void;
  onTrackStall(id: MarketStallKey): void;
  onCategory(cat: ReliquaryCategoryKey): void;
  onRow(i: number): void;
  onScroll(d: number): void;
  onPinPedestal(id: string): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 25;
const CARD_STEP = 30;
const CARD_H = 28;
const LIST_TOP = 29;
const ROW_H = 17;
const ROW_STEP = 18;
const SCROLL_LIST_W = 113;

const CAT_ACCENTS: Readonly<Record<ReliquaryCategoryKey, Colour>> = {
  all: 'root.2',
  trophies: 'ember.dk',
  orbs: 'cyan.dk',
  statues: 'violet.dk',
};

const CAT_CHIP_LAYOUT: readonly [number, number][] = [
  [0, 23],
  [25, 38],
  [65, 25],
  [92, 34],
];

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

/** Truncate text for SMALL font using pure ASCII dots (SMALL has no Unicode ellipsis glyph). */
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

function darkAccent(c: Colour): Colour {
  if (c === 'ember.lt' || c === 'ember.hi' || c === 'ember' || c === 'dusk.lt') return 'ember.dk';
  if (c === 'cyan.lt') return 'cyan.dk';
  if (c === 'arm.lt' || c === 'arm') return 'arm.dk';
  if (c === 'growth.lt' || c === 'growth') return 'growth.dk';
  if (c === 'violet.lt') return 'violet.dk';
  if (c === 'rose.lt') return 'rose.dk';
  if (c === 'blood.lt' || c === 'blood') return 'blood.dk';
  return c;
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

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Market Stalls & Artifact Reliquary spread. */
export function marketReliquaryPages(v: MarketReliquarySpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const stalls = v.stalls.slice(0, 4);
  const rows = v.rows;
  const anyOpen = stalls.some((s) => s.unlocked);

  const maxScroll = Math.max(0, rows.length - RELIQUARY_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = rows.length ? Math.max(0, Math.min(rows.length - 1, v.rowIdx)) : 0;
  const sel = rows[chosen] ?? null;

  // ---- Left Page (126 x 148): Sanctuary Market Stalls ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 28 + 2 + 28 + 2 + 38 = 126)
  const left: Node[] = [
    smallPill('mr.mode.town', 0, 0, 26, cutSmall(w.townTab, 22), false, () => v.onTownMode()),
    smallPill('mr.mode.atlas', 28, 0, 28, cutSmall(w.atlasTab, 24), false, () => v.onAtlasMode()),
    smallPill('mr.mode.shrines', 58, 0, 28, cutSmall(w.shrinesTab, 24), false, () => v.onShrinesMode()),
    smallPill('mr.mode.reliquary', 88, 0, 38, cutSmall(w.reliquaryTab, 34), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..20 (h = 8): Left Header Bar + 1px divider rule at y = 22
  const stallsTallyTxt = cutSmall(v.stallsTally, 56);
  const stallsTallyW = measure(stallsTallyTxt, SMALL);
  const leftTitleTxt = cutSmall(w.leftTitle, Math.max(24, PW - stallsTallyW - 4));
  left.push({
    id: 'mr.left.head',
    x: 0,
    y: 13,
    w: PW,
    h: 8,
    read: { text: `${w.leftTitle} ${v.stallsTally}` },
    paint: (g) => {
      g.text(leftTitleTxt, 0, 1, 'ink', false, SMALL);
      g.text(stallsTallyTxt, PW - stallsTallyW, 1, anyOpen ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });
  left.push(rule(22));

  // y = 25..143: 4 Market Stall Cards (y = 25 + i * 30, h = 28, w = 126)
  stalls.forEach((stall, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);

    // Row 1: Name + right-aligned Status Pill
    const statusTxt = cutSmall(stall.statusLabel, 44);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 5 - 3);
    const nameTxt = cutSmall(stall.name, nameMaxW);

    // Row 2: Specialty + right-aligned Cost label
    const costTxt = cutSmall(stall.costLabel, 48);
    const costW = measure(costTxt, SMALL);
    const specMaxW = Math.max(20, PW - 3 - costW - 3 - 5);
    const specTxt = cutSmall(stall.specialty, specMaxW);

    // Row 3: Featured Stock + right-aligned Track pill/label
    const trackTxt = cutSmall(stall.trackLabel, 38);
    const trackW = measure(trackTxt, SMALL);
    const trackPillW = trackW + 4;
    const trackPillX = PW - 3 - trackPillW;
    const stockRightEdge = stall.tracked ? trackPillX : PW - 3 - trackW;
    const stockMaxW = Math.max(20, stockRightEdge - 5 - 3);
    const stockTxt = cutSmall(stall.featuredStock, stockMaxW);

    const accentTextCol = darkAccent(stall.accent);
    const statusBg: Colour = stall.unlocked && stall.affordable ? 'growth.dk' : stall.unlocked ? 'arm.dk' : 'clay.sh';
    const statusFg: Colour = stall.unlocked ? 'salt' : 'ink.faded';

    left.push({
      id: `mr.stall.${stall.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${stall.name} ${stall.tierLabel} ${stall.specialty} ${stall.costLabel} ${stall.statusLabel}`,
        on: stall.selected || stall.tracked,
      },
      on: {
        click: () => {
          v.onSelectStall(stall.id);
          v.onTrackStall(stall.id);
        },
      },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover
          ? 'salt'
          : stall.tracked || stall.selected
            ? 'root.0'
            : 'clay.sh';
        const fill: Colour = stall.selected || stall.tracked || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, stall.accent);

        // Row 1 (y = 2): Name + Status Pill
        g.text(nameTxt, 5, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, statusBg);
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, statusFg, false, SMALL);

        // Row 2 (y = 11): Specialty + Cost
        g.text(specTxt, 5, 11, accentTextCol, false, SMALL);
        g.text(costTxt, PW - 3 - costW, 11, stall.affordable ? 'ink' : 'ink.faded', false, SMALL);

        // Row 3 (y = 19): Featured Stock + Track pill/text
        g.text(stockTxt, 5, 19, 'ink.faded', false, SMALL);
        if (stall.tracked) {
          g.fill(trackPillX, 18, trackPillW, 7, 'ember.dk');
          g.text(trackTxt, centreX(trackTxt, trackPillX, trackPillW, SMALL), 19, 'salt', false, SMALL);
        } else {
          g.text(trackTxt, PW - 3 - trackW, 19, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // ---- Right Page (126 x 148): Artifact Reliquary & Sanctuary Collection ----
  // y = 0..11: Page heading (x=0, w=72) + right-aligned tally (x=74, y=2, w=52, h=9)
  const collTallyTxt = cutSmall(v.collectionTally, 52);
  const collTallyW = measure(collTallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 72, text: cut(w.rightTitle, 72) }),
    {
      id: 'mr.right.tally',
      x: 74,
      y: 2,
      w: 52,
      h: 9,
      read: { text: v.collectionTally },
      paint: (g) => {
        g.text(collTallyTxt, 52 - collTallyW, 2, v.unlockedCount > 0 ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
  ];

  // y = 14..23 (h = 10): 4 zero-ellipsis Category Filter Chips (23 + 2 + 38 + 2 + 25 + 2 + 34 = 126)
  RELIQUARY_CATEGORY_KEYS.forEach((catKey, i) => {
    const [cx, cw] = CAT_CHIP_LAYOUT[i];
    right.push(categoryChip(
      `mr.cat.${catKey}`,
      cx,
      14,
      cw,
      w.catLabels[catKey],
      v.activeCategory === catKey,
      CAT_ACCENTS[catKey],
      () => v.onCategory(catKey),
    ));
  });

  // y = 26 (h = 1): divider rule
  right.push(rule(26));

  // y = 29..100: Scrollable Reliquary List (up to 4 visible rows, h = 17, step = 18)
  const scrollable = rows.length > RELIQUARY_LIST_VISIBLE;
  const listW = scrollable ? SCROLL_LIST_W : PW;

  if (!rows.length) {
    right.push(para(0, 34, PW, w.emptyText, 'ink.faded', 3));
  } else {
    const visible = Math.min(RELIQUARY_LIST_VISIBLE, rows.length - at);
    for (let k = 0; k < visible; k++) {
      const idx = at + k;
      const row = rows[idx];
      const ry = LIST_TOP + k * ROW_STEP;
      const isChosen = idx === chosen;

      // Row 1: Name + right-aligned Status Pill
      const stTxt = cutSmall(row.statusLabel, 38);
      const stW = measure(stTxt, SMALL);
      const stPillW = stW + 4;
      const stPillX = listW - 3 - stPillW;
      const rNameMaxW = Math.max(18, stPillX - 5 - 3);
      const rNameTxt = cutSmall(row.name, rNameMaxW);

      // Row 2: Aura text + right-aligned Group label
      const grpTxt = cutSmall(row.groupLabel, 38);
      const grpW = measure(grpTxt, SMALL);
      const auraMaxW = Math.max(18, listW - 3 - grpW - 3 - 5);
      const auraTxt = cutSmall(row.auraText, auraMaxW);

      const stBg: Colour = row.pinned ? 'ember.dk' : row.unlocked ? 'growth.dk' : 'clay.sh';
      const stFg: Colour = row.pinned || row.unlocked ? 'salt' : 'ink.faded';
      const rowAccentText = darkAccent(row.accent);

      right.push({
        id: `mr.row.${k}`,
        x: 0,
        y: ry,
        w: listW,
        h: ROW_H,
        takes: true,
        focus: true,
        read: {
          label: `${row.name} ${row.auraText} ${row.groupLabel} ${row.statusLabel}`,
          on: isChosen || row.pinned,
        },
        on: {
          click: () => v.onRow(idx),
          wheel: (ev) => {
            if (!scrollable) return false;
            v.onScroll(ev.notches > 0 ? 1 : -1);
            return true;
          },
        },
        paint: (g, live) => {
          const border: Colour = live.focus && !live.hover ? 'salt' : isChosen ? 'root.0' : 'clay.sh';
          const fill: Colour = isChosen || live.hover ? 'clay.lt' : 'clay.face';
          g.fill(0, 0, listW, ROW_H, border);
          g.fill(1, 1, listW - 2, ROW_H - 2, fill);
          g.fill(1, 1, 2, ROW_H - 2, row.unlocked ? row.accent : 'clay.sh');

          // Row 1 (y = 2): Name + Status Pill
          g.text(rNameTxt, 5, 2, row.unlocked ? 'ink' : 'ink.faded', false, SMALL);
          g.fill(stPillX, 1, stPillW, 7, stBg);
          g.text(stTxt, centreX(stTxt, stPillX, stPillW, SMALL), 2, stFg, false, SMALL);

          // Row 2 (y = 10): Aura text + Group label
          g.text(auraTxt, 5, 10, row.unlocked ? rowAccentText : 'ink.faded', false, SMALL);
          g.text(grpTxt, listW - 3 - grpW, 10, 'ink.faded', false, SMALL);
        },
      });
    }

    if (scrollable) {
      if (at > 0) right.push(scrollArrow('mr.up', 115, LIST_TOP, -1, () => v.onScroll(-1)));
      if (at < maxScroll) right.push(scrollArrow('mr.down', 115, 90, 1, () => v.onScroll(1)));
    }
  }

  // y = 103 (h = 1): divider rule
  right.push(rule(103));

  // y = 106..128 (h = 22): Selected Pedestal Inspector (x=0, w=88) + Pin Button (x=90, w=36)
  const insNameTxt = sel ? cutSmall(sel.name, 88 - 8) : cutSmall(w.emptyText, 88 - 8);
  const insAuraTxt = sel ? cutSmall(sel.auraText, 88 - 8) : '';
  const insAccentText = sel ? darkAccent(sel.accent) : 'ink.faded';

  right.push({
    id: 'mr.inspect',
    x: 0,
    y: 106,
    w: 88,
    h: 22,
    read: { text: sel ? `${sel.name} ${sel.auraText}` : w.emptyText },
    paint: (g) => {
      g.fill(0, 0, 88, 22, 'clay.sh');
      g.fill(1, 1, 86, 20, 'clay.face');
      g.fill(1, 1, 2, 20, sel && sel.unlocked ? sel.accent : 'clay.sh');
      g.text(insNameTxt, 5, 3, sel && sel.unlocked ? 'ink' : 'ink.faded', false, SMALL);
      if (insAuraTxt) {
        g.text(insAuraTxt, 5, 12, sel && sel.unlocked ? insAccentText : 'ink.faded', false, SMALL);
      }
    },
  });

  const pinLabel = sel && sel.pinned ? w.pinnedBtn : w.pinBtn;
  const pinTxt = cutSmall(pinLabel, 32);
  const pinDisabled = !sel;
  right.push({
    id: 'mr.btn.pin',
    x: 90,
    y: 106,
    w: 36,
    h: 22,
    takes: !pinDisabled,
    focus: !pinDisabled,
    read: { label: pinLabel, on: Boolean(sel?.pinned) },
    on: pinDisabled ? undefined : { click: () => { if (sel) v.onPinPedestal(sel.id); } },
    paint: (g, live) => {
      const border: Colour = pinDisabled ? 'clay.sh' : live.focus && !live.hover ? 'salt' : 'root.0';
      const fill: Colour = pinDisabled
        ? 'clay.face'
        : sel!.pinned
          ? 'ember.dk'
          : live.hover
            ? 'clay.lt'
            : 'clay.face';
      const fg: Colour = pinDisabled ? 'ink.faded' : sel!.pinned ? 'salt' : 'ink';
      g.fill(0, 0, 36, 22, border);
      g.fill(1, 1, 34, 20, fill);
      g.text(pinTxt, centreX(pinTxt, 0, 36, SMALL), Math.floor((22 - SMALL.height) / 2), fg, false, SMALL);
    },
  });

  // y = 131..145 (h = 14): Sanctuary Aura Synergy Footer
  const auraFootTxt = cutSmall(v.auraSummary, PW - 4);
  right.push({
    id: 'mr.aura.foot',
    x: 0,
    y: 131,
    w: PW,
    h: 14,
    read: { text: v.auraSummary },
    paint: (g) => {
      g.fill(0, 0, PW, 14, 'clay.sh');
      g.fill(1, 1, PW - 2, 12, 'clay.face');
      g.text(
        auraFootTxt,
        centreX(auraFootTxt, 0, PW, SMALL),
        Math.floor((14 - SMALL.height) / 2),
        v.unlockedCount > 0 ? 'growth.dk' : 'ink.faded',
        false,
        SMALL,
      );
    },
  });

  return { left, right };
}
