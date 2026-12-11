// Interactive Celestial Lantern-Spires & Phantom Judgement-Slash Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const CELESTIAL_SPIRE_KEYS = [
  'solar_lantern_spire',
  'glacial_bell_shrine',
  'tempest_beacon_minaret',
  'nightlord_eclipse_belfry',
] as const;
export type CelestialSpireKey = (typeof CELESTIAL_SPIRE_KEYS)[number];

export const SPIRE_FILTER_KEYS = ['all', 'lit', 'unlit'] as const;
export type SpireFilterKey = (typeof SPIRE_FILTER_KEYS)[number];

export const PHANTOM_SLASH_KEYS = [
  'solar_radiant_draw',
  'glacial_mirror_sever',
  'tempest_gale_judgement',
  'nightlord_void_sever',
] as const;
export type PhantomSlashKey = (typeof PHANTOM_SLASH_KEYS)[number];

export const SLASH_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SlashFilterKey = (typeof SLASH_FILTER_KEYS)[number];

export interface CelestialSpireCardView {
  readonly id: CelestialSpireKey;
  readonly name: string;
  readonly cloisterLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly lit: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface PhantomSlashCardView {
  readonly id: PhantomSlashKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly cutTag: string;
  readonly slashSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface VesperWords {
  readonly atlasTab: string;
  readonly requiemTab: string;
  readonly solsticeTab: string;
  readonly vesperTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly spireFilters: Readonly<Record<SpireFilterKey, string>>;
  readonly slashFilters: Readonly<Record<SlashFilterKey, string>>;
  readonly emptySpire: string;
  readonly emptySlash: string;
}

export interface VesperSpreadView {
  readonly spireFilter: SpireFilterKey;
  readonly spires: readonly CelestialSpireCardView[];
  readonly spireShortTally: string;
  readonly spireTally: string;
  readonly selectedSpireId: CelestialSpireKey | null;
  readonly slashFilter: SlashFilterKey;
  readonly slashes: readonly PhantomSlashCardView[];
  readonly slashTally: string;
  readonly selectedSlashId: PhantomSlashKey | null;
  readonly words: VesperWords;
  onAtlasMode(): void;
  onRequiemMode(): void;
  onSolsticeMode(): void;
  onSpireFilter(f: SpireFilterKey): void;
  onSelectSpire(id: CelestialSpireKey): void;
  onSlashFilter(el: SlashFilterKey): void;
  onSelectSlash(id: PhantomSlashKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const CELESTIAL_SPIRE_ICONS: Readonly<Record<CelestialSpireKey, PixelMap>> = {
  solar_lantern_spire: pixmap({
    rows: [
      '...w...',
      '..yoy..',
      '.g.w.g.',
      '.gywyg.',
      '.goOog.',
      '..ggg..',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', d: 'stone.dk' },
  }, 'vs.ico.solar_spire'),
  glacial_bell_shrine: pixmap({
    rows: [
      '..hhh..',
      '.h.s.h.',
      'h.cwc.h',
      's.cCc.s',
      's.cwc.s',
      'd..w..d',
      '.ddddd.',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'vs.ico.bell_spire'),
  tempest_beacon_minaret: pixmap({
    rows: [
      '...w...',
      '..byb..',
      '.bBwbB.',
      '..tTt..',
      '..tbt..',
      '.uTtTu.',
      '.ddddd.',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'vs.ico.minaret'),
  nightlord_eclipse_belfry: pixmap({
    rows: [
      '..ppp..',
      '.p.r.p.',
      'p.vwv.p',
      'p.vkv.p',
      'p.rVr.p',
      '.p.p.p.',
      '.ppppp.',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'vs.ico.belfry'),
};

const PHANTOM_SLASH_ICONS: Readonly<Record<PhantomSlashKey, PixelMap>> = {
  solar_radiant_draw: pixmap({
    rows: [
      '....wy.',
      '...wwo.',
      '..ywy..',
      '.ywo..y',
      'ywo....',
      'oO.....',
      'u......',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', u: 'ember.dk' },
  }, 'vs.ico.dawn_draw'),
  glacial_mirror_sever: pixmap({
    rows: [
      'w.....c',
      '.c...b.',
      '..cwb..',
      '..sww..',
      '..bCc..',
      '.b...C.',
      'C.....C',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', b: 'arm.lt', s: 'stone.hi' },
  }, 'vs.ico.mirror_cut'),
  tempest_gale_judgement: pixmap({
    rows: [
      '..byb..',
      '.b...w.',
      'B.byb..',
      '.B...w.',
      'd.Byb..',
      '.d...b.',
      '..dBd..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'vs.ico.gale_cut'),
  nightlord_void_sever: pixmap({
    rows: [
      '.....wr',
      '..vVwr.',
      '.vkwrV.',
      'rkwkvkr',
      '.vrkVv.',
      'rwV....',
      'r......',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'vs.ico.void_cut'),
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

/** Resolve the primary focusable node ID on the left page (Celestial Lantern-Spires). */
export function vesperFocusId(v: VesperSpreadView): string {
  const spires = v.spires.slice(0, 4);
  if (v.selectedSpireId && spires.some((sp) => sp.id === v.selectedSpireId)) {
    return `vs.sp.${v.selectedSpireId}`;
  }
  if (spires.length > 0) return `vs.sp.${spires[0].id}`;
  return `vs.sf.${v.spireFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Phantom Judgement-Slash Arts). */
export function vesperRightFocusId(v: VesperSpreadView): string {
  const slashes = v.slashes.slice(0, 4);
  if (v.selectedSlashId && slashes.some((sl) => sl.id === v.selectedSlashId)) {
    return `vs.sl.${v.selectedSlashId}`;
  }
  if (slashes.length > 0) return `vs.sl.${slashes[0].id}`;
  return `vs.ef.${v.slashFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, spire filters, and Celestial Lantern-Spire cards. */
export function vesperLeftPage(v: VesperSpreadView): Node[] {
  const w = v.words;
  const spires = v.spires.slice(0, 4);
  const anyLit =
    spires.some((sp) => sp.lit) ||
    /^([1-9]\d*)\//.test(v.spireShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.spireTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('vs.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('vs.tab.requiem', 28, 0, 30, cutSmall(w.requiemTab, 26), false, () => v.onRequiemMode()),
    smallPill('vs.tab.solstice', 60, 0, 30, cutSmall(w.solsticeTab, 26), false, () => v.onSolsticeMode()),
    smallPill('vs.tab.vesper', 92, 0, 32, cutSmall(w.vesperTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Spire Filter Chips (18 + 2 + 30 + 2 + 34 = 86) + right-aligned short tally
  const shortTxt = cutSmall(v.spireShortTally, 38);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('vs.sf.all', 0, 13, 18, w.spireFilters.all, v.spireFilter === 'all', 'root.2', () => v.onSpireFilter('all')),
    filterChip('vs.sf.lit', 20, 13, 30, w.spireFilters.lit, v.spireFilter === 'lit', 'growth.dk', () => v.onSpireFilter('lit')),
    filterChip('vs.sf.unlit', 52, 13, 34, w.spireFilters.unlit, v.spireFilter === 'unlit', 'ember.dk', () => v.onSpireFilter('unlit')),
    {
      id: 'vs.left.tally',
      x: 88,
      y: 14,
      w: 38,
      h: 8,
      read: { text: `${w.leftTitle} ${v.spireTally}` },
      paint: (g) => {
        g.text(shortTxt, 38 - shortW, 1, anyLit ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Spire Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!spires.length) {
    left.push(emptyCard('vs.sp.empty', w.emptySpire));
    return left;
  }

  spires.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Spire Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Cloister Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const cloisterRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const cloisterMaxW = Math.max(20, cloisterRightLimit - 14 - 2);
    const cloisterAuraRaw = card.auraText ? `${card.cloisterLabel} ${card.auraText}` : card.cloisterLabel;
    const cloisterTxt = cutSmall(cloisterAuraRaw, cloisterMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `vs.sp.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${cloisterAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectSpire(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CELESTIAL_SPIRE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Spire Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.lit ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.lit ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Cloister + Aura Radius + Focused/Select Action
        g.text(cloisterTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Phantom Judgement-Slash cards. */
export function vesperRightPage(v: VesperSpreadView): Node[] {
  const w = v.words;
  const slashes = v.slashes.slice(0, 4);
  const anyMastered =
    slashes.some((sl) => sl.mastered) ||
    /^([1-9]\d*)\//.test(v.slashTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.slashTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'vs.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.slashTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('vs.ef.all', 0, 13, 20, w.slashFilters.all, v.slashFilter === 'all', 'root.2', () => v.onSlashFilter('all')),
    filterChip('vs.ef.solar', 21, 13, 26, w.slashFilters.solar, v.slashFilter === 'solar', 'ember.dk', () => v.onSlashFilter('solar')),
    filterChip('vs.ef.frost', 48, 13, 26, w.slashFilters.frost, v.slashFilter === 'frost', 'cyan.dk', () => v.onSlashFilter('frost')),
    filterChip('vs.ef.storm', 75, 13, 27, w.slashFilters.storm, v.slashFilter === 'storm', 'arm.dk', () => v.onSlashFilter('storm')),
    filterChip('vs.ef.void', 103, 13, 23, w.slashFilters.void, v.slashFilter === 'void', 'violet.dk', () => v.onSlashFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Slash Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!slashes.length) {
    right.push(emptyCard('vs.sl.empty', w.emptySlash));
    return right;
  }

  slashes.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Slash Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Slash Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Cut Tag Badge
    const tagTxt = cutSmall(card.cutTag, 46);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const slashMaxW = Math.max(20, tagPillX - 5 - 2);
    const slashTxt = cutSmall(card.slashSummary, slashMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `vs.sl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.slashSummary} ${card.cutTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectSlash(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(PHANTOM_SLASH_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Slash Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Slash Summary + Cut Tag Badge
        g.text(slashTxt, 5, 11, accentTextCol, false, SMALL);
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

/** Build the left and right page nodes (each 126 x 148) for the Celestial Lantern-Spires & Phantom Judgement-Slash Arts spread. */
export function vesperPages(v: VesperSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: vesperLeftPage(v),
    right: vesperRightPage(v),
  };
}
