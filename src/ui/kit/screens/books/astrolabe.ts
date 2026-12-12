// Interactive Sanctuary Orreries & Elemental Sovereign-Halo Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_ORRERY_KEYS = [
  'solar_helios_orrery',
  'glacial_frost_orrery',
  'tempest_gale_orrery',
  'nightlord_eclipse_orrery',
] as const;
export type SanctuaryOrreryKey = (typeof SANCTUARY_ORRERY_KEYS)[number];

export const ORRERY_FILTER_KEYS = ['all', 'aligned', 'dormant'] as const;
export type OrreryFilterKey = (typeof ORRERY_FILTER_KEYS)[number];

export const SOVEREIGN_HALO_KEYS = [
  'solar_corona_halo',
  'glacial_borealis_halo',
  'tempest_cyclone_halo',
  'nightlord_umbral_halo',
] as const;
export type SovereignHaloKey = (typeof SOVEREIGN_HALO_KEYS)[number];

export const HALO_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type HaloFilterKey = (typeof HALO_FILTER_KEYS)[number];

export interface SanctuaryOrreryCardView {
  readonly id: SanctuaryOrreryKey;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly aligned: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface SovereignHaloCardView {
  readonly id: SovereignHaloKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly haloTag: string;
  readonly crownSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface AstrolabeWords {
  readonly atlasTab: string;
  readonly solariumTab: string;
  readonly meridianTab: string;
  readonly astrolabeTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly orreryFilters: Readonly<Record<OrreryFilterKey, string>>;
  readonly haloFilters: Readonly<Record<HaloFilterKey, string>>;
  readonly emptyOrrery: string;
  readonly emptyHalo: string;
}

export interface AstrolabeSpreadView {
  readonly orreryFilter: OrreryFilterKey;
  readonly orreries: readonly SanctuaryOrreryCardView[];
  readonly orreryShortTally: string;
  readonly orreryTally: string;
  readonly selectedOrreryId: SanctuaryOrreryKey | null;
  readonly haloFilter: HaloFilterKey;
  readonly halos: readonly SovereignHaloCardView[];
  readonly haloTally: string;
  readonly selectedHaloId: SovereignHaloKey | null;
  readonly words: AstrolabeWords;
  onAtlasMode(): void;
  onSolariumMode(): void;
  onMeridianMode(): void;
  onOrreryFilter(f: OrreryFilterKey): void;
  onSelectOrrery(id: SanctuaryOrreryKey): void;
  onHaloFilter(el: HaloFilterKey): void;
  onSelectHalo(id: SovereignHaloKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SANCTUARY_ORRERY_ICONS: Readonly<Record<SanctuaryOrreryKey, PixelMap>> = {
  solar_helios_orrery: pixmap({
    rows: [
      '..yoy..',
      '.oOwOo.',
      'yOwywOy',
      '.oOwOo.',
      '..gOg..',
      '..gTg..',
      '.ddgdd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', T: 'timber.face', d: 'timber.dk' },
  }, 'as.ico.helios'),
  glacial_frost_orrery: pixmap({
    rows: [
      '..chc..',
      '.cC.Cc.',
      'hC.w.Ch',
      'c.hwh.c',
      'hC.w.Ch',
      '.sCCCs.',
      '..dSd..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', S: 'stone.face', d: 'stone.dk' },
  }, 'as.ico.frost_orrery'),
  tempest_gale_orrery: pixmap({
    rows: [
      '...y...',
      '.tBbBt.',
      'tB.w.Bt',
      'yBbbbBy',
      'tB.w.Bt',
      '.TdddT.',
      '..uTu..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'as.ico.gale_orrery'),
  nightlord_eclipse_orrery: pixmap({
    rows: [
      '...r...',
      '.pvVvp.',
      'pVkvkVp',
      'rvkwkvr',
      'pVkvkVp',
      '.pV.Vp.',
      '..kpk..',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'as.ico.eclipse_orrery'),
};

const SOVEREIGN_HALO_ICONS: Readonly<Record<SovereignHaloKey, PixelMap>> = {
  solar_corona_halo: pixmap({
    rows: [
      'y..w..y',
      '.yowoy.',
      'oO...Oo',
      'wO...Ow',
      'oO...Oo',
      '.yoOoy.',
      '..yoy..',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember' },
  }, 'as.ico.corona_halo'),
  glacial_borealis_halo: pixmap({
    rows: [
      '..hwc..',
      '.cC.Cc.',
      'hC...Ch',
      'w.....w',
      'hC...Ch',
      '.cC.Cc.',
      '..cwh..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi' },
  }, 'as.ico.borealis_halo'),
  tempest_cyclone_halo: pixmap({
    rows: [
      '.y.w.y.',
      'yBbbbBy',
      'B.....B',
      'wB...Bw',
      'B.....B',
      'dBbbbBd',
      '..dyd..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'as.ico.cyclone_halo'),
  nightlord_umbral_halo: pixmap({
    rows: [
      '.r.w.r.',
      'rVvkvVr',
      'vV...Vv',
      'Vk...kV',
      'vV...Vv',
      'rVvvvVr',
      '..rVr..',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'as.ico.umbral_halo'),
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Orreries). */
export function astrolabeFocusId(v: AstrolabeSpreadView): string {
  const orreries = v.orreries.slice(0, 4);
  if (v.selectedOrreryId && orreries.some((or) => or.id === v.selectedOrreryId)) {
    return `as.or.${v.selectedOrreryId}`;
  }
  if (orreries.length > 0) return `as.or.${orreries[0].id}`;
  return `as.of.${v.orreryFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Elemental Sovereign-Halo Arts). */
export function astrolabeRightFocusId(v: AstrolabeSpreadView): string {
  const halos = v.halos.slice(0, 4);
  if (v.selectedHaloId && halos.some((hl) => hl.id === v.selectedHaloId)) {
    return `as.hl.${v.selectedHaloId}`;
  }
  if (halos.length > 0) return `as.hl.${halos[0].id}`;
  return `as.ef.${v.haloFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, orrery filters, and Sanctuary Orrery cards. */
export function astrolabeLeftPage(v: AstrolabeSpreadView): Node[] {
  const w = v.words;
  const orreries = v.orreries.slice(0, 4);
  const anyAligned =
    orreries.some((or) => or.aligned) ||
    /^([1-9]\d*)\//.test(v.orreryShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.orreryTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('as.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('as.tab.solarium', 28, 0, 30, cutSmall(w.solariumTab, 26), false, () => v.onSolariumMode()),
    smallPill('as.tab.meridian', 60, 0, 30, cutSmall(w.meridianTab, 26), false, () => v.onMeridianMode()),
    smallPill('as.tab.astrolabe', 92, 0, 32, cutSmall(w.astrolabeTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Orrery Filter Chips (18 + 2 + 34 + 2 + 36 = 92) + right-aligned short tally
  const shortTxt = cutSmall(v.orreryShortTally, 32);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('as.of.all', 0, 13, 18, w.orreryFilters.all, v.orreryFilter === 'all', 'root.2', () => v.onOrreryFilter('all')),
    filterChip('as.of.aligned', 20, 13, 34, w.orreryFilters.aligned, v.orreryFilter === 'aligned', 'growth.dk', () => v.onOrreryFilter('aligned')),
    filterChip('as.of.dormant', 56, 13, 36, w.orreryFilters.dormant, v.orreryFilter === 'dormant', 'ember.dk', () => v.onOrreryFilter('dormant')),
    {
      id: 'as.left.tally',
      x: 94,
      y: 14,
      w: 32,
      h: 8,
      read: { text: `${w.leftTitle} ${v.orreryTally}` },
      paint: (g) => {
        g.text(shortTxt, 32 - shortW, 1, anyAligned ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Orrery Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!orreries.length) {
    left.push(emptyCard('as.or.empty', w.emptyOrrery));
    return left;
  }

  orreries.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Orrery Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 38);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Site Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const siteRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const siteMaxW = Math.max(20, siteRightLimit - 14 - 2);
    const siteAuraRaw = card.auraText ? `${card.siteLabel} ${card.auraText}` : card.siteLabel;
    const siteTxt = cutSmall(siteAuraRaw, siteMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `as.or.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${siteAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectOrrery(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SANCTUARY_ORRERY_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Orrery Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.aligned ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.aligned ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Site + Aura Radius + Focused/Select Action
        g.text(siteTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Elemental Sovereign-Halo Arts cards. */
export function astrolabeRightPage(v: AstrolabeSpreadView): Node[] {
  const w = v.words;
  const halos = v.halos.slice(0, 4);
  const anyMastered =
    halos.some((hl) => hl.mastered) ||
    /^([1-9]\d*)\//.test(v.haloTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.haloTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'as.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.haloTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('as.ef.all', 0, 13, 20, w.haloFilters.all, v.haloFilter === 'all', 'root.2', () => v.onHaloFilter('all')),
    filterChip('as.ef.solar', 21, 13, 26, w.haloFilters.solar, v.haloFilter === 'solar', 'ember.dk', () => v.onHaloFilter('solar')),
    filterChip('as.ef.frost', 48, 13, 26, w.haloFilters.frost, v.haloFilter === 'frost', 'cyan.dk', () => v.onHaloFilter('frost')),
    filterChip('as.ef.storm', 75, 13, 27, w.haloFilters.storm, v.haloFilter === 'storm', 'arm.dk', () => v.onHaloFilter('storm')),
    filterChip('as.ef.void', 103, 13, 23, w.haloFilters.void, v.haloFilter === 'void', 'violet.dk', () => v.onHaloFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Halo Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!halos.length) {
    right.push(emptyCard('as.hl.empty', w.emptyHalo));
    return right;
  }

  halos.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Halo Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Crown Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Halo Tag Badge
    const tagTxt = cutSmall(card.haloTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const crownMaxW = Math.max(20, tagPillX - 5 - 2);
    const crownTxt = cutSmall(card.crownSummary, crownMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `as.hl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.crownSummary} ${card.haloTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectHalo(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SOVEREIGN_HALO_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Halo Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Crown Summary + Halo Tag Badge
        g.text(crownTxt, 5, 11, accentTextCol, false, SMALL);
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

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Orreries & Elemental Sovereign-Halo Arts spread. */
export function astrolabePages(v: AstrolabeSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: astrolabeLeftPage(v),
    right: astrolabeRightPage(v),
  };
}
