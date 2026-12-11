// Interactive Master Workshops & Tether Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const WORKSHOP_KEYS = [
  'runesmith_hearth_forge',
  'alchemist_distillery_bench',
  'starweaver_loom_frame',
  'void_transmuter_caldera',
] as const;
export type WorkshopKey = (typeof WORKSHOP_KEYS)[number];

export const WORKSHOP_FILTER_KEYS = ['all', 'built', 'blueprint'] as const;
export type WorkshopFilterKey = (typeof WORKSHOP_FILTER_KEYS)[number];

export const ARC_TETHER_KEYS = [
  'solar_radiant_tether',
  'glacial_frost_chain',
  'tempest_chain_lightning',
  'nightlord_void_siphon',
] as const;
export type ArcTetherKey = (typeof ARC_TETHER_KEYS)[number];

export const TETHER_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type TetherFilterKey = (typeof TETHER_FILTER_KEYS)[number];

export interface WorkshopCardView {
  readonly id: WorkshopKey;
  readonly name: string;
  readonly tierLevel: number;
  readonly tierLabel: string;
  readonly specialty: string;
  readonly built: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ArcTetherCardView {
  readonly id: ArcTetherKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly effectSummary: string;
  readonly severRule: string;
  readonly rangeText: string;
  readonly source: 'hero' | 'boss';
  readonly sourceLabel: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface AtelierWords {
  readonly atlasTab: string;
  readonly vaultsTab: string;
  readonly sanctumTab: string;
  readonly atelierTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly workshopFilters: Readonly<Record<WorkshopFilterKey, string>>;
  readonly tetherFilters: Readonly<Record<TetherFilterKey, string>>;
  readonly emptyWorkshop: string;
  readonly emptyTether: string;
}

export interface AtelierSpreadView {
  readonly workshopFilter: WorkshopFilterKey;
  readonly workshops: readonly WorkshopCardView[];
  readonly workshopShortTally: string;
  readonly workshopTally: string;
  readonly selectedWorkshopId: WorkshopKey | null;
  readonly tetherFilter: TetherFilterKey;
  readonly tethers: readonly ArcTetherCardView[];
  readonly tetherTally: string;
  readonly selectedTetherId: ArcTetherKey | null;
  readonly words: AtelierWords;
  onAtlasMode(): void;
  onVaultsMode(): void;
  onSanctumMode(): void;
  onWorkshopFilter(f: WorkshopFilterKey): void;
  onSelectWorkshop(id: WorkshopKey): void;
  onTetherFilter(el: TetherFilterKey): void;
  onSelectTether(id: ArcTetherKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const WORKSHOP_ICONS: Readonly<Record<WorkshopKey, PixelMap>> = {
  runesmith_hearth_forge: pixmap({
    rows: [
      '...h...',
      '..hlh..',
      '.dhlhd.',
      'sssssss',
      '.ssiss.',
      '..sss..',
      '.sssss.',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', s: 'stone.dk', i: 'stone.lt' },
  }, 'at.ico.forge'),
  alchemist_distillery_bench: pixmap({
    rows: [
      '..g.l..',
      '...g...',
      '..sss..',
      '...s...',
      '.ssgss.',
      'sgllggs',
      '.sssss.',
    ],
    key: { l: 'growth.lt', g: 'growth.dk', s: 'stone.lt' },
  }, 'at.ico.alembic'),
  starweaver_loom_frame: pixmap({
    rows: [
      'ttttttt',
      't.cwc.t',
      't.dwd.t',
      't.cwc.t',
      't.dwd.t',
      't.cwc.t',
      'ttttttt',
    ],
    key: { t: 'timber.dk', c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'at.ico.loom'),
  void_transmuter_caldera: pixmap({
    rows: [
      '..vrv..',
      '.vvrvv.',
      'ddvvvdd',
      'dkkkkkd',
      'dkvvvkd',
      '.dkkkd.',
      '.d...d.',
    ],
    key: { v: 'violet.lt', d: 'violet.dk', r: 'rose.lt', k: 'root.0' },
  }, 'at.ico.caldera'),
};

const TETHER_ICONS: Readonly<Record<ArcTetherKey, PixelMap>> = {
  solar_radiant_tether: pixmap({
    rows: [
      '..h....',
      '.hlh...',
      'hlwlhhh',
      'lwwwhlw',
      'hlwlhhh',
      '.hlh...',
      '..h....',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', w: 'salt' },
  }, 'at.ico.solar'),
  glacial_frost_chain: pixmap({
    rows: [
      '.ccd...',
      'c.w.d..',
      'd.wcc..',
      '.ddwcc.',
      '..ddw.c',
      '..d.w.c',
      '...dcc.',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'at.ico.frost'),
  tempest_chain_lightning: pixmap({
    rows: [
      '...hb..',
      '..hbb..',
      '.hbb...',
      'bhwhhb.',
      '...bbh.',
      '..bbh..',
      '.bh....',
    ],
    key: { h: 'ember.hi', b: 'arm.lt', w: 'salt' },
  }, 'at.ico.storm'),
  nightlord_void_siphon: pixmap({
    rows: [
      '..rvr..',
      '.rdkkr.',
      'vdkkkdv',
      'rkkwkkd',
      'vdkkkdv',
      '.rkkdr.',
      '..rvr..',
    ],
    key: { v: 'violet.lt', d: 'violet.dk', r: 'rose.lt', k: 'root.0', w: 'salt' },
  }, 'at.ico.void'),
};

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

/** Wrap text for SMALL font to at most `maxLines` lines, truncating overflow with ASCII dots. */
function wrapSmall(text: string, maxW: number, maxLines: number): string[] {
  const clean = cleanSmall(text);
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = cur ? `${cur} ${word}` : word;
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
      cur = word;
    } else {
      lines.push(cutSmall(word, maxW));
      cur = '';
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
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

function filterChip(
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

function emptyCard(id: string, text: string): Node {
  const lines = wrapSmall(text, PW - 10, 2);
  return {
    id,
    x: 0,
    y: EMPTY_CARD_Y,
    w: PW,
    h: EMPTY_CARD_H,
    read: { text },
    paint: (g) => {
      g.fill(0, 0, PW, EMPTY_CARD_H, 'clay.sh');
      g.fill(1, 1, PW - 2, EMPTY_CARD_H - 2, 'clay.face');
      if (lines.length === 1) {
        g.text(lines[0], centreX(lines[0], 0, PW, SMALL), 11, 'ink.faded', false, SMALL);
      } else {
        lines.forEach((line, idx) => {
          g.text(line, centreX(line, 0, PW, SMALL), 7 + idx * 8, 'ink.faded', false, SMALL);
        });
      }
    },
  };
}

/** Resolve the primary focusable node ID on the left page (workshops). */
export function atelierFocusId(v: AtelierSpreadView): string {
  const workshops = v.workshops.slice(0, 4);
  if (v.selectedWorkshopId && workshops.some((ws) => ws.id === v.selectedWorkshopId)) {
    return `at.ws.${v.selectedWorkshopId}`;
  }
  if (workshops.length > 0) return `at.ws.${workshops[0].id}`;
  return `at.wf.${v.workshopFilter}`;
}

/** Resolve the primary focusable node ID on the right page (tethers). */
export function atelierRightFocusId(v: AtelierSpreadView): string {
  const tethers = v.tethers.slice(0, 4);
  if (v.selectedTetherId && tethers.some((th) => th.id === v.selectedTetherId)) {
    return `at.th.${v.selectedTetherId}`;
  }
  if (tethers.length > 0) return `at.th.${tethers[0].id}`;
  return `at.tf.${v.tetherFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, workshop filters, and Master Workshop cards. */
export function atelierLeftPage(v: AtelierSpreadView): Node[] {
  const w = v.words;
  const workshops = v.workshops.slice(0, 4);
  const anyBuilt =
    workshops.some((ws) => ws.built) ||
    /^([1-9]\d*)\//.test(v.workshopShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.workshopTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 34 = 126)
  const left: Node[] = [
    smallPill('at.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('at.tab.vaults', 28, 0, 30, cutSmall(w.vaultsTab, 26), false, () => v.onVaultsMode()),
    smallPill('at.tab.sanctum', 60, 0, 30, cutSmall(w.sanctumTab, 26), false, () => v.onSanctumMode()),
    smallPill('at.tab.atelier', 92, 0, 34, cutSmall(w.atelierTab, 30), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Workshop Filter Chips (22 + 2 + 30 + 2 + 26 = 82) + right-aligned short tally
  const shortTxt = cutSmall(v.workshopShortTally, 40);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('at.wf.all', 0, 13, 22, w.workshopFilters.all, v.workshopFilter === 'all', 'root.2', () => v.onWorkshopFilter('all')),
    filterChip('at.wf.built', 24, 13, 30, w.workshopFilters.built, v.workshopFilter === 'built', 'growth.dk', () => v.onWorkshopFilter('built')),
    filterChip('at.wf.blueprint', 56, 13, 26, w.workshopFilters.blueprint, v.workshopFilter === 'blueprint', 'ember.dk', () => v.onWorkshopFilter('blueprint')),
    {
      id: 'at.left.tally',
      x: 86,
      y: 14,
      w: 40,
      h: 8,
      read: { text: `${w.leftTitle} ${v.workshopTally}` },
      paint: (g) => {
        g.text(shortTxt, 40 - shortW, 1, anyBuilt ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Workshop Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!workshops.length) {
    left.push(emptyCard('at.ws.empty', w.emptyWorkshop));
    return left;
  }

  workshops.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Workshop Name + right-aligned Tier Badge (T2 Town / T3 Town / T4 Town)
    const tierTxt = cutSmall(card.tierLabel, 40);
    const tierW = measure(tierTxt, SMALL);
    const tierPillW = tierW + 4;
    const tierPillX = PW - 3 - tierPillW;
    const nameMaxW = Math.max(20, tierPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Status Badge (Built/Plan) + right-aligned Select/Tracked pill
    const statusTxt = cutSmall(card.statusLabel, 34);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;

    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;

    // Row 3 (y = 19): Specialty summary (full 118px width)
    const specTxt = cutSmall(card.specialty, 118);

    left.push({
      id: `at.ws.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.tierLabel} ${card.statusLabel} ${card.specialty}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectWorkshop(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(WORKSHOP_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Name + Tier Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(tierPillX, 1, tierPillW, 7, accentTextCol);
        g.text(tierTxt, centreX(tierTxt, tierPillX, tierPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Status Pill + Tracked/Select Action Pill
        g.fill(14, 10, statusPillW, 7, card.built ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, 14, statusPillW, SMALL), 11, card.built ? 'salt' : 'ink.faded', false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Specialty summary
        g.text(specTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental tether filters, and Tether Art cards. */
export function atelierRightPage(v: AtelierSpreadView): Node[] {
  const w = v.words;
  const tethers = v.tethers.slice(0, 4);
  const anyMastered =
    tethers.some((th) => th.mastered) ||
    /^([1-9]\d*)\//.test(v.tetherTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned tether tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.tetherTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'at.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.tetherTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('at.tf.all', 0, 13, 20, w.tetherFilters.all, v.tetherFilter === 'all', 'root.2', () => v.onTetherFilter('all')),
    filterChip('at.tf.solar', 21, 13, 26, w.tetherFilters.solar, v.tetherFilter === 'solar', 'ember.dk', () => v.onTetherFilter('solar')),
    filterChip('at.tf.frost', 48, 13, 26, w.tetherFilters.frost, v.tetherFilter === 'frost', 'cyan.dk', () => v.onTetherFilter('frost')),
    filterChip('at.tf.storm', 75, 13, 27, w.tetherFilters.storm, v.tetherFilter === 'storm', 'arm.dk', () => v.onTetherFilter('storm')),
    filterChip('at.tf.void', 103, 13, 23, w.tetherFilters.void, v.tetherFilter === 'void', 'violet.dk', () => v.onTetherFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Tether Art Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!tethers.length) {
    right.push(emptyCard('at.th.empty', w.emptyTether));
    return right;
  }

  tethers.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Name + right-aligned Max-Range Pill (18m / 14m / 20m / 22m)
    const rngTxt = cutSmall(card.rangeText, 30);
    const rngW = measure(rngTxt, SMALL);
    const rngPillW = rngW + 4;
    const rngPillX = PW - 3 - rngPillW;
    const nameMaxW = Math.max(20, rngPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Effect Summary + right-aligned Source Pill (Hero Art / Boss Link)
    const srcTxt = cutSmall(card.sourceLabel, 42);
    const srcW = measure(srcTxt, SMALL);
    const srcPillW = srcW + 4;
    const srcPillX = PW - 3 - srcPillW;
    const effMaxW = Math.max(20, srcPillX - 14 - 3);
    const effTxt = cutSmall(card.effectSummary, effMaxW);

    // Row 3 (y = 19): Sever Rule (112px) + 4x4 mastery pip at (119, 20)
    const sevTxt = cutSmall(card.severRule, 112);

    right.push({
      id: `at.th.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.rangeText} ${card.effectSummary} ${card.sourceLabel} ${card.severRule}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectTether(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(TETHER_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Name + Max-Range Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(rngPillX, 1, rngPillW, 7, accentTextCol);
        g.text(rngTxt, centreX(rngTxt, rngPillX, rngPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Effect Summary + Source Pill
        g.text(effTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(srcPillX, 10, srcPillW, 7, card.source === 'hero' ? 'violet.dk' : 'blood.dk');
        g.text(srcTxt, centreX(srcTxt, srcPillX, srcPillW, SMALL), 11, 'salt', false, SMALL);

        // Row 3 (y = 19): Sever Rule + 4x4 mastery pip
        g.text(sevTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Master Workshops & Tether Arts spread. */
export function atelierPages(v: AtelierSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: atelierLeftPage(v),
    right: atelierRightPage(v),
  };
}
