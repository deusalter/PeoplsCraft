// Interactive Citadel Sanctuaries & Celestial Limit-Breaks spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const CITADEL_RELIC_KEYS = [
  'sunforged_sovereign_throne',
  'glacial_astrolabe_lectern',
  'tempest_spire_belltower',
  'nightlord_eclipse_cenotaph',
] as const;
export type CitadelRelicKey = (typeof CITADEL_RELIC_KEYS)[number];

export const CITADEL_FILTER_KEYS = ['all', 'active', 'sealed'] as const;
export type CitadelFilterKey = (typeof CITADEL_FILTER_KEYS)[number];

export const CELESTIAL_SUMMON_KEYS = [
  'solar_phoenix_avatar',
  'glacial_leviathan_coil',
  'tempest_wyrm_spiral',
  'nightlord_astral_hand',
] as const;
export type CelestialSummonKey = (typeof CELESTIAL_SUMMON_KEYS)[number];

export const SUMMON_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SummonFilterKey = (typeof SUMMON_FILTER_KEYS)[number];

export interface CitadelRelicCardView {
  readonly id: CitadelRelicKey;
  readonly name: string;
  readonly hallLabel: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly auraSummary: string;
  readonly active: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CelestialSummonCardView {
  readonly id: CelestialSummonKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly blastRadiusM: number;
  readonly blastText: string;
  readonly chargePct: number;
  readonly chargeText: string;
  readonly strikeSummary: string;
  readonly cueSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ZenithWords {
  readonly atlasTab: string;
  readonly horizonTab: string;
  readonly vanguardTab: string;
  readonly zenithTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly relicFilters: Readonly<Record<CitadelFilterKey, string>>;
  readonly summonFilters: Readonly<Record<SummonFilterKey, string>>;
  readonly emptyRelic: string;
  readonly emptySummon: string;
}

export interface ZenithSpreadView {
  readonly relicFilter: CitadelFilterKey;
  readonly relics: readonly CitadelRelicCardView[];
  readonly relicShortTally: string;
  readonly relicTally: string;
  readonly selectedRelicId: CitadelRelicKey | null;
  readonly summonFilter: SummonFilterKey;
  readonly summons: readonly CelestialSummonCardView[];
  readonly summonTally: string;
  readonly selectedSummonId: CelestialSummonKey | null;
  readonly words: ZenithWords;
  onAtlasMode(): void;
  onHorizonMode(): void;
  onVanguardMode(): void;
  onRelicFilter(f: CitadelFilterKey): void;
  onSelectRelic(id: CitadelRelicKey): void;
  onSummonFilter(el: SummonFilterKey): void;
  onSelectSummon(id: CelestialSummonKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const CITADEL_RELIC_ICONS: Readonly<Record<CitadelRelicKey, PixelMap>> = {
  sunforged_sovereign_throne: pixmap({
    rows: [
      '..hwh..',
      '.hlhlh.',
      '.hdldh.',
      'h.lll.h',
      'hlwwelh',
      'hd...dh',
      'ddddddd',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', e: 'ember', d: 'ember.dk', w: 'salt' },
  }, 'zn.ico.throne'),
  glacial_astrolabe_lectern: pixmap({
    rows: [
      '..cwc..',
      '.c.w.c.',
      'cwdkdwc',
      '.c.w.c.',
      '..dcd..',
      '..s.s..',
      '.sssss.',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt', k: 'root.0', s: 'stone.dk' },
  }, 'zn.ico.astrolabe'),
  tempest_spire_belltower: pixmap({
    rows: [
      '...w...',
      '..bwb..',
      '.bdhdb.',
      '.bhlhb.',
      '.blllb.',
      's.ddd.s',
      'sssssss',
    ],
    key: { w: 'salt', b: 'arm.lt', d: 'arm.dk', h: 'ember.hi', l: 'ember.lt', s: 'stone.dk' },
  }, 'zn.ico.belltower'),
  nightlord_eclipse_cenotaph: pixmap({
    rows: [
      '..rvr..',
      '.kdvdk.',
      '.kdwdk.',
      '.kdvdk.',
      '.kkdkk.',
      'ggkkkgg',
      'kkkkkkk',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', g: 'root.2', w: 'salt' },
  }, 'zn.ico.cenotaph'),
};

const CELESTIAL_SUMMON_ICONS: Readonly<Record<CelestialSummonKey, PixelMap>> = {
  solar_phoenix_avatar: pixmap({
    rows: [
      'h..w..h',
      'hlhwhlh',
      'llwwwll',
      '.dlhld.',
      '..dwd..',
      '.h.l.h.',
      '..d.d..',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt' },
  }, 'zn.ico.phoenix'),
  glacial_leviathan_coil: pixmap({
    rows: [
      '.cccw..',
      'cd..wc.',
      'c.cc.d.',
      'd.w.cd.',
      '.dccd..',
      '..cd.w.',
      '.ddd...',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'zn.ico.leviathan'),
  tempest_wyrm_spiral: pixmap({
    rows: [
      '..bwb..',
      '.b...hb',
      'd.blb.d',
      '..bwb..',
      'b.hld.b',
      'db...bd',
      '..ddd..',
    ],
    key: { b: 'arm.lt', d: 'arm.dk', h: 'ember.hi', l: 'ember.lt', w: 'salt' },
  }, 'zn.ico.wyrm'),
  nightlord_astral_hand: pixmap({
    rows: [
      'r.v.v.r',
      'r.v.v.r',
      'dvwdwvd',
      '.dvrvd.',
      '.kdvdk.',
      '..kdk..',
      '..kkk..',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'zn.ico.hand'),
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

/** Resolve the primary focusable node ID on the left page (citadel sanctuaries). */
export function zenithFocusId(v: ZenithSpreadView): string {
  const relics = v.relics.slice(0, 4);
  if (v.selectedRelicId && relics.some((rl) => rl.id === v.selectedRelicId)) {
    return `zn.rl.${v.selectedRelicId}`;
  }
  if (relics.length > 0) return `zn.rl.${relics[0].id}`;
  return `zn.rf.${v.relicFilter}`;
}

/** Resolve the primary focusable node ID on the right page (celestial limit-breaks). */
export function zenithRightFocusId(v: ZenithSpreadView): string {
  const summons = v.summons.slice(0, 4);
  if (v.selectedSummonId && summons.some((sm) => sm.id === v.selectedSummonId)) {
    return `zn.sm.${v.selectedSummonId}`;
  }
  if (summons.length > 0) return `zn.sm.${summons[0].id}`;
  return `zn.sf.${v.summonFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, sanctuary filters, and Citadel Sanctuary cards. */
export function zenithLeftPage(v: ZenithSpreadView): Node[] {
  const w = v.words;
  const relics = v.relics.slice(0, 4);
  const anyActive =
    relics.some((rl) => rl.active) ||
    /^([1-9]\d*)\//.test(v.relicShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.relicTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 34 + 2 + 28 + 2 + 32 = 126)
  const left: Node[] = [
    smallPill('zn.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('zn.tab.horizon', 28, 0, 34, cutSmall(w.horizonTab, 30), false, () => v.onHorizonMode()),
    smallPill('zn.tab.vanguard', 64, 0, 28, cutSmall(w.vanguardTab, 24), false, () => v.onVanguardMode()),
    smallPill('zn.tab.zenith', 94, 0, 32, cutSmall(w.zenithTab, 28), true, () => {}, { activeBg: 'arm.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Citadel Filter Chips (20 + 2 + 32 + 2 + 32 = 88) + right-aligned short tally
  const shortTxt = cutSmall(v.relicShortTally, 36);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('zn.rf.all', 0, 13, 20, w.relicFilters.all, v.relicFilter === 'all', 'root.2', () => v.onRelicFilter('all')),
    filterChip('zn.rf.active', 22, 13, 32, w.relicFilters.active, v.relicFilter === 'active', 'growth.dk', () => v.onRelicFilter('active')),
    filterChip('zn.rf.sealed', 56, 13, 32, w.relicFilters.sealed, v.relicFilter === 'sealed', 'ember.dk', () => v.onRelicFilter('sealed')),
    {
      id: 'zn.left.tally',
      x: 90,
      y: 14,
      w: 36,
      h: 8,
      read: { text: `${w.leftTitle} ${v.relicTally}` },
      paint: (g) => {
        g.text(shortTxt, 36 - shortW, 1, anyActive ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Citadel Sanctuary Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!relics.length) {
    left.push(emptyCard('zn.rl.empty', w.emptyRelic));
    return left;
  }

  relics.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Seat Name + right-aligned Status Pill (Active / Sealed)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Hall Label + Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const hallRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const hallMaxW = Math.max(20, hallRightLimit - 14 - 2);
    const hallRadiusRaw = card.radiusText ? `${card.hallLabel} ${card.radiusText}` : card.hallLabel;
    const hallTxt = cutSmall(hallRadiusRaw, hallMaxW);

    // Row 3 (y = 19): Sanctuary aura summary (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `zn.rl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${hallRadiusRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectRelic(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CITADEL_RELIC_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Seat Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.active ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.active ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Hall + Radius + Focused/Select Action
        g.text(hallTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Sanctuary aura readout
        g.text(auraTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Celestial Limit-Break cards. */
export function zenithRightPage(v: ZenithSpreadView): Node[] {
  const w = v.words;
  const summons = v.summons.slice(0, 4);
  const anyMastered =
    summons.some((sm) => sm.mastered) ||
    /^([1-9]\d*)\//.test(v.summonTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.summonTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'zn.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.summonTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('zn.sf.all', 0, 13, 20, w.summonFilters.all, v.summonFilter === 'all', 'root.2', () => v.onSummonFilter('all')),
    filterChip('zn.sf.solar', 21, 13, 26, w.summonFilters.solar, v.summonFilter === 'solar', 'ember.dk', () => v.onSummonFilter('solar')),
    filterChip('zn.sf.frost', 48, 13, 26, w.summonFilters.frost, v.summonFilter === 'frost', 'cyan.dk', () => v.onSummonFilter('frost')),
    filterChip('zn.sf.storm', 75, 13, 27, w.summonFilters.storm, v.summonFilter === 'storm', 'arm.dk', () => v.onSummonFilter('storm')),
    filterChip('zn.sf.void', 103, 13, 23, w.summonFilters.void, v.summonFilter === 'void', 'violet.dk', () => v.onSummonFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Star Avatar Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!summons.length) {
    right.push(emptyCard('zn.sm.empty', w.emptySummon));
    return right;
  }

  summons.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Avatar Name + right-aligned Charge Badge (100%)
    const chgTxt = cutSmall(card.chargeText, 28);
    const chgW = measure(chgTxt, SMALL);
    const chgPillW = chgW + 4;
    const chgPillX = PW - 3 - chgPillW;
    const nameMaxW = Math.max(20, chgPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Strike Summary + right-aligned Blast Radius Badge (14m / 12m / 15m / 16m)
    const blastTxt = cutSmall(card.blastText, 24);
    const blastW = measure(blastTxt, SMALL);
    const blastPillW = blastW + 4;
    const blastPillX = PW - 3 - blastPillW;
    const strikeMaxW = Math.max(20, blastPillX - 14 - 3);
    const strikeTxt = cutSmall(card.strikeSummary, strikeMaxW);

    // Row 3 (y = 19): Burst/Cue Readout (112px) + 4x4 mastery pip at (119, 20)
    const cueTxt = cutSmall(card.cueSummary, 112);

    right.push({
      id: `zn.sm.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.chargeText} ${card.strikeSummary} ${card.blastText} ${card.cueSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectSummon(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(CELESTIAL_SUMMON_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Avatar Name + Charge Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(chgPillX, 1, chgPillW, 7, accentTextCol);
        g.text(chgTxt, centreX(chgTxt, chgPillX, chgPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Strike Summary + Blast Radius Badge
        g.text(strikeTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(blastPillX, 10, blastPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(blastTxt, centreX(blastTxt, blastPillX, blastPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Burst/Cue Readout + 4x4 mastery pip
        g.text(cueTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Citadel Sanctuaries & Celestial Limit-Breaks spread. */
export function zenithPages(v: ZenithSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: zenithLeftPage(v),
    right: zenithRightPage(v),
  };
}
