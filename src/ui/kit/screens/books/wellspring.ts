// Interactive Sanctuary Fountains & Parry Bursts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_FOUNTAIN_KEYS = [
  'dawn_sunbasin_fountain',
  'glacial_spring_basin',
  'tempest_aether_geyser',
  'nightlord_ichor_font',
] as const;
export type SanctuaryFountainKey = (typeof SANCTUARY_FOUNTAIN_KEYS)[number];

export const FOUNTAIN_FILTER_KEYS = ['all', 'flowing', 'dry'] as const;
export type FountainFilterKey = (typeof FOUNTAIN_FILTER_KEYS)[number];

export const PARRY_BURST_KEYS = [
  'solar_aegis_clash',
  'glacial_mirror_riposte',
  'tempest_gale_deflect',
  'nightlord_eclipse_parry',
] as const;
export type ParryBurstKey = (typeof PARRY_BURST_KEYS)[number];

export const BURST_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type BurstFilterKey = (typeof BURST_FILTER_KEYS)[number];

export interface SanctuaryFountainCardView {
  readonly id: SanctuaryFountainKey;
  readonly name: string;
  readonly courtLabel: string;
  readonly mistRadiusM: number;
  readonly mistText: string;
  readonly basinSummary: string;
  readonly flowing: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ParryBurstCardView {
  readonly id: ParryBurstKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly shockRadiusM: number;
  readonly shockText: string;
  readonly deflectTag: string;
  readonly waveSummary: string;
  readonly counterSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface WellspringWords {
  readonly atlasTab: string;
  readonly firmamentTab: string;
  readonly bastionTab: string;
  readonly wellspringTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly fountainFilters: Readonly<Record<FountainFilterKey, string>>;
  readonly burstFilters: Readonly<Record<BurstFilterKey, string>>;
  readonly emptyFountain: string;
  readonly emptyBurst: string;
}

export interface WellspringSpreadView {
  readonly fountainFilter: FountainFilterKey;
  readonly fountains: readonly SanctuaryFountainCardView[];
  readonly fountainShortTally: string;
  readonly fountainTally: string;
  readonly selectedFountainId: SanctuaryFountainKey | null;
  readonly burstFilter: BurstFilterKey;
  readonly bursts: readonly ParryBurstCardView[];
  readonly burstTally: string;
  readonly selectedBurstId: ParryBurstKey | null;
  readonly words: WellspringWords;
  onAtlasMode(): void;
  onFirmamentMode(): void;
  onBastionMode(): void;
  onFountainFilter(f: FountainFilterKey): void;
  onSelectFountain(id: SanctuaryFountainKey): void;
  onBurstFilter(el: BurstFilterKey): void;
  onSelectBurst(id: ParryBurstKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SANCTUARY_FOUNTAIN_ICONS: Readonly<Record<SanctuaryFountainKey, PixelMap>> = {
  dawn_sunbasin_fountain: pixmap({
    rows: [
      '..bwb..',
      '.byyyb.',
      'bhoOohb',
      '.bhshb.',
      'hhssshh',
      '.hsssh.',
      '..ddd..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', b: 'arm.lt', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'ws.ico.sunbasin'),
  glacial_spring_basin: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.ccdcc.',
      's.cdc.s',
      'sscccss',
      '.skkks.',
      '..kkk..',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk', s: 'stone.lt', k: 'stone.dk' },
  }, 'ws.ico.spring'),
  tempest_aether_geyser: pixmap({
    rows: [
      '.bbwbb.',
      'd..B..d',
      '.bbBbb.',
      'o..B..o',
      'otBBbto',
      '.otuto.',
      '..uuu..',
    ],
    key: { w: 'salt', b: 'arm.lt', B: 'arm', d: 'arm.dk', o: 'timber.lt', t: 'timber.face', u: 'timber.dk' },
  }, 'ws.ico.geyser'),
  nightlord_ichor_font: pixmap({
    rows: [
      '..v.v..',
      '.kvwvk.',
      'kyVVVyk',
      '.kgVgk.',
      '..pkp..',
      '.ppgpp.',
      '.ppppp.',
    ],
    key: { w: 'salt', v: 'violet.lt', V: 'violet.dk', g: 'gilt.dk', y: 'ember.lt', k: 'root.0', p: 'stone.pit' },
  }, 'ws.ico.ichor'),
};

const PARRY_BURST_ICONS: Readonly<Record<ParryBurstKey, PixelMap>> = {
  solar_aegis_clash: pixmap({
    rows: [
      '...y...',
      '.o.y.o.',
      '..ywy..',
      'yywwwyy',
      '..ywy..',
      '.O.y.O.',
      '...u...',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', u: 'ember.dk' },
  }, 'ws.ico.aegis'),
  glacial_mirror_riposte: pixmap({
    rows: [
      'c..w..c',
      '.c.c.c.',
      '..cwc..',
      'wcwdwcw',
      '..cwc..',
      '.d.c.d.',
      'd..d..d',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk' },
  }, 'ws.ico.riposte'),
  tempest_gale_deflect: pixmap({
    rows: [
      '..bwb..',
      '.b.y.d.',
      'b..w..d',
      'w.ywy.B',
      'd..w..b',
      '.d.y.b.',
      '..dBb..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'ws.ico.deflect'),
  nightlord_eclipse_parry: pixmap({
    rows: [
      '...v...',
      '.r.w.r.',
      '..vkv..',
      'vwkkkwv',
      '..vkv..',
      '.V.w.V.',
      '...V...',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'ws.ico.eclipse'),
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Fountains). */
export function wellspringFocusId(v: WellspringSpreadView): string {
  const fountains = v.fountains.slice(0, 4);
  if (v.selectedFountainId && fountains.some((fn) => fn.id === v.selectedFountainId)) {
    return `ws.fn.${v.selectedFountainId}`;
  }
  if (fountains.length > 0) return `ws.fn.${fountains[0].id}`;
  return `ws.ff.${v.fountainFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Parry Bursts). */
export function wellspringRightFocusId(v: WellspringSpreadView): string {
  const bursts = v.bursts.slice(0, 4);
  if (v.selectedBurstId && bursts.some((pb) => pb.id === v.selectedBurstId)) {
    return `ws.pb.${v.selectedBurstId}`;
  }
  if (bursts.length > 0) return `ws.pb.${bursts[0].id}`;
  return `ws.bf.${v.burstFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, fountain filters, and Sanctuary Fountain cards. */
export function wellspringLeftPage(v: WellspringSpreadView): Node[] {
  const w = v.words;
  const fountains = v.fountains.slice(0, 4);
  const anyFlowing =
    fountains.some((fn) => fn.flowing) ||
    /^([1-9]\d*)\//.test(v.fountainShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.fountainTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('ws.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('ws.tab.firmament', 28, 0, 30, cutSmall(w.firmamentTab, 26), false, () => v.onFirmamentMode()),
    smallPill('ws.tab.bastion', 60, 0, 30, cutSmall(w.bastionTab, 26), false, () => v.onBastionMode()),
    smallPill('ws.tab.wellspring', 92, 0, 32, cutSmall(w.wellspringTab, 28), true, () => {}, { activeBg: 'cyan.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Fountain Filter Chips (20 + 2 + 34 + 2 + 22 = 80) + right-aligned short tally
  const shortTxt = cutSmall(v.fountainShortTally, 44);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('ws.ff.all', 0, 13, 20, w.fountainFilters.all, v.fountainFilter === 'all', 'root.2', () => v.onFountainFilter('all')),
    filterChip('ws.ff.flowing', 22, 13, 34, w.fountainFilters.flowing, v.fountainFilter === 'flowing', 'growth.dk', () => v.onFountainFilter('flowing')),
    filterChip('ws.ff.dry', 58, 13, 22, w.fountainFilters.dry, v.fountainFilter === 'dry', 'ember.dk', () => v.onFountainFilter('dry')),
    {
      id: 'ws.left.tally',
      x: 82,
      y: 14,
      w: 44,
      h: 8,
      read: { text: `${w.leftTitle} ${v.fountainTally}` },
      paint: (g) => {
        g.text(shortTxt, 44 - shortW, 1, anyFlowing ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Sanctuary Fountain Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!fountains.length) {
    left.push(emptyCard('ws.fn.empty', w.emptyFountain));
    return left;
  }

  fountains.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Fountain Name + right-aligned Status Pill (Flowing / Dry)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Court Label + Mist Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const courtRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const courtMaxW = Math.max(20, courtRightLimit - 14 - 2);
    const courtMistRaw = card.mistText ? `${card.courtLabel} ${card.mistText}` : card.courtLabel;
    const courtTxt = cutSmall(courtMistRaw, courtMaxW);

    // Row 3 (y = 19): Basin readout (full 118px width)
    const basinTxt = cutSmall(card.basinSummary, 118);

    left.push({
      id: `ws.fn.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${courtMistRaw} ${card.basinSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectFountain(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SANCTUARY_FOUNTAIN_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Fountain Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.flowing ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.flowing ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Court + Mist Radius + Focused/Select Action
        g.text(courtTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Basin readout
        g.text(basinTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Parry Burst cards. */
export function wellspringRightPage(v: WellspringSpreadView): Node[] {
  const w = v.words;
  const bursts = v.bursts.slice(0, 4);
  const anyMastered =
    bursts.some((pb) => pb.mastered) ||
    /^([1-9]\d*)\//.test(v.burstTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.burstTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'ws.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.burstTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('ws.bf.all', 0, 13, 20, w.burstFilters.all, v.burstFilter === 'all', 'root.2', () => v.onBurstFilter('all')),
    filterChip('ws.bf.solar', 21, 13, 26, w.burstFilters.solar, v.burstFilter === 'solar', 'ember.dk', () => v.onBurstFilter('solar')),
    filterChip('ws.bf.frost', 48, 13, 26, w.burstFilters.frost, v.burstFilter === 'frost', 'cyan.dk', () => v.onBurstFilter('frost')),
    filterChip('ws.bf.storm', 75, 13, 27, w.burstFilters.storm, v.burstFilter === 'storm', 'arm.dk', () => v.onBurstFilter('storm')),
    filterChip('ws.bf.void', 103, 13, 23, w.burstFilters.void, v.burstFilter === 'void', 'violet.dk', () => v.onBurstFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Parry Burst Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!bursts.length) {
    right.push(emptyCard('ws.pb.empty', w.emptyBurst));
    return right;
  }

  bursts.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Burst Name + right-aligned Shock Radius Badge (4.5m / 4.2m / 5m / 5.2m)
    const shockTxt = cutSmall(card.shockText, 24);
    const shockW = measure(shockTxt, SMALL);
    const shockPillW = shockW + 4;
    const shockPillX = PW - 3 - shockPillW;
    const nameMaxW = Math.max(20, shockPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Wave Summary + right-aligned Deflect Tag Badge (Solar Guard / Frost Guard / Storm Guard / Void Guard)
    const deflectTxt = cutSmall(card.deflectTag, 50);
    const deflectW = measure(deflectTxt, SMALL);
    const deflectPillW = deflectW + 4;
    const deflectPillX = PW - 3 - deflectPillW;
    const waveMaxW = Math.max(20, deflectPillX - 14 - 3);
    const waveTxt = cutSmall(card.waveSummary, waveMaxW);

    // Row 3 (y = 19): Counter Readout (112px) + 4x4 mastery pip at (119, 20)
    const counterTxt = cutSmall(card.counterSummary, 112);

    right.push({
      id: `ws.pb.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.shockText} ${card.waveSummary} ${card.deflectTag} ${card.counterSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectBurst(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(PARRY_BURST_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Burst Name + Shock Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(shockPillX, 1, shockPillW, 7, accentTextCol);
        g.text(shockTxt, centreX(shockTxt, shockPillX, shockPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Wave Summary + Deflect Tag Badge
        g.text(waveTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(deflectPillX, 10, deflectPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(deflectTxt, centreX(deflectTxt, deflectPillX, deflectPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Counter Readout + 4x4 mastery pip
        g.text(counterTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Fountains & Parry Bursts spread. */
export function wellspringPages(v: WellspringSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: wellspringLeftPage(v),
    right: wellspringRightPage(v),
  };
}
