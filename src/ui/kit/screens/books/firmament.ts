// Interactive Astral Observatories & Sky Meteors spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const ASTRAL_OBSERVATORY_KEYS = [
  'solar_heliostat_dome',
  'glacial_star_sextant',
  'tempest_barometer_spire',
  'nightlord_eclipse_orrery',
] as const;
export type AstralObservatoryKey = (typeof ASTRAL_OBSERVATORY_KEYS)[number];

export const OBSERVATORY_FILTER_KEYS = ['all', 'aligned', 'dormant'] as const;
export type ObservatoryFilterKey = (typeof OBSERVATORY_FILTER_KEYS)[number];

export const METEOR_BARRAGE_KEYS = [
  'solar_crucible_meteor',
  'glacial_comet_hail',
  'tempest_thunderbolt_lance',
  'nightlord_eclipse_star',
] as const;
export type MeteorBarrageKey = (typeof METEOR_BARRAGE_KEYS)[number];

export const METEOR_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type MeteorFilterKey = (typeof METEOR_FILTER_KEYS)[number];

export interface AstralObservatoryCardView {
  readonly id: AstralObservatoryKey;
  readonly name: string;
  readonly peakLabel: string;
  readonly scanRadiusM: number;
  readonly scanText: string;
  readonly arraySummary: string;
  readonly aligned: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface MeteorBarrageCardView {
  readonly id: MeteorBarrageKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly craterRadiusM: number;
  readonly craterText: string;
  readonly skyTag: string;
  readonly impactSummary: string;
  readonly counterCue: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface FirmamentWords {
  readonly atlasTab: string;
  readonly zenithTab: string;
  readonly dominionTab: string;
  readonly firmamentTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly observatoryFilters: Readonly<Record<ObservatoryFilterKey, string>>;
  readonly meteorFilters: Readonly<Record<MeteorFilterKey, string>>;
  readonly emptyObservatory: string;
  readonly emptyMeteor: string;
}

export interface FirmamentSpreadView {
  readonly observatoryFilter: ObservatoryFilterKey;
  readonly observatories: readonly AstralObservatoryCardView[];
  readonly observatoryShortTally: string;
  readonly observatoryTally: string;
  readonly selectedObservatoryId: AstralObservatoryKey | null;
  readonly meteorFilter: MeteorFilterKey;
  readonly meteors: readonly MeteorBarrageCardView[];
  readonly meteorTally: string;
  readonly selectedMeteorId: MeteorBarrageKey | null;
  readonly words: FirmamentWords;
  onAtlasMode(): void;
  onZenithMode(): void;
  onDominionMode(): void;
  onObservatoryFilter(f: ObservatoryFilterKey): void;
  onSelectObservatory(id: AstralObservatoryKey): void;
  onMeteorFilter(el: MeteorFilterKey): void;
  onSelectMeteor(id: MeteorBarrageKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const ASTRAL_OBSERVATORY_ICONS: Readonly<Record<AstralObservatoryKey, PixelMap>> = {
  solar_heliostat_dome: pixmap({
    rows: [
      '...w...',
      '..ywy..',
      '.yoooy.',
      'yooaooy',
      'suooous',
      'sddddds',
      'ddddddd',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', a: 'ember', u: 'ember.dk', s: 'stone.lt', d: 'stone.dk' },
  }, 'fm.ico.heliostat'),
  glacial_star_sextant: pixmap({
    rows: [
      '....w..',
      '...cwc.',
      '..cc.cs',
      '.c.w..s',
      'c.d...s',
      'sddddss',
      '.sssss.',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk', s: 'stone.lt' },
  }, 'fm.ico.sextant'),
  tempest_barometer_spire: pixmap({
    rows: [
      '...w...',
      '.y.b.y.',
      '..dbd..',
      '..yby..',
      '.dbdbd.',
      '.sbbbs.',
      'sssssss',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', d: 'arm.dk', s: 'stone.dk' },
  }, 'fm.ico.barometer'),
  nightlord_eclipse_orrery: pixmap({
    rows: [
      '..rvr..',
      '.vkkkv.',
      'rkvkkvr',
      'vkkwkkv',
      'rkvkkvr',
      '.vdddv.',
      '..kdk..',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'fm.ico.orrery'),
};

const METEOR_BARRAGE_ICONS: Readonly<Record<MeteorBarrageKey, PixelMap>> = {
  solar_crucible_meteor: pixmap({
    rows: [
      '....yy.',
      '...yoy.',
      '..yooy.',
      '.yoaoy.',
      'yowwoy.',
      'yoaau..',
      '.uuu...',
    ],
    key: { y: 'ember.hi', o: 'ember.lt', a: 'ember', u: 'ember.dk', w: 'salt' },
  }, 'fm.ico.crucible'),
  glacial_comet_hail: pixmap({
    rows: [
      '.....cw',
      '....cc.',
      '...cwc.',
      '..ccdc.',
      '.cwwdc.',
      'cwwdd..',
      '.ddd...',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk' },
  }, 'fm.ico.comet'),
  tempest_thunderbolt_lance: pixmap({
    rows: [
      '...w...',
      '..bwb..',
      '..yby..',
      '.dbwbd.',
      '..byb..',
      '...d...',
      '...y...',
    ],
    key: { w: 'salt', b: 'arm.lt', d: 'arm.dk', y: 'ember.hi' },
  }, 'fm.ico.thunderbolt'),
  nightlord_eclipse_star: pixmap({
    rows: [
      '....vr.',
      '...vkv.',
      '.rvkkv.',
      '..vkwv.',
      '.vkkvr.',
      'vdkkv..',
      'ddv....',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'fm.ico.star'),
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

/** Resolve the primary focusable node ID on the left page (Astral Observatories). */
export function firmamentFocusId(v: FirmamentSpreadView): string {
  const observatories = v.observatories.slice(0, 4);
  if (v.selectedObservatoryId && observatories.some((ob) => ob.id === v.selectedObservatoryId)) {
    return `fm.ob.${v.selectedObservatoryId}`;
  }
  if (observatories.length > 0) return `fm.ob.${observatories[0].id}`;
  return `fm.of.${v.observatoryFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Sky Meteors). */
export function firmamentRightFocusId(v: FirmamentSpreadView): string {
  const meteors = v.meteors.slice(0, 4);
  if (v.selectedMeteorId && meteors.some((mt) => mt.id === v.selectedMeteorId)) {
    return `fm.mt.${v.selectedMeteorId}`;
  }
  if (meteors.length > 0) return `fm.mt.${meteors[0].id}`;
  return `fm.mf.${v.meteorFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, observatory filters, and Astral Observatory cards. */
export function firmamentLeftPage(v: FirmamentSpreadView): Node[] {
  const w = v.words;
  const observatories = v.observatories.slice(0, 4);
  const anyAligned =
    observatories.some((ob) => ob.aligned) ||
    /^([1-9]\d*)\//.test(v.observatoryShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.observatoryTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 32 + 2 + 30 + 2 + 32 = 126)
  const left: Node[] = [
    smallPill('fm.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('fm.tab.zenith', 28, 0, 32, cutSmall(w.zenithTab, 28), false, () => v.onZenithMode()),
    smallPill('fm.tab.dominion', 62, 0, 30, cutSmall(w.dominionTab, 26), false, () => v.onDominionMode()),
    smallPill('fm.tab.firmament', 94, 0, 32, cutSmall(w.firmamentTab, 28), true, () => {}, { activeBg: 'violet.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Observatory Filter Chips (20 + 2 + 34 + 2 + 36 = 94) + right-aligned short tally
  const shortTxt = cutSmall(v.observatoryShortTally, 30);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('fm.of.all', 0, 13, 20, w.observatoryFilters.all, v.observatoryFilter === 'all', 'root.2', () => v.onObservatoryFilter('all')),
    filterChip('fm.of.aligned', 22, 13, 34, w.observatoryFilters.aligned, v.observatoryFilter === 'aligned', 'growth.dk', () => v.onObservatoryFilter('aligned')),
    filterChip('fm.of.dormant', 58, 13, 36, w.observatoryFilters.dormant, v.observatoryFilter === 'dormant', 'ember.dk', () => v.onObservatoryFilter('dormant')),
    {
      id: 'fm.left.tally',
      x: 96,
      y: 14,
      w: 30,
      h: 8,
      read: { text: `${w.leftTitle} ${v.observatoryTally}` },
      paint: (g) => {
        g.text(shortTxt, 30 - shortW, 1, anyAligned ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Astral Observatory Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!observatories.length) {
    left.push(emptyCard('fm.ob.empty', w.emptyObservatory));
    return left;
  }

  observatories.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Observatory Name + right-aligned Status Pill (Aligned / Dormant)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Peak Label + Scan Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const peakRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const peakMaxW = Math.max(20, peakRightLimit - 14 - 2);
    const peakScanRaw = card.scanText ? `${card.peakLabel} ${card.scanText}` : card.peakLabel;
    const peakTxt = cutSmall(peakScanRaw, peakMaxW);

    // Row 3 (y = 19): Array readout (full 118px width)
    const arrayTxt = cutSmall(card.arraySummary, 118);

    left.push({
      id: `fm.ob.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${peakScanRaw} ${card.arraySummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectObservatory(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(ASTRAL_OBSERVATORY_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Observatory Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.aligned ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.aligned ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Peak + Scan Radius + Focused/Select Action
        g.text(peakTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Array readout
        g.text(arrayTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Sky Meteor cards. */
export function firmamentRightPage(v: FirmamentSpreadView): Node[] {
  const w = v.words;
  const meteors = v.meteors.slice(0, 4);
  const anyMastered =
    meteors.some((mt) => mt.mastered) ||
    /^([1-9]\d*)\//.test(v.meteorTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.meteorTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'fm.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.meteorTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('fm.mf.all', 0, 13, 20, w.meteorFilters.all, v.meteorFilter === 'all', 'root.2', () => v.onMeteorFilter('all')),
    filterChip('fm.mf.solar', 21, 13, 26, w.meteorFilters.solar, v.meteorFilter === 'solar', 'ember.dk', () => v.onMeteorFilter('solar')),
    filterChip('fm.mf.frost', 48, 13, 26, w.meteorFilters.frost, v.meteorFilter === 'frost', 'cyan.dk', () => v.onMeteorFilter('frost')),
    filterChip('fm.mf.storm', 75, 13, 27, w.meteorFilters.storm, v.meteorFilter === 'storm', 'arm.dk', () => v.onMeteorFilter('storm')),
    filterChip('fm.mf.void', 103, 13, 23, w.meteorFilters.void, v.meteorFilter === 'void', 'violet.dk', () => v.onMeteorFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Sky Meteor Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!meteors.length) {
    right.push(emptyCard('fm.mt.empty', w.emptyMeteor));
    return right;
  }

  meteors.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Meteor Name + right-aligned Crater Radius Badge (9m / 8m / 10m / 11m)
    const craterTxt = cutSmall(card.craterText, 24);
    const craterW = measure(craterTxt, SMALL);
    const craterPillW = craterW + 4;
    const craterPillX = PW - 3 - craterPillW;
    const nameMaxW = Math.max(20, craterPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Impact Summary + right-aligned Sky Tag Badge (Solar Fall / Frost Fall / Storm Fall / Void Fall)
    const skyTxt = cutSmall(card.skyTag, 46);
    const skyW = measure(skyTxt, SMALL);
    const skyPillW = skyW + 4;
    const skyPillX = PW - 3 - skyPillW;
    const impactMaxW = Math.max(20, skyPillX - 14 - 3);
    const impactTxt = cutSmall(card.impactSummary, impactMaxW);

    // Row 3 (y = 19): Counter Cue (112px) + 4x4 mastery pip at (119, 20)
    const counterTxt = cutSmall(card.counterCue, 112);

    right.push({
      id: `fm.mt.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.craterText} ${card.impactSummary} ${card.skyTag} ${card.counterCue}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectMeteor(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(METEOR_BARRAGE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Meteor Name + Crater Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(craterPillX, 1, craterPillW, 7, accentTextCol);
        g.text(craterTxt, centreX(craterTxt, craterPillX, craterPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Impact Summary + Sky Tag Badge
        g.text(impactTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(skyPillX, 10, skyPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(skyTxt, centreX(skyTxt, skyPillX, skyPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Counter Cue + 4x4 mastery pip
        g.text(counterTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Astral Observatories & Sky Meteors spread. */
export function firmamentPages(v: FirmamentSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: firmamentLeftPage(v),
    right: firmamentRightPage(v),
  };
}
