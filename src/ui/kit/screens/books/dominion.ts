// Interactive Great Bridges of Sanctuary & Ward Fields spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_BRIDGE_KEYS = [
  'dawn_arch_viaduct',
  'frost_suspension_span',
  'sky_aether_causeway',
  'abyssal_chain_drawbridge',
] as const;
export type SanctuaryBridgeKey = (typeof SANCTUARY_BRIDGE_KEYS)[number];

export const BRIDGE_FILTER_KEYS = ['all', 'open', 'sealed'] as const;
export type BridgeFilterKey = (typeof BRIDGE_FILTER_KEYS)[number];

export const SIGIL_FIELD_KEYS = [
  'solar_sanctuary_sigil',
  'glacial_permafrost_field',
  'tempest_conduit_grid',
  'nightlord_eclipse_mire',
] as const;
export type SigilFieldKey = (typeof SIGIL_FIELD_KEYS)[number];

export const SIGIL_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type SigilFilterKey = (typeof SIGIL_FILTER_KEYS)[number];

export interface SanctuaryBridgeCardView {
  readonly id: SanctuaryBridgeKey;
  readonly name: string;
  readonly crossingLabel: string;
  readonly spanM: number;
  readonly spanText: string;
  readonly featureSummary: string;
  readonly open: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SigilFieldCardView {
  readonly id: SigilFieldKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly durationSec: number;
  readonly durationText: string;
  readonly fieldSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface DominionWords {
  readonly atlasTab: string;
  readonly vanguardTab: string;
  readonly zenithTab: string;
  readonly dominionTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly bridgeFilters: Readonly<Record<BridgeFilterKey, string>>;
  readonly fieldFilters: Readonly<Record<SigilFilterKey, string>>;
  readonly emptyBridge: string;
  readonly emptyField: string;
}

export interface DominionSpreadView {
  readonly bridgeFilter: BridgeFilterKey;
  readonly bridges: readonly SanctuaryBridgeCardView[];
  readonly bridgeShortTally: string;
  readonly bridgeTally: string;
  readonly selectedBridgeId: SanctuaryBridgeKey | null;
  readonly fieldFilter: SigilFilterKey;
  readonly fields: readonly SigilFieldCardView[];
  readonly fieldTally: string;
  readonly selectedFieldId: SigilFieldKey | null;
  readonly words: DominionWords;
  onAtlasMode(): void;
  onVanguardMode(): void;
  onZenithMode(): void;
  onBridgeFilter(f: BridgeFilterKey): void;
  onSelectBridge(id: SanctuaryBridgeKey): void;
  onFieldFilter(el: SigilFilterKey): void;
  onSelectField(id: SigilFieldKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SANCTUARY_BRIDGE_ICONS: Readonly<Record<SanctuaryBridgeKey, PixelMap>> = {
  dawn_arch_viaduct: pixmap({
    rows: [
      '...y...',
      '..ywy..',
      '.sssss.',
      'shssshs',
      'sh...hs',
      'dd...dd',
      'dd...dd',
    ],
    key: { y: 'ember.hi', w: 'salt', s: 'stone.lt', h: 'stone.face', d: 'stone.dk' },
  }, 'dm.ico.viaduct'),
  frost_suspension_span: pixmap({
    rows: [
      '.w...w.',
      '.c...c.',
      'cc.w.cc',
      'cdwcwdc',
      'ccccccc',
      '.d...d.',
      '.s...s.',
    ],
    key: { w: 'salt', c: 'cyan.lt', d: 'cyan.dk', s: 'stone.dk' },
  }, 'dm.ico.suspension'),
  sky_aether_causeway: pixmap({
    rows: [
      '..www..',
      '.wbbbw.',
      'wbdcdbw',
      'wb...bw',
      'wb.b.bw',
      'swwwwws',
      '.s...s.',
    ],
    key: { w: 'salt', b: 'arm.lt', d: 'arm.dk', c: 'cyan.lt', s: 'stone.face' },
  }, 'dm.ico.causeway'),
  abyssal_chain_drawbridge: pixmap({
    rows: [
      'r.....r',
      '.k...k.',
      '.vk.kv.',
      '..dwd..',
      '.kkkkk.',
      'gkvvvkg',
      'kkkkkkk',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', g: 'root.2', w: 'salt' },
  }, 'dm.ico.drawbridge'),
};

const SIGIL_FIELD_ICONS: Readonly<Record<SigilFieldKey, PixelMap>> = {
  solar_sanctuary_sigil: pixmap({
    rows: [
      '..hlh..',
      '.h...h.',
      'l.hwh.l',
      'h.wsw.h',
      'l.hwh.l',
      '.d...d.',
      '..dld..',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt', s: 'ember' },
  }, 'dm.ico.solar'),
  glacial_permafrost_field: pixmap({
    rows: [
      '..ccc..',
      '.cwwwc.',
      'cwcdcwd',
      'cwdkdwc',
      'cwcdcwd',
      '.dwwwd.',
      '..ddd..',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt', k: 'root.0' },
  }, 'dm.ico.frost'),
  tempest_conduit_grid: pixmap({
    rows: [
      '...w...',
      '..bwb..',
      '.d.h.d.',
      '.blllb.',
      'w.dhd.w',
      'bb...bb',
      'dd...dd',
    ],
    key: { w: 'salt', b: 'arm.lt', d: 'arm.dk', h: 'ember.hi', l: 'ember.lt' },
  }, 'dm.ico.storm'),
  nightlord_eclipse_mire: pixmap({
    rows: [
      '..rvr..',
      '.vdddv.',
      'rdkkkdr',
      'vdkwkdv',
      'rdkkkdr',
      '.vdddv.',
      '..rvr..',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'dm.ico.void'),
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

/** Resolve the primary focusable node ID on the left page (Great Bridges). */
export function dominionFocusId(v: DominionSpreadView): string {
  const bridges = v.bridges.slice(0, 4);
  if (v.selectedBridgeId && bridges.some((br) => br.id === v.selectedBridgeId)) {
    return `dm.br.${v.selectedBridgeId}`;
  }
  if (bridges.length > 0) return `dm.br.${bridges[0].id}`;
  return `dm.bf.${v.bridgeFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Ward Fields). */
export function dominionRightFocusId(v: DominionSpreadView): string {
  const fields = v.fields.slice(0, 4);
  if (v.selectedFieldId && fields.some((fl) => fl.id === v.selectedFieldId)) {
    return `dm.fl.${v.selectedFieldId}`;
  }
  if (fields.length > 0) return `dm.fl.${fields[0].id}`;
  return `dm.sf.${v.fieldFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, bridge filters, and Great Bridge cards. */
export function dominionLeftPage(v: DominionSpreadView): Node[] {
  const w = v.words;
  const bridges = v.bridges.slice(0, 4);
  const anyOpen =
    bridges.some((br) => br.open) ||
    /^([1-9]\d*)\//.test(v.bridgeShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.bridgeTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 32 + 2 + 32 = 126)
  const left: Node[] = [
    smallPill('dm.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('dm.tab.vanguard', 28, 0, 30, cutSmall(w.vanguardTab, 26), false, () => v.onVanguardMode()),
    smallPill('dm.tab.zenith', 60, 0, 32, cutSmall(w.zenithTab, 28), false, () => v.onZenithMode()),
    smallPill('dm.tab.dominion', 94, 0, 32, cutSmall(w.dominionTab, 28), true, () => {}, { activeBg: 'arm.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Bridge Filter Chips (20 + 2 + 26 + 2 + 32 = 82) + right-aligned short tally
  const shortTxt = cutSmall(v.bridgeShortTally, 42);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('dm.bf.all', 0, 13, 20, w.bridgeFilters.all, v.bridgeFilter === 'all', 'root.2', () => v.onBridgeFilter('all')),
    filterChip('dm.bf.open', 22, 13, 26, w.bridgeFilters.open, v.bridgeFilter === 'open', 'growth.dk', () => v.onBridgeFilter('open')),
    filterChip('dm.bf.sealed', 50, 13, 32, w.bridgeFilters.sealed, v.bridgeFilter === 'sealed', 'ember.dk', () => v.onBridgeFilter('sealed')),
    {
      id: 'dm.left.tally',
      x: 84,
      y: 14,
      w: 42,
      h: 8,
      read: { text: `${w.leftTitle} ${v.bridgeTally}` },
      paint: (g) => {
        g.text(shortTxt, 42 - shortW, 1, anyOpen ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Great Bridge Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!bridges.length) {
    left.push(emptyCard('dm.br.empty', w.emptyBridge));
    return left;
  }

  bridges.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Bridge Name + right-aligned Status Pill (Open / Sealed)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Crossing Label + Span + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const crossRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const crossMaxW = Math.max(20, crossRightLimit - 14 - 2);
    const crossSpanRaw = card.spanText ? `${card.crossingLabel} ${card.spanText}` : card.crossingLabel;
    const crossTxt = cutSmall(crossSpanRaw, crossMaxW);

    // Row 3 (y = 19): Bridge feature summary (full 118px width)
    const featureTxt = cutSmall(card.featureSummary, 118);

    left.push({
      id: `dm.br.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${crossSpanRaw} ${card.featureSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectBridge(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SANCTUARY_BRIDGE_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Bridge Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.open ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.open ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Crossing + Span + Focused/Select Action
        g.text(crossTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Bridge feature readout
        g.text(featureTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Ward Field cards. */
export function dominionRightPage(v: DominionSpreadView): Node[] {
  const w = v.words;
  const fields = v.fields.slice(0, 4);
  const anyMastered =
    fields.some((fl) => fl.mastered) ||
    /^([1-9]\d*)\//.test(v.fieldTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.fieldTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'dm.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.fieldTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('dm.sf.all', 0, 13, 20, w.fieldFilters.all, v.fieldFilter === 'all', 'root.2', () => v.onFieldFilter('all')),
    filterChip('dm.sf.solar', 21, 13, 26, w.fieldFilters.solar, v.fieldFilter === 'solar', 'ember.dk', () => v.onFieldFilter('solar')),
    filterChip('dm.sf.frost', 48, 13, 26, w.fieldFilters.frost, v.fieldFilter === 'frost', 'cyan.dk', () => v.onFieldFilter('frost')),
    filterChip('dm.sf.storm', 75, 13, 27, w.fieldFilters.storm, v.fieldFilter === 'storm', 'arm.dk', () => v.onFieldFilter('storm')),
    filterChip('dm.sf.void', 103, 13, 23, w.fieldFilters.void, v.fieldFilter === 'void', 'violet.dk', () => v.onFieldFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Ward Field Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!fields.length) {
    right.push(emptyCard('dm.fl.empty', w.emptyField));
    return right;
  }

  fields.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Field Name + right-aligned Duration Badge (12s / 10s / 11s / 10s)
    const durTxt = cutSmall(card.durationText, 24);
    const durW = measure(durTxt, SMALL);
    const durPillW = durW + 4;
    const durPillX = PW - 3 - durPillW;
    const nameMaxW = Math.max(20, durPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Field Summary + right-aligned Radius Badge (7m / 6.5m / 8m / 7.5m)
    const radTxt = cutSmall(card.radiusText, 26);
    const radW = measure(radTxt, SMALL);
    const radPillW = radW + 4;
    const radPillX = PW - 3 - radPillW;
    const fieldMaxW = Math.max(20, radPillX - 14 - 3);
    const fieldTxt = cutSmall(card.fieldSummary, fieldMaxW);

    // Row 3 (y = 19): Effect Readout (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `dm.fl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.durationText} ${card.fieldSummary} ${card.radiusText} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectField(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SIGIL_FIELD_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Field Name + Duration Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(durPillX, 1, durPillW, 7, accentTextCol);
        g.text(durTxt, centreX(durTxt, durPillX, durPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Field Summary + Radius Badge
        g.text(fieldTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(radPillX, 10, radPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(radTxt, centreX(radTxt, radPillX, radPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Effect Readout + 4x4 mastery pip
        g.text(effectTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Great Bridges & Ward Fields spread. */
export function dominionPages(v: DominionSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: dominionLeftPage(v),
    right: dominionRightPage(v),
  };
}
