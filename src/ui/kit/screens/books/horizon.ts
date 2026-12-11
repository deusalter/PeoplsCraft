// Interactive Waybeacons Network & Domain Novas spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const WAYBEACON_KEYS = [
  'dawn_lighthouse_beacon',
  'frost_aurora_spire',
  'sky_citadel_orrery',
  'eclipse_omen_monolith',
] as const;
export type WaybeaconKey = (typeof WAYBEACON_KEYS)[number];

export const WAYBEACON_FILTER_KEYS = ['all', 'lit', 'unlit'] as const;
export type WaybeaconFilterKey = (typeof WAYBEACON_FILTER_KEYS)[number];

export const DOMAIN_NOVA_KEYS = [
  'solar_corona_nova',
  'glacial_absolute_zero',
  'tempest_maelstrom_surge',
  'nightlord_eclipse_domain',
] as const;
export type DomainNovaKey = (typeof DOMAIN_NOVA_KEYS)[number];

export const NOVA_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type NovaFilterKey = (typeof NOVA_FILTER_KEYS)[number];

export interface WaybeaconCardView {
  readonly id: WaybeaconKey;
  readonly name: string;
  readonly zoneLabel: string;
  readonly sightRadiusM: number;
  readonly radiusText: string;
  readonly perkSummary: string;
  readonly lit: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface DomainNovaCardView {
  readonly id: DomainNovaKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly chargeSec: number;
  readonly chargeText: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly phaseSummary: string;
  readonly counterCue: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface HorizonWords {
  readonly atlasTab: string;
  readonly atelierTab: string;
  readonly armoryTab: string;
  readonly horizonTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly beaconFilters: Readonly<Record<WaybeaconFilterKey, string>>;
  readonly novaFilters: Readonly<Record<NovaFilterKey, string>>;
  readonly emptyBeacon: string;
  readonly emptyNova: string;
}

export interface HorizonSpreadView {
  readonly beaconFilter: WaybeaconFilterKey;
  readonly beacons: readonly WaybeaconCardView[];
  readonly beaconShortTally: string;
  readonly beaconTally: string;
  readonly selectedBeaconId: WaybeaconKey | null;
  readonly novaFilter: NovaFilterKey;
  readonly novas: readonly DomainNovaCardView[];
  readonly novaTally: string;
  readonly selectedNovaId: DomainNovaKey | null;
  readonly words: HorizonWords;
  onAtlasMode(): void;
  onAtelierMode(): void;
  onArmoryMode(): void;
  onBeaconFilter(f: WaybeaconFilterKey): void;
  onSelectBeacon(id: WaybeaconKey): void;
  onNovaFilter(el: NovaFilterKey): void;
  onSelectNova(id: DomainNovaKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const WAYBEACON_ICONS: Readonly<Record<WaybeaconKey, PixelMap>> = {
  dawn_lighthouse_beacon: pixmap({
    rows: [
      '..hwh..',
      '.hlwlh.',
      '..dhd..',
      '..sis..',
      '..sis..',
      '.ssiss.',
      'sssssss',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt', s: 'stone.dk', i: 'stone.lt' },
  }, 'hz.ico.dawn'),
  frost_aurora_spire: pixmap({
    rows: [
      '.c.w.c.',
      'c..c..c',
      '..cwc..',
      '..dcd..',
      '..cwc..',
      '.ddcdd.',
      'ddddddd',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'hz.ico.aurora'),
  sky_citadel_orrery: pixmap({
    rows: [
      '..bbb..',
      '.bhlhb.',
      'bh.w.hb',
      'blwdwlb',
      'bh.w.hb',
      '.bhlhb.',
      '..bbb..',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', b: 'arm.lt', w: 'salt' },
  }, 'hz.ico.orrery'),
  eclipse_omen_monolith: pixmap({
    rows: [
      '..rvr..',
      '..kdk..',
      '.kdvdk.',
      '.kdwdk.',
      '.kdvdk.',
      '.ggdgg.',
      'kkkkkkk',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', g: 'root.2', w: 'salt' },
  }, 'hz.ico.monolith'),
};

const DOMAIN_NOVA_ICONS: Readonly<Record<DomainNovaKey, PixelMap>> = {
  solar_corona_nova: pixmap({
    rows: [
      'h..h..h',
      '.dlhld.',
      '.lhwhl.',
      'h.www.h',
      '.lhwhl.',
      '.dlhld.',
      'h..h..h',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt' },
  }, 'hz.ico.corona'),
  glacial_absolute_zero: pixmap({
    rows: [
      'c..w..c',
      '.c.c.c.',
      '..cwc..',
      'wcdwdcw',
      '..cwc..',
      '.c.c.c.',
      'c..w..c',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'hz.ico.zero'),
  tempest_maelstrom_surge: pixmap({
    rows: [
      '..bbb..',
      '.b...db',
      'b.bwb.d',
      'b.w.w.d',
      'd.bwb.b',
      'bd...b.',
      '..bbb..',
    ],
    key: { b: 'arm.lt', d: 'arm.dk', w: 'salt' },
  }, 'hz.ico.maelstrom'),
  nightlord_eclipse_domain: pixmap({
    rows: [
      '..rvr..',
      '.vdkdv.',
      'rdkkkdr',
      'vdkwkdv',
      'rdkkkdr',
      '.vdkdv.',
      '..rvr..',
    ],
    key: { r: 'rose.lt', v: 'violet.lt', d: 'violet.dk', k: 'root.0', w: 'salt' },
  }, 'hz.ico.eclipse'),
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

/** Resolve the primary focusable node ID on the left page (world waybeacons). */
export function horizonFocusId(v: HorizonSpreadView): string {
  const beacons = v.beacons.slice(0, 4);
  if (v.selectedBeaconId && beacons.some((bc) => bc.id === v.selectedBeaconId)) {
    return `hz.bc.${v.selectedBeaconId}`;
  }
  if (beacons.length > 0) return `hz.bc.${beacons[0].id}`;
  return `hz.bf.${v.beaconFilter}`;
}

/** Resolve the primary focusable node ID on the right page (domain novas). */
export function horizonRightFocusId(v: HorizonSpreadView): string {
  const novas = v.novas.slice(0, 4);
  if (v.selectedNovaId && novas.some((nv) => nv.id === v.selectedNovaId)) {
    return `hz.nv.${v.selectedNovaId}`;
  }
  if (novas.length > 0) return `hz.nv.${novas[0].id}`;
  return `hz.nf.${v.novaFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, waybeacon filters, and Waybeacon cards. */
export function horizonLeftPage(v: HorizonSpreadView): Node[] {
  const w = v.words;
  const beacons = v.beacons.slice(0, 4);
  const anyLit =
    beacons.some((bc) => bc.lit) ||
    /^([1-9]\d*)\//.test(v.beaconShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.beaconTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 28 + 2 + 32 + 2 + 34 = 126)
  const left: Node[] = [
    smallPill('hz.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('hz.tab.atelier', 28, 0, 28, cutSmall(w.atelierTab, 24), false, () => v.onAtelierMode()),
    smallPill('hz.tab.armory', 58, 0, 32, cutSmall(w.armoryTab, 28), false, () => v.onArmoryMode()),
    smallPill('hz.tab.horizon', 92, 0, 34, cutSmall(w.horizonTab, 30), true, () => {}, { activeBg: 'arm.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Waybeacon Filter Chips (20 + 2 + 32 + 2 + 26 = 82) + right-aligned short tally
  const shortTxt = cutSmall(v.beaconShortTally, 42);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('hz.bf.all', 0, 13, 20, w.beaconFilters.all, v.beaconFilter === 'all', 'root.2', () => v.onBeaconFilter('all')),
    filterChip('hz.bf.lit', 22, 13, 32, w.beaconFilters.lit, v.beaconFilter === 'lit', 'growth.dk', () => v.onBeaconFilter('lit')),
    filterChip('hz.bf.unlit', 56, 13, 26, w.beaconFilters.unlit, v.beaconFilter === 'unlit', 'ember.dk', () => v.onBeaconFilter('unlit')),
    {
      id: 'hz.left.tally',
      x: 84,
      y: 14,
      w: 42,
      h: 8,
      read: { text: `${w.leftTitle} ${v.beaconTally}` },
      paint: (g) => {
        g.text(shortTxt, 42 - shortW, 1, anyLit ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Waybeacon Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!beacons.length) {
    left.push(emptyCard('hz.bc.empty', w.emptyBeacon));
    return left;
  }

  beacons.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Waybeacon Name + right-aligned Status Pill (Active / Dark)
    const statusTxt = cutSmall(card.statusLabel, 36);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Zone + Sight Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const zoneRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const zoneMaxW = Math.max(20, zoneRightLimit - 14 - 2);
    const zoneRadiusRaw = card.radiusText ? `${card.zoneLabel} ${card.radiusText}` : card.zoneLabel;
    const zoneTxt = cutSmall(zoneRadiusRaw, zoneMaxW);

    // Row 3 (y = 19): Waybeacon perk summary (full 118px width)
    const perkTxt = cutSmall(card.perkSummary, 118);

    left.push({
      id: `hz.bc.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${zoneRadiusRaw} ${card.perkSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectBeacon(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(WAYBEACON_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Waybeacon Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.lit ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.lit ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Zone + Sight Radius + Focused/Select Action
        g.text(zoneTxt, 14, 11, accentTextCol, false, SMALL);
        if (card.selected) {
          g.fill(selPillX, 10, selPillW, 7, 'ember.dk');
          g.text(selTxt, centreX(selTxt, selPillX, selPillW, SMALL), 11, 'salt', false, SMALL);
        } else {
          g.text(selTxt, PW - 3 - selW, 11, 'ink.faded', false, SMALL);
        }

        // Row 3 (y = 19): Waybeacon perk readout
        g.text(perkTxt, 5, 19, 'ink.faded', false, SMALL);
      },
    });
  });

  return left;
}

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Domain Nova cards. */
export function horizonRightPage(v: HorizonSpreadView): Node[] {
  const w = v.words;
  const novas = v.novas.slice(0, 4);
  const anyMastered =
    novas.some((nv) => nv.mastered) ||
    /^([1-9]\d*)\//.test(v.novaTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.novaTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'hz.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.novaTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('hz.nf.all', 0, 13, 20, w.novaFilters.all, v.novaFilter === 'all', 'root.2', () => v.onNovaFilter('all')),
    filterChip('hz.nf.solar', 21, 13, 26, w.novaFilters.solar, v.novaFilter === 'solar', 'ember.dk', () => v.onNovaFilter('solar')),
    filterChip('hz.nf.frost', 48, 13, 26, w.novaFilters.frost, v.novaFilter === 'frost', 'cyan.dk', () => v.onNovaFilter('frost')),
    filterChip('hz.nf.storm', 75, 13, 27, w.novaFilters.storm, v.novaFilter === 'storm', 'arm.dk', () => v.onNovaFilter('storm')),
    filterChip('hz.nf.void', 103, 13, 23, w.novaFilters.void, v.novaFilter === 'void', 'violet.dk', () => v.onNovaFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Domain Nova Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!novas.length) {
    right.push(emptyCard('hz.nv.empty', w.emptyNova));
    return right;
  }

  novas.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Nova Name + right-aligned Charge Pill (1.2s / 1.1s / 1.0s / 1.4s)
    const chgTxt = cutSmall(card.chargeText, 28);
    const chgW = measure(chgTxt, SMALL);
    const chgPillW = chgW + 4;
    const chgPillX = PW - 3 - chgPillW;
    const nameMaxW = Math.max(20, chgPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Phase Summary + right-aligned Blast Radius Badge (14m / 12m / 16m / 18m)
    const radTxt = cutSmall(card.radiusText, 28);
    const radW = measure(radTxt, SMALL);
    const radPillW = radW + 4;
    const radPillX = PW - 3 - radPillW;
    const phaseMaxW = Math.max(20, radPillX - 14 - 3);
    const phaseTxt = cutSmall(card.phaseSummary, phaseMaxW);

    // Row 3 (y = 19): Survival Counter Cue (112px) + 4x4 mastery pip at (119, 20)
    const cueTxt = cutSmall(card.counterCue, 112);

    right.push({
      id: `hz.nv.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.chargeText} ${card.phaseSummary} ${card.radiusText} ${card.counterCue}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectNova(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(DOMAIN_NOVA_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Nova Name + Charge Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(chgPillX, 1, chgPillW, 7, accentTextCol);
        g.text(chgTxt, centreX(chgTxt, chgPillX, chgPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Phase Summary + Blast Radius Badge
        g.text(phaseTxt, 14, 11, accentTextCol, false, SMALL);
        g.fill(radPillX, 10, radPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(radTxt, centreX(radTxt, radPillX, radPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Survival Counter Cue + 4x4 mastery pip
        g.text(cueTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Waybeacons Network & Domain Novas spread. */
export function horizonPages(v: HorizonSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: horizonLeftPage(v),
    right: horizonRightPage(v),
  };
}
