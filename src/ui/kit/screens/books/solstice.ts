// Interactive Sanctuary Sun-Pavilions & Resonance Pulse-Wave Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_PAVILION_KEYS = [
  'dawn_colonnade_gazebo',
  'glacial_crystal_arbor',
  'tempest_wind_pavilion',
  'nightlord_veil_rotunda',
] as const;
export type SanctuaryPavilionKey = (typeof SANCTUARY_PAVILION_KEYS)[number];

export const PAVILION_FILTER_KEYS = ['all', 'warmed', 'sheltered'] as const;
export type PavilionFilterKey = (typeof PAVILION_FILTER_KEYS)[number];

export const RESONANCE_PULSE_KEYS = [
  'solar_flare_ripple',
  'glacial_frost_nova',
  'tempest_sonic_boom',
  'nightlord_abyssal_toll',
] as const;
export type ResonancePulseKey = (typeof RESONANCE_PULSE_KEYS)[number];

export const PULSE_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type PulseFilterKey = (typeof PULSE_FILTER_KEYS)[number];

export interface SanctuaryPavilionCardView {
  readonly id: SanctuaryPavilionKey;
  readonly name: string;
  readonly courtLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly warmed: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ResonancePulseCardView {
  readonly id: ResonancePulseKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly pulseTag: string;
  readonly waveSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface SolsticeWords {
  readonly atlasTab: string;
  readonly chronicleTab: string;
  readonly requiemTab: string;
  readonly solsticeTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly pavilionFilters: Readonly<Record<PavilionFilterKey, string>>;
  readonly pulseFilters: Readonly<Record<PulseFilterKey, string>>;
  readonly emptyPavilion: string;
  readonly emptyPulse: string;
}

export interface SolsticeSpreadView {
  readonly pavilionFilter: PavilionFilterKey;
  readonly pavilions: readonly SanctuaryPavilionCardView[];
  readonly pavilionShortTally: string;
  readonly pavilionTally: string;
  readonly selectedPavilionId: SanctuaryPavilionKey | null;
  readonly pulseFilter: PulseFilterKey;
  readonly pulses: readonly ResonancePulseCardView[];
  readonly pulseTally: string;
  readonly selectedPulseId: ResonancePulseKey | null;
  readonly words: SolsticeWords;
  onAtlasMode(): void;
  onChronicleMode(): void;
  onRequiemMode(): void;
  onPavilionFilter(f: PavilionFilterKey): void;
  onSelectPavilion(id: SanctuaryPavilionKey): void;
  onPulseFilter(el: PulseFilterKey): void;
  onSelectPulse(id: ResonancePulseKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SANCTUARY_PAVILION_ICONS: Readonly<Record<SanctuaryPavilionKey, PixelMap>> = {
  dawn_colonnade_gazebo: pixmap({
    rows: [
      '...w...',
      '..yoy..',
      '.yogoy.',
      '.hhhhh.',
      '.h.h.h.',
      '.s.s.s.',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', g: 'gilt.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'sl.ico.gazebo'),
  glacial_crystal_arbor: pixmap({
    rows: [
      '..cwc..',
      '.c.w.c.',
      'c.CwC.c',
      'C.s.s.C',
      'C.h.h.C',
      's.s.s.s',
      '.ddddd.',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'sl.ico.arbor'),
  tempest_wind_pavilion: pixmap({
    rows: [
      '...w...',
      '.ooBoo.',
      '..tbt..',
      'oootooo',
      '.u.w.u.',
      '.u.b.u.',
      '.ddddd.',
    ],
    key: { w: 'salt', b: 'arm.lt', B: 'arm', d: 'arm.dk', o: 'timber.lt', t: 'timber.face', u: 'timber.dk' },
  }, 'sl.ico.pavilion'),
  nightlord_veil_rotunda: pixmap({
    rows: [
      '..vrv..',
      '.pvvvp.',
      'p.k.k.p',
      'p.vwv.p',
      'p.kVk.p',
      'p.ppp.p',
      '.ppppp.',
    ],
    key: { w: 'salt', v: 'violet.lt', V: 'violet.dk', r: 'rose.lt', k: 'root.0', p: 'stone.pit' },
  }, 'sl.ico.rotunda'),
};

const RESONANCE_PULSE_ICONS: Readonly<Record<ResonancePulseKey, PixelMap>> = {
  solar_flare_ripple: pixmap({
    rows: [
      '..oyo..',
      '.o...o.',
      'y..w..y',
      'o.ywy.o',
      'y..w..y',
      '.O...O.',
      '..uOu..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', u: 'ember.dk' },
  }, 'sl.ico.ripple'),
  glacial_frost_nova: pixmap({
    rows: [
      '...w...',
      'c..c..c',
      '.cCwCc.',
      '..wsw..',
      '.cCwCc.',
      'C..c..C',
      '...C...',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', s: 'stone.hi' },
  }, 'sl.ico.nova'),
  tempest_sonic_boom: pixmap({
    rows: [
      '..bBb..',
      '.b.y.b.',
      'b.ywy.b',
      'B.wBw.B',
      'd.ywy.d',
      '.d.b.d.',
      '..dBd..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'sl.ico.boom'),
  nightlord_abyssal_toll: pixmap({
    rows: [
      '...y...',
      '..vkv..',
      '.vkwkv.',
      '.vkVkv.',
      'rkvvvkr',
      '.r.w.r.',
      '..rvr..',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', y: 'ember.lt', k: 'root.0' },
  }, 'sl.ico.toll'),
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Sun-Pavilions). */
export function solsticeFocusId(v: SolsticeSpreadView): string {
  const pavilions = v.pavilions.slice(0, 4);
  if (v.selectedPavilionId && pavilions.some((pv) => pv.id === v.selectedPavilionId)) {
    return `sl.pv.${v.selectedPavilionId}`;
  }
  if (pavilions.length > 0) return `sl.pv.${pavilions[0].id}`;
  return `sl.pf.${v.pavilionFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Resonance Pulse-Wave Arts). */
export function solsticeRightFocusId(v: SolsticeSpreadView): string {
  const pulses = v.pulses.slice(0, 4);
  if (v.selectedPulseId && pulses.some((pw) => pw.id === v.selectedPulseId)) {
    return `sl.pw.${v.selectedPulseId}`;
  }
  if (pulses.length > 0) return `sl.pw.${pulses[0].id}`;
  return `sl.ef.${v.pulseFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, pavilion filters, and Sanctuary Sun-Pavilion cards. */
export function solsticeLeftPage(v: SolsticeSpreadView): Node[] {
  const w = v.words;
  const pavilions = v.pavilions.slice(0, 4);
  const anyWarmed =
    pavilions.some((pv) => pv.warmed) ||
    /^([1-9]\d*)\//.test(v.pavilionShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.pavilionTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('sl.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('sl.tab.chronicle', 28, 0, 30, cutSmall(w.chronicleTab, 26), false, () => v.onChronicleMode()),
    smallPill('sl.tab.requiem', 60, 0, 30, cutSmall(w.requiemTab, 26), false, () => v.onRequiemMode()),
    smallPill('sl.tab.solstice', 92, 0, 32, cutSmall(w.solsticeTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Pavilion Filter Chips (17 + 1 + 32 + 1 + 44 = 95) + right-aligned short tally
  const shortTxt = cutSmall(v.pavilionShortTally, 29);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('sl.pf.all', 0, 13, 17, w.pavilionFilters.all, v.pavilionFilter === 'all', 'root.2', () => v.onPavilionFilter('all')),
    filterChip('sl.pf.warmed', 18, 13, 32, w.pavilionFilters.warmed, v.pavilionFilter === 'warmed', 'growth.dk', () => v.onPavilionFilter('warmed')),
    filterChip('sl.pf.sheltered', 51, 13, 44, w.pavilionFilters.sheltered, v.pavilionFilter === 'sheltered', 'ember.dk', () => v.onPavilionFilter('sheltered')),
    {
      id: 'sl.left.tally',
      x: 97,
      y: 14,
      w: 29,
      h: 8,
      read: { text: `${w.leftTitle} ${v.pavilionTally}` },
      paint: (g) => {
        g.text(shortTxt, 29 - shortW, 1, anyWarmed ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Pavilion Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!pavilions.length) {
    left.push(emptyCard('sl.pv.empty', w.emptyPavilion));
    return left;
  }

  pavilions.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Pavilion Name + right-aligned Status Pill (Warmed / Sheltered)
    const statusTxt = cutSmall(card.statusLabel, 42);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Court Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const courtRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const courtMaxW = Math.max(20, courtRightLimit - 14 - 2);
    const courtAuraRaw = card.auraText ? `${card.courtLabel} ${card.auraText}` : card.courtLabel;
    const courtTxt = cutSmall(courtAuraRaw, courtMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `sl.pv.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${courtAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectPavilion(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SANCTUARY_PAVILION_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Pavilion Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.warmed ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.warmed ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Court + Aura Radius + Focused/Select Action
        g.text(courtTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Resonance Pulse-Wave cards. */
export function solsticeRightPage(v: SolsticeSpreadView): Node[] {
  const w = v.words;
  const pulses = v.pulses.slice(0, 4);
  const anyMastered =
    pulses.some((pw) => pw.mastered) ||
    /^([1-9]\d*)\//.test(v.pulseTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.pulseTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'sl.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.pulseTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('sl.ef.all', 0, 13, 20, w.pulseFilters.all, v.pulseFilter === 'all', 'root.2', () => v.onPulseFilter('all')),
    filterChip('sl.ef.solar', 21, 13, 26, w.pulseFilters.solar, v.pulseFilter === 'solar', 'ember.dk', () => v.onPulseFilter('solar')),
    filterChip('sl.ef.frost', 48, 13, 26, w.pulseFilters.frost, v.pulseFilter === 'frost', 'cyan.dk', () => v.onPulseFilter('frost')),
    filterChip('sl.ef.storm', 75, 13, 27, w.pulseFilters.storm, v.pulseFilter === 'storm', 'arm.dk', () => v.onPulseFilter('storm')),
    filterChip('sl.ef.void', 103, 13, 23, w.pulseFilters.void, v.pulseFilter === 'void', 'violet.dk', () => v.onPulseFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Pulse Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!pulses.length) {
    right.push(emptyCard('sl.pw.empty', w.emptyPulse));
    return right;
  }

  pulses.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Pulse Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Wave Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Pulse Tag Badge
    const tagTxt = cutSmall(card.pulseTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const waveMaxW = Math.max(20, tagPillX - 5 - 2);
    const waveTxt = cutSmall(card.waveSummary, waveMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `sl.pw.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.waveSummary} ${card.pulseTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectPulse(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(RESONANCE_PULSE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Pulse Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Wave Summary + Pulse Tag Badge
        g.text(waveTxt, 5, 11, accentTextCol, false, SMALL);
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

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Sun-Pavilions & Resonance Pulse-Wave Arts spread. */
export function solsticePages(v: SolsticeSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: solsticeLeftPage(v),
    right: solsticeRightPage(v),
  };
}
