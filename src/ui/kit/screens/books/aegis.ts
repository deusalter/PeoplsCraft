// Interactive Sanctuary Oath-Braziers & Elemental Aegis-Ward Domes spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_BRAZIER_KEYS = [
  'solar_hearth_brazier',
  'glacial_cairn_brazier',
  'tempest_arc_brazier',
  'nightlord_censer_brazier',
] as const;
export type SanctuaryBrazierKey = (typeof SANCTUARY_BRAZIER_KEYS)[number];

export const BRAZIER_FILTER_KEYS = ['all', 'kindled', 'unlit'] as const;
export type BrazierFilterKey = (typeof BRAZIER_FILTER_KEYS)[number];

export const AEGIS_DOME_KEYS = [
  'solar_bastion_dome',
  'glacial_prism_aegis',
  'tempest_vortex_barrier',
  'nightlord_eclipse_sanctum',
] as const;
export type AegisDomeKey = (typeof AEGIS_DOME_KEYS)[number];

export const DOME_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type DomeFilterKey = (typeof DOME_FILTER_KEYS)[number];

export interface SanctuaryBrazierCardView {
  readonly id: SanctuaryBrazierKey;
  readonly name: string;
  readonly terraceLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly kindled: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface AegisDomeCardView {
  readonly id: AegisDomeKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly domeTag: string;
  readonly shellSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface AegisWords {
  readonly atlasTab: string;
  readonly solsticeTab: string;
  readonly vesperTab: string;
  readonly aegisTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly brazierFilters: Readonly<Record<BrazierFilterKey, string>>;
  readonly domeFilters: Readonly<Record<DomeFilterKey, string>>;
  readonly emptyBrazier: string;
  readonly emptyDome: string;
}

export interface AegisSpreadView {
  readonly brazierFilter: BrazierFilterKey;
  readonly braziers: readonly SanctuaryBrazierCardView[];
  readonly brazierShortTally: string;
  readonly brazierTally: string;
  readonly selectedBrazierId: SanctuaryBrazierKey | null;
  readonly domeFilter: DomeFilterKey;
  readonly domes: readonly AegisDomeCardView[];
  readonly domeTally: string;
  readonly selectedDomeId: AegisDomeKey | null;
  readonly words: AegisWords;
  onAtlasMode(): void;
  onSolsticeMode(): void;
  onVesperMode(): void;
  onBrazierFilter(f: BrazierFilterKey): void;
  onSelectBrazier(id: SanctuaryBrazierKey): void;
  onDomeFilter(el: DomeFilterKey): void;
  onSelectDome(id: AegisDomeKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SANCTUARY_BRAZIER_ICONS: Readonly<Record<SanctuaryBrazierKey, PixelMap>> = {
  solar_hearth_brazier: pixmap({
    rows: [
      '...w...',
      '..ywy..',
      '.yoOoy.',
      '.ggggg.',
      '..gGg..',
      '.g.g.g.',
      'd..d..d',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', G: 'timber.lt', d: 'stone.dk' },
  }, 'ag.ico.hearth'),
  glacial_cairn_brazier: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.cCcCc.',
      '.hhhhh.',
      '..sss..',
      '.sddds.',
      'ddddddd',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'ag.ico.cairn'),
  tempest_arc_brazier: pixmap({
    rows: [
      '.b.y.b.',
      '..bwb..',
      '.B.y.B.',
      '.tTtTt.',
      '..uTu..',
      '.tTtTt.',
      '..ddd..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'ag.ico.arc'),
  nightlord_censer_brazier: pixmap({
    rows: [
      '...p...',
      '..rvr..',
      '.v.w.v.',
      '.pVpVp.',
      '.pkVkp.',
      '..pVp..',
      '...p...',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'ag.ico.censer'),
};

const AEGIS_DOME_ICONS: Readonly<Record<AegisDomeKey, PixelMap>> = {
  solar_bastion_dome: pixmap({
    rows: [
      '..ywy..',
      '.yoooy.',
      'yoOwoOy',
      'oO...Oo',
      'gO.w.Og',
      'ggggggg',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', d: 'ember.dk' },
  }, 'ag.ico.bastion'),
  glacial_prism_aegis: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.cwCwc.',
      'cC.w.Cc',
      'bC...Cb',
      '.bCCCb.',
      '..bbb..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', b: 'arm.lt' },
  }, 'ag.ico.prism'),
  tempest_vortex_barrier: pixmap({
    rows: [
      '..bwb..',
      '.bByBb.',
      'B.y.y.B',
      'B..w..B',
      'd.b.b.d',
      'dBdddBd',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'ag.ico.vortex'),
  nightlord_eclipse_sanctum: pixmap({
    rows: [
      '..vrV..',
      '.vpkpv.',
      'vpV.Vpv',
      'pk.w.kp',
      'pV.k.Vp',
      'ppVVVpp',
      '.ppppp.',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'ag.ico.sanctum'),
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Oath-Braziers). */
export function aegisFocusId(v: AegisSpreadView): string {
  const braziers = v.braziers.slice(0, 4);
  if (v.selectedBrazierId && braziers.some((br) => br.id === v.selectedBrazierId)) {
    return `ag.br.${v.selectedBrazierId}`;
  }
  if (braziers.length > 0) return `ag.br.${braziers[0].id}`;
  return `ag.bf.${v.brazierFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Elemental Aegis-Ward Domes). */
export function aegisRightFocusId(v: AegisSpreadView): string {
  const domes = v.domes.slice(0, 4);
  if (v.selectedDomeId && domes.some((dm) => dm.id === v.selectedDomeId)) {
    return `ag.dm.${v.selectedDomeId}`;
  }
  if (domes.length > 0) return `ag.dm.${domes[0].id}`;
  return `ag.ef.${v.domeFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, brazier filters, and Sanctuary Oath-Brazier cards. */
export function aegisLeftPage(v: AegisSpreadView): Node[] {
  const w = v.words;
  const braziers = v.braziers.slice(0, 4);
  const anyKindled =
    braziers.some((br) => br.kindled) ||
    /^([1-9]\d*)\//.test(v.brazierShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.brazierTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('ag.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('ag.tab.solstice', 28, 0, 30, cutSmall(w.solsticeTab, 26), false, () => v.onSolsticeMode()),
    smallPill('ag.tab.vesper', 60, 0, 30, cutSmall(w.vesperTab, 26), false, () => v.onVesperMode()),
    smallPill('ag.tab.aegis', 92, 0, 32, cutSmall(w.aegisTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Brazier Filter Chips (18 + 2 + 34 + 2 + 34 = 90) + right-aligned short tally
  const shortTxt = cutSmall(v.brazierShortTally, 34);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('ag.bf.all', 0, 13, 18, w.brazierFilters.all, v.brazierFilter === 'all', 'root.2', () => v.onBrazierFilter('all')),
    filterChip('ag.bf.kindled', 20, 13, 34, w.brazierFilters.kindled, v.brazierFilter === 'kindled', 'growth.dk', () => v.onBrazierFilter('kindled')),
    filterChip('ag.bf.unlit', 56, 13, 34, w.brazierFilters.unlit, v.brazierFilter === 'unlit', 'ember.dk', () => v.onBrazierFilter('unlit')),
    {
      id: 'ag.left.tally',
      x: 92,
      y: 14,
      w: 34,
      h: 8,
      read: { text: `${w.leftTitle} ${v.brazierTally}` },
      paint: (g) => {
        g.text(shortTxt, 34 - shortW, 1, anyKindled ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Brazier Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!braziers.length) {
    left.push(emptyCard('ag.br.empty', w.emptyBrazier));
    return left;
  }

  braziers.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Brazier Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 38);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Terrace Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const terraceRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const terraceMaxW = Math.max(20, terraceRightLimit - 14 - 2);
    const terraceAuraRaw = card.auraText ? `${card.terraceLabel} ${card.auraText}` : card.terraceLabel;
    const terraceTxt = cutSmall(terraceAuraRaw, terraceMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `ag.br.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${terraceAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectBrazier(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SANCTUARY_BRAZIER_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Brazier Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.kindled ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.kindled ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Terrace + Aura Radius + Focused/Select Action
        g.text(terraceTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Aura Summary readout
        g.text(auraTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Elemental Aegis-Ward Dome cards. */
export function aegisRightPage(v: AegisSpreadView): Node[] {
  const w = v.words;
  const domes = v.domes.slice(0, 4);
  const anyMastered =
    domes.some((dm) => dm.mastered) ||
    /^([1-9]\d*)\//.test(v.domeTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.domeTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'ag.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.domeTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('ag.ef.all', 0, 13, 20, w.domeFilters.all, v.domeFilter === 'all', 'root.2', () => v.onDomeFilter('all')),
    filterChip('ag.ef.solar', 21, 13, 26, w.domeFilters.solar, v.domeFilter === 'solar', 'ember.dk', () => v.onDomeFilter('solar')),
    filterChip('ag.ef.frost', 48, 13, 26, w.domeFilters.frost, v.domeFilter === 'frost', 'cyan.dk', () => v.onDomeFilter('frost')),
    filterChip('ag.ef.storm', 75, 13, 27, w.domeFilters.storm, v.domeFilter === 'storm', 'arm.dk', () => v.onDomeFilter('storm')),
    filterChip('ag.ef.void', 103, 13, 23, w.domeFilters.void, v.domeFilter === 'void', 'violet.dk', () => v.onDomeFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Dome Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!domes.length) {
    right.push(emptyCard('ag.dm.empty', w.emptyDome));
    return right;
  }

  domes.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Dome Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Shell Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Dome Tag Badge
    const tagTxt = cutSmall(card.domeTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const shellMaxW = Math.max(20, tagPillX - 5 - 2);
    const shellTxt = cutSmall(card.shellSummary, shellMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `ag.dm.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.shellSummary} ${card.domeTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectDome(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(AEGIS_DOME_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Dome Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Shell Summary + Dome Tag Badge
        g.text(shellTxt, 5, 11, accentTextCol, false, SMALL);
        g.fill(tagPillX, 10, tagPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(tagTxt, centreX(tagTxt, tagPillX, tagPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Effect Summary + 4x4 mastery pip
        g.text(effectTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Oath-Braziers & Elemental Aegis-Ward Domes spread. */
export function aegisPages(v: AegisSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: aegisLeftPage(v),
    right: aegisRightPage(v),
  };
}
