// Interactive Realm Way-Cairns & Elemental Comet-Fall Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const REALM_CAIRN_KEYS = [
  'solar_sunstone_cairn',
  'glacial_rime_cairn',
  'tempest_gale_cairn',
  'nightlord_basalt_cairn',
] as const;
export type RealmCairnKey = (typeof REALM_CAIRN_KEYS)[number];

export const CAIRN_FILTER_KEYS = ['all', 'awakened', 'quiet'] as const;
export type CairnFilterKey = (typeof CAIRN_FILTER_KEYS)[number];

export const COMET_FALL_KEYS = [
  'solar_zenith_comet',
  'glacial_glacier_meteor',
  'tempest_fulmination_star',
  'nightlord_eclipse_meteor',
] as const;
export type CometFallKey = (typeof COMET_FALL_KEYS)[number];

export const COMET_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type CometFilterKey = (typeof COMET_FILTER_KEYS)[number];

export interface RealmCairnCardView {
  readonly id: RealmCairnKey;
  readonly name: string;
  readonly ridgeLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly awakened: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface CometFallCardView {
  readonly id: CometFallKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly dropTag: string;
  readonly impactSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface SolariumWords {
  readonly atlasTab: string;
  readonly eclipseTab: string;
  readonly halcyonTab: string;
  readonly solariumTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly cairnFilters: Readonly<Record<CairnFilterKey, string>>;
  readonly cometFilters: Readonly<Record<CometFilterKey, string>>;
  readonly emptyCairn: string;
  readonly emptyComet: string;
}

export interface SolariumSpreadView {
  readonly cairnFilter: CairnFilterKey;
  readonly cairns: readonly RealmCairnCardView[];
  readonly cairnShortTally: string;
  readonly cairnTally: string;
  readonly selectedCairnId: RealmCairnKey | null;
  readonly cometFilter: CometFilterKey;
  readonly comets: readonly CometFallCardView[];
  readonly cometTally: string;
  readonly selectedCometId: CometFallKey | null;
  readonly words: SolariumWords;
  onAtlasMode(): void;
  onEclipseMode(): void;
  onHalcyonMode(): void;
  onCairnFilter(f: CairnFilterKey): void;
  onSelectCairn(id: RealmCairnKey): void;
  onCometFilter(el: CometFilterKey): void;
  onSelectComet(id: CometFallKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const REALM_CAIRN_ICONS: Readonly<Record<RealmCairnKey, PixelMap>> = {
  solar_sunstone_cairn: pixmap({
    rows: [
      '...w...',
      '..yoy..',
      '.yoOoy.',
      '..gOg..',
      '.oTOTo.',
      'dTTTTTd',
      'ddggddd',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', T: 'timber.face', d: 'timber.dk' },
  }, 'sr.ico.sunstone'),
  glacial_rime_cairn: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.hcwch.',
      '..sCs..',
      '.hCcCh.',
      'dSSSSSd',
      'ddSSSdd',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', S: 'stone.face', d: 'stone.dk' },
  }, 'sr.ico.rime'),
  tempest_gale_cairn: pixmap({
    rows: [
      '...y...',
      '..bwb..',
      '.tBbBt.',
      '..dBd..',
      '.TbbbT.',
      'uBBbBBu',
      'ddTTTdd',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'sr.ico.gale'),
  nightlord_basalt_cairn: pixmap({
    rows: [
      '..rvr..',
      '.pVwVp.',
      '.pvwvp.',
      '.pVkVp.',
      '.pvwvp.',
      'kpVkVpk',
      'kkVVVkk',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'sr.ico.basalt'),
};

const COMET_FALL_ICONS: Readonly<Record<CometFallKey, PixelMap>> = {
  solar_zenith_comet: pixmap({
    rows: [
      '....y.o',
      '...yoO.',
      '..yoOy.',
      '.yOwy..',
      'oOwwO..',
      'Owyw...',
      '.oO....',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember' },
  }, 'sr.ico.zenith_comet'),
  glacial_glacier_meteor: pixmap({
    rows: [
      '....c.h',
      '...chC.',
      '..cCh..',
      '.hCwc..',
      'cCwwC..',
      'Chwh...',
      '.cC....',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi' },
  }, 'sr.ico.glacier_meteor'),
  tempest_fulmination_star: pixmap({
    rows: [
      '....y.b',
      '...bBy.',
      '..yBb..',
      '.bBwy..',
      'dBwwB..',
      'Bywb...',
      '.dB....',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'sr.ico.storm_star'),
  nightlord_eclipse_meteor: pixmap({
    rows: [
      '....r.v',
      '...vVr.',
      '..rVv..',
      '.vVrv..',
      'Vrkkr..',
      'Vrkwr..',
      '.vVr...',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'sr.ico.eclipse_meteor'),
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

/** Resolve the primary focusable node ID on the left page (Realm Way-Cairns). */
export function solariumFocusId(v: SolariumSpreadView): string {
  const cairns = v.cairns.slice(0, 4);
  if (v.selectedCairnId && cairns.some((cr) => cr.id === v.selectedCairnId)) {
    return `sr.cr.${v.selectedCairnId}`;
  }
  if (cairns.length > 0) return `sr.cr.${cairns[0].id}`;
  return `sr.cf.${v.cairnFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Elemental Comet-Fall Arts). */
export function solariumRightFocusId(v: SolariumSpreadView): string {
  const comets = v.comets.slice(0, 4);
  if (v.selectedCometId && comets.some((cm) => cm.id === v.selectedCometId)) {
    return `sr.cm.${v.selectedCometId}`;
  }
  if (comets.length > 0) return `sr.cm.${comets[0].id}`;
  return `sr.ef.${v.cometFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, cairn filters, and Realm Way-Cairn cards. */
export function solariumLeftPage(v: SolariumSpreadView): Node[] {
  const w = v.words;
  const cairns = v.cairns.slice(0, 4);
  const anyAwakened =
    cairns.some((cr) => cr.awakened) ||
    /^([1-9]\d*)\//.test(v.cairnShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.cairnTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('sr.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('sr.tab.eclipse', 28, 0, 30, cutSmall(w.eclipseTab, 26), false, () => v.onEclipseMode()),
    smallPill('sr.tab.halcyon', 60, 0, 30, cutSmall(w.halcyonTab, 26), false, () => v.onHalcyonMode()),
    smallPill('sr.tab.solarium', 92, 0, 32, cutSmall(w.solariumTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Cairn Filter Chips (18 + 2 + 40 + 2 + 28 = 90) + right-aligned short tally
  const shortTxt = cutSmall(v.cairnShortTally, 34);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('sr.cf.all', 0, 13, 18, w.cairnFilters.all, v.cairnFilter === 'all', 'root.2', () => v.onCairnFilter('all')),
    filterChip('sr.cf.awakened', 20, 13, 40, w.cairnFilters.awakened, v.cairnFilter === 'awakened', 'growth.dk', () => v.onCairnFilter('awakened')),
    filterChip('sr.cf.quiet', 62, 13, 28, w.cairnFilters.quiet, v.cairnFilter === 'quiet', 'ember.dk', () => v.onCairnFilter('quiet')),
    {
      id: 'sr.left.tally',
      x: 92,
      y: 14,
      w: 34,
      h: 8,
      read: { text: `${w.leftTitle} ${v.cairnTally}` },
      paint: (g) => {
        g.text(shortTxt, 34 - shortW, 1, anyAwakened ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Cairn Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!cairns.length) {
    left.push(emptyCard('sr.cr.empty', w.emptyCairn));
    return left;
  }

  cairns.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Cairn Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 40);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Ridge Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const ridgeRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const ridgeMaxW = Math.max(20, ridgeRightLimit - 14 - 2);
    const ridgeAuraRaw = card.auraText ? `${card.ridgeLabel} ${card.auraText}` : card.ridgeLabel;
    const ridgeTxt = cutSmall(ridgeAuraRaw, ridgeMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `sr.cr.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${ridgeAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectCairn(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(REALM_CAIRN_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Cairn Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.awakened ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.awakened ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Ridge + Aura Radius + Focused/Select Action
        g.text(ridgeTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Elemental Comet-Fall Art cards. */
export function solariumRightPage(v: SolariumSpreadView): Node[] {
  const w = v.words;
  const comets = v.comets.slice(0, 4);
  const anyMastered =
    comets.some((cm) => cm.mastered) ||
    /^([1-9]\d*)\//.test(v.cometTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.cometTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'sr.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.cometTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('sr.ef.all', 0, 13, 20, w.cometFilters.all, v.cometFilter === 'all', 'root.2', () => v.onCometFilter('all')),
    filterChip('sr.ef.solar', 21, 13, 26, w.cometFilters.solar, v.cometFilter === 'solar', 'ember.dk', () => v.onCometFilter('solar')),
    filterChip('sr.ef.frost', 48, 13, 26, w.cometFilters.frost, v.cometFilter === 'frost', 'cyan.dk', () => v.onCometFilter('frost')),
    filterChip('sr.ef.storm', 75, 13, 27, w.cometFilters.storm, v.cometFilter === 'storm', 'arm.dk', () => v.onCometFilter('storm')),
    filterChip('sr.ef.void', 103, 13, 23, w.cometFilters.void, v.cometFilter === 'void', 'violet.dk', () => v.onCometFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Comet Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!comets.length) {
    right.push(emptyCard('sr.cm.empty', w.emptyComet));
    return right;
  }

  comets.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Comet Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Impact Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Drop Tag Badge
    const tagTxt = cutSmall(card.dropTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const impactMaxW = Math.max(20, tagPillX - 5 - 2);
    const impactTxt = cutSmall(card.impactSummary, impactMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `sr.cm.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.impactSummary} ${card.dropTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectComet(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(COMET_FALL_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Comet Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Impact Summary + Drop Tag Badge
        g.text(impactTxt, 5, 11, accentTextCol, false, SMALL);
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

/** Build the left and right page nodes (each 126 x 148) for the Realm Way-Cairns & Elemental Comet-Fall Arts spread. */
export function solariumPages(v: SolariumSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: solariumLeftPage(v),
    right: solariumRightPage(v),
  };
}
