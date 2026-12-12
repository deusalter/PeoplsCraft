// Interactive Celestial Sundials & Radiant Seal-Array Combat Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const CELESTIAL_SUNDIAL_KEYS = [
  'solar_gnomon_dial',
  'glacial_solstice_dial',
  'tempest_equinox_dial',
  'nightlord_umbral_dial',
] as const;
export type CelestialSundialKey = (typeof CELESTIAL_SUNDIAL_KEYS)[number];

export const SUNDIAL_FILTER_KEYS = ['all', 'aligned', 'veiled'] as const;
export type SundialFilterKey = (typeof SUNDIAL_FILTER_KEYS)[number];

export const RADIANT_SEAL_KEYS = [
  'solar_sanctum_array',
  'glacial_rune_lattice',
  'tempest_circuit_seal',
  'nightlord_eclipse_array',
] as const;
export type RadiantSealKey = (typeof RADIANT_SEAL_KEYS)[number];

export const SEAL_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SealFilterKey = (typeof SEAL_FILTER_KEYS)[number];

export interface CelestialSundialCardView {
  readonly id: CelestialSundialKey;
  readonly name: string;
  readonly terraceLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly aligned: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface RadiantSealCardView {
  readonly id: RadiantSealKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly sealTag: string;
  readonly ringSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface MeridianWords {
  readonly atlasTab: string;
  readonly halcyonTab: string;
  readonly solariumTab: string;
  readonly meridianTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly sundialFilters: Readonly<Record<SundialFilterKey, string>>;
  readonly sealFilters: Readonly<Record<SealFilterKey, string>>;
  readonly emptySundial: string;
  readonly emptySeal: string;
}

export interface MeridianSpreadView {
  readonly sundialFilter: SundialFilterKey;
  readonly sundials: readonly CelestialSundialCardView[];
  readonly sundialShortTally: string;
  readonly sundialTally: string;
  readonly selectedSundialId: CelestialSundialKey | null;
  readonly sealFilter: SealFilterKey;
  readonly seals: readonly RadiantSealCardView[];
  readonly sealTally: string;
  readonly selectedSealId: RadiantSealKey | null;
  readonly words: MeridianWords;
  onAtlasMode(): void;
  onHalcyonMode(): void;
  onSolariumMode(): void;
  onSundialFilter(f: SundialFilterKey): void;
  onSelectSundial(id: CelestialSundialKey): void;
  onSealFilter(el: SealFilterKey): void;
  onSelectSeal(id: RadiantSealKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const CELESTIAL_SUNDIAL_ICONS: Readonly<Record<CelestialSundialKey, PixelMap>> = {
  solar_gnomon_dial: pixmap({
    rows: [
      '...w...',
      '..ywy..',
      '..yoO..',
      '.gOwgO.',
      'oOyOyOo',
      '.gTTTg.',
      '..ddd..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', T: 'timber.face', d: 'timber.dk' },
  }, 'md.ico.gnomon'),
  glacial_solstice_dial: pixmap({
    rows: [
      '...w...',
      '.hcwch.',
      'hC.w.Ch',
      'S.cwc.S',
      'hC.C.Ch',
      '.sCCCs.',
      '..dSd..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', S: 'stone.face', d: 'stone.dk' },
  }, 'md.ico.solstice'),
  tempest_equinox_dial: pixmap({
    rows: [
      '..tyt..',
      '.tBbBt.',
      'yB.w.By',
      'tBwwwBt',
      'dB.b.Bd',
      '.TdddT.',
      '..uTu..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'md.ico.equinox'),
  nightlord_umbral_dial: pixmap({
    rows: [
      '...r...',
      '.pvkvp.',
      'pVk.kVp',
      'vkkwkkv',
      'pVk.kVp',
      '.pVrVp.',
      '..kkk..',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'md.ico.umbral'),
};

const RADIANT_SEAL_ICONS: Readonly<Record<RadiantSealKey, PixelMap>> = {
  solar_sanctum_array: pixmap({
    rows: [
      '..yoy..',
      '.oOwOo.',
      'yO.w.Oy',
      'owwwwwo',
      'yO.w.Oy',
      '.oOwOo.',
      '..yoy..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember' },
  }, 'md.ico.sanctum_array'),
  glacial_rune_lattice: pixmap({
    rows: [
      '...w...',
      '.c.h.c.',
      '..cwc..',
      'hCwwwCh',
      '..cwc..',
      '.c.h.c.',
      '...w...',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi' },
  }, 'md.ico.cryo_lattice'),
  tempest_circuit_seal: pixmap({
    rows: [
      '.yBBBy.',
      'yB.w.By',
      'B.bwb.B',
      'Bw.y.wB',
      'B.bwb.B',
      'dB.w.Bd',
      '.dBBBd.',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'md.ico.circuit_seal'),
  nightlord_eclipse_array: pixmap({
    rows: [
      '.rvVvr.',
      'rVkkkVr',
      'vkkwkkv',
      'Vkw.wkV',
      'vkkwkkv',
      'rVkkkVr',
      '.rvVvr.',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'md.ico.eclipse_array'),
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

/** Resolve the primary focusable node ID on the left page (Celestial Sundials). */
export function meridianFocusId(v: MeridianSpreadView): string {
  const sundials = v.sundials.slice(0, 4);
  if (v.selectedSundialId && sundials.some((dl) => dl.id === v.selectedSundialId)) {
    return `md.dl.${v.selectedSundialId}`;
  }
  if (sundials.length > 0) return `md.dl.${sundials[0].id}`;
  return `md.df.${v.sundialFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Radiant Seal-Array Combat Arts). */
export function meridianRightFocusId(v: MeridianSpreadView): string {
  const seals = v.seals.slice(0, 4);
  if (v.selectedSealId && seals.some((sl) => sl.id === v.selectedSealId)) {
    return `md.sl.${v.selectedSealId}`;
  }
  if (seals.length > 0) return `md.sl.${seals[0].id}`;
  return `md.ef.${v.sealFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, sundial filters, and Celestial Sundial cards. */
export function meridianLeftPage(v: MeridianSpreadView): Node[] {
  const w = v.words;
  const sundials = v.sundials.slice(0, 4);
  const anyAligned =
    sundials.some((dl) => dl.aligned) ||
    /^([1-9]\d*)\//.test(v.sundialShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.sundialTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('md.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('md.tab.halcyon', 28, 0, 30, cutSmall(w.halcyonTab, 26), false, () => v.onHalcyonMode()),
    smallPill('md.tab.solarium', 60, 0, 30, cutSmall(w.solariumTab, 26), false, () => v.onSolariumMode()),
    smallPill('md.tab.meridian', 92, 0, 32, cutSmall(w.meridianTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Sundial Filter Chips (18 + 2 + 34 + 2 + 32 = 88) + right-aligned short tally
  const shortTxt = cutSmall(v.sundialShortTally, 36);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('md.df.all', 0, 13, 18, w.sundialFilters.all, v.sundialFilter === 'all', 'root.2', () => v.onSundialFilter('all')),
    filterChip('md.df.aligned', 20, 13, 34, w.sundialFilters.aligned, v.sundialFilter === 'aligned', 'growth.dk', () => v.onSundialFilter('aligned')),
    filterChip('md.df.veiled', 56, 13, 32, w.sundialFilters.veiled, v.sundialFilter === 'veiled', 'ember.dk', () => v.onSundialFilter('veiled')),
    {
      id: 'md.left.tally',
      x: 90,
      y: 14,
      w: 36,
      h: 8,
      read: { text: `${w.leftTitle} ${v.sundialTally}` },
      paint: (g) => {
        g.text(shortTxt, 36 - shortW, 1, anyAligned ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Sundial Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!sundials.length) {
    left.push(emptyCard('md.dl.empty', w.emptySundial));
    return left;
  }

  sundials.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Sundial Name + right-aligned Status Pill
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
      id: `md.dl.${card.id}`,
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
      on: { click: () => v.onSelectSundial(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CELESTIAL_SUNDIAL_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Sundial Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.aligned ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.aligned ? 'salt' : 'ink.faded', false, SMALL);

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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Radiant Seal-Array Combat Art cards. */
export function meridianRightPage(v: MeridianSpreadView): Node[] {
  const w = v.words;
  const seals = v.seals.slice(0, 4);
  const anyMastered =
    seals.some((sl) => sl.mastered) ||
    /^([1-9]\d*)\//.test(v.sealTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.sealTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'md.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.sealTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('md.ef.all', 0, 13, 20, w.sealFilters.all, v.sealFilter === 'all', 'root.2', () => v.onSealFilter('all')),
    filterChip('md.ef.solar', 21, 13, 26, w.sealFilters.solar, v.sealFilter === 'solar', 'ember.dk', () => v.onSealFilter('solar')),
    filterChip('md.ef.frost', 48, 13, 26, w.sealFilters.frost, v.sealFilter === 'frost', 'cyan.dk', () => v.onSealFilter('frost')),
    filterChip('md.ef.storm', 75, 13, 27, w.sealFilters.storm, v.sealFilter === 'storm', 'arm.dk', () => v.onSealFilter('storm')),
    filterChip('md.ef.void', 103, 13, 23, w.sealFilters.void, v.sealFilter === 'void', 'violet.dk', () => v.onSealFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Seal Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!seals.length) {
    right.push(emptyCard('md.sl.empty', w.emptySeal));
    return right;
  }

  seals.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Seal Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Ring Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Seal Tag Badge
    const tagTxt = cutSmall(card.sealTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const ringMaxW = Math.max(20, tagPillX - 5 - 2);
    const ringTxt = cutSmall(card.ringSummary, ringMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `md.sl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.ringSummary} ${card.sealTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectSeal(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(RADIANT_SEAL_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Seal Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Ring Summary + Seal Tag Badge
        g.text(ringTxt, 5, 11, accentTextCol, false, SMALL);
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

/** Build the left and right page nodes (each 126 x 148) for the Celestial Sundials & Radiant Seal-Array Combat Arts spread. */
export function meridianPages(v: MeridianSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: meridianLeftPage(v),
    right: meridianRightPage(v),
  };
}
