// Interactive Sanctuary Memorial Archways & Starfall Volley Combat Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_ARCHWAY_KEYS = [
  'solar_triumph_archway',
  'glacial_vault_archway',
  'tempest_gale_archway',
  'nightlord_omen_archway',
] as const;
export type SanctuaryArchwayKey = (typeof SANCTUARY_ARCHWAY_KEYS)[number];

export const ARCHWAY_FILTER_KEYS = ['all', 'consecrated', 'dormant'] as const;
export type ArchwayFilterKey = (typeof ARCHWAY_FILTER_KEYS)[number];

export const STARFALL_VOLLEY_KEYS = [
  'solar_lance_rain',
  'glacial_icicle_hail',
  'tempest_bolt_barrage',
  'nightlord_comet_verdict',
] as const;
export type StarfallVolleyKey = (typeof STARFALL_VOLLEY_KEYS)[number];

export const VOLLEY_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type VolleyFilterKey = (typeof VOLLEY_FILTER_KEYS)[number];

export interface SanctuaryArchwayCardView {
  readonly id: SanctuaryArchwayKey;
  readonly name: string;
  readonly pathLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly consecrated: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface StarfallVolleyCardView {
  readonly id: StarfallVolleyKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly volleyTag: string;
  readonly salvoSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface BeaconWords {
  readonly atlasTab: string;
  readonly vesperTab: string;
  readonly aegisTab: string;
  readonly beaconTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly archwayFilters: Readonly<Record<ArchwayFilterKey, string>>;
  readonly volleyFilters: Readonly<Record<VolleyFilterKey, string>>;
  readonly emptyArchway: string;
  readonly emptyVolley: string;
}

export interface BeaconSpreadView {
  readonly archwayFilter: ArchwayFilterKey;
  readonly archways: readonly SanctuaryArchwayCardView[];
  readonly archwayShortTally: string;
  readonly archwayTally: string;
  readonly selectedArchwayId: SanctuaryArchwayKey | null;
  readonly volleyFilter: VolleyFilterKey;
  readonly volleys: readonly StarfallVolleyCardView[];
  readonly volleyTally: string;
  readonly selectedVolleyId: StarfallVolleyKey | null;
  readonly words: BeaconWords;
  onAtlasMode(): void;
  onVesperMode(): void;
  onAegisMode(): void;
  onArchwayFilter(f: ArchwayFilterKey): void;
  onSelectArchway(id: SanctuaryArchwayKey): void;
  onVolleyFilter(el: VolleyFilterKey): void;
  onSelectVolley(id: StarfallVolleyKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const SANCTUARY_ARCHWAY_ICONS: Readonly<Record<SanctuaryArchwayKey, PixelMap>> = {
  solar_triumph_archway: pixmap({
    rows: [
      '..ywy..',
      '.gLWLg.',
      'gLywyLg',
      'gL...Lg',
      'gL...Lg',
      'gL...Lg',
      'dd...dd',
    ],
    key: { w: 'salt', W: 'ember.lt', y: 'ember.hi', L: 'clay.lt', g: 'gilt.dk', d: 'ember.dk' },
  }, 'bc.ico.triumph'),
  glacial_vault_archway: pixmap({
    rows: [
      '...w...',
      '..cwc..',
      '.hC.Ch.',
      'hC...Ch',
      'hs...sh',
      'sd...ds',
      'dd...dd',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', d: 'stone.dk' },
  }, 'bc.ico.vault'),
  tempest_gale_archway: pixmap({
    rows: [
      'b..w..b',
      '.tbBbt.',
      'tT.y.Tt',
      'uT...Tu',
      '.u...u.',
      '.t...t.',
      'dd...dd',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', t: 'timber.lt', T: 'timber.face', u: 'timber.dk' },
  }, 'bc.ico.gale'),
  nightlord_omen_archway: pixmap({
    rows: [
      '...r...',
      '..vpv..',
      '.pvwvp.',
      'pV.k.Vp',
      'pk...kp',
      'pV...Vp',
      'pp...pp',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'bc.ico.dusk'),
};

const STARFALL_VOLLEY_ICONS: Readonly<Record<StarfallVolleyKey, PixelMap>> = {
  solar_lance_rain: pixmap({
    rows: [
      '..y..y.',
      '.o..o..',
      'w..O..y',
      '..w..o.',
      '.g..O..',
      '...w...',
      '..g....',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk' },
  }, 'bc.ico.lance_rain'),
  glacial_icicle_hail: pixmap({
    rows: [
      '.c...c.',
      '.wc.cw.',
      '.cC.Cc.',
      '..b.b..',
      '...w...',
      '..cCc..',
      '...b...',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', b: 'arm.lt' },
  }, 'bc.ico.icicle_hail'),
  tempest_bolt_barrage: pixmap({
    rows: [
      '.y...y.',
      'bB..bB.',
      '.wB..wB',
      '..y..y.',
      '.bB.bB.',
      '.w..w..',
      'd..d...',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'bc.ico.bolt_barrage'),
  nightlord_comet_verdict: pixmap({
    rows: [
      '.....v.',
      '....vr.',
      '...vVr.',
      '..vVw..',
      '.rkwkp.',
      '.pVVp..',
      '..pp...',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'bc.ico.comet_verdict'),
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Memorial Archways). */
export function beaconFocusId(v: BeaconSpreadView): string {
  const archways = v.archways.slice(0, 4);
  if (v.selectedArchwayId && archways.some((ar) => ar.id === v.selectedArchwayId)) {
    return `bc.ar.${v.selectedArchwayId}`;
  }
  if (archways.length > 0) return `bc.ar.${archways[0].id}`;
  return `bc.af.${v.archwayFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Starfall Volley Combat Arts). */
export function beaconRightFocusId(v: BeaconSpreadView): string {
  const volleys = v.volleys.slice(0, 4);
  if (v.selectedVolleyId && volleys.some((vl) => vl.id === v.selectedVolleyId)) {
    return `bc.vl.${v.selectedVolleyId}`;
  }
  if (volleys.length > 0) return `bc.vl.${volleys[0].id}`;
  return `bc.ef.${v.volleyFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, archway filters, and Sanctuary Memorial Archway cards. */
export function beaconLeftPage(v: BeaconSpreadView): Node[] {
  const w = v.words;
  const archways = v.archways.slice(0, 4);
  const anyConsecrated =
    archways.some((ar) => ar.consecrated) ||
    /^([1-9]\d*)\//.test(v.archwayShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.archwayTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('bc.tab.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('bc.tab.vesper', 28, 0, 30, cutSmall(w.vesperTab, 26), false, () => v.onVesperMode()),
    smallPill('bc.tab.aegis', 60, 0, 30, cutSmall(w.aegisTab, 26), false, () => v.onAegisMode()),
    smallPill('bc.tab.beacon', 92, 0, 32, cutSmall(w.beaconTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Archway Filter Chips (18 + 2 + 32 + 2 + 36 = 90) + right-aligned short tally
  const shortTxt = cutSmall(v.archwayShortTally, 34);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('bc.af.all', 0, 13, 18, w.archwayFilters.all, v.archwayFilter === 'all', 'root.2', () => v.onArchwayFilter('all')),
    filterChip('bc.af.consecrated', 20, 13, 32, w.archwayFilters.consecrated, v.archwayFilter === 'consecrated', 'growth.dk', () => v.onArchwayFilter('consecrated')),
    filterChip('bc.af.dormant', 54, 13, 36, w.archwayFilters.dormant, v.archwayFilter === 'dormant', 'ember.dk', () => v.onArchwayFilter('dormant')),
    {
      id: 'bc.left.tally',
      x: 92,
      y: 14,
      w: 34,
      h: 8,
      read: { text: `${w.leftTitle} ${v.archwayTally}` },
      paint: (g) => {
        g.text(shortTxt, 34 - shortW, 1, anyConsecrated ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Archway Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!archways.length) {
    left.push(emptyCard('bc.ar.empty', w.emptyArchway));
    return left;
  }

  archways.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Archway Name + right-aligned Status Pill
    const statusTxt = cutSmall(card.statusLabel, 38);
    const statusW = measure(statusTxt, SMALL);
    const statusPillW = statusW + 4;
    const statusPillX = PW - 3 - statusPillW;
    const nameMaxW = Math.max(20, statusPillX - 14 - 2);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Path Label + Aura Radius + right-aligned Action (Focused / Select)
    const selTxt = cutSmall(card.actionLabel, 38);
    const selW = measure(selTxt, SMALL);
    const selPillW = selW + 4;
    const selPillX = PW - 3 - selPillW;
    const pathRightLimit = card.selected ? selPillX : PW - 3 - selW;
    const pathMaxW = Math.max(20, pathRightLimit - 14 - 2);
    const pathAuraRaw = card.auraText ? `${card.pathLabel} ${card.auraText}` : card.pathLabel;
    const pathTxt = cutSmall(pathAuraRaw, pathMaxW);

    // Row 3 (y = 19): Aura Summary readout (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `bc.ar.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.statusLabel} ${pathAuraRaw} ${card.auraSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectArchway(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(SANCTUARY_ARCHWAY_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Archway Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.consecrated ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.consecrated ? 'salt' : 'ink.faded', false, SMALL);

        // Row 2 (y = 11): Path + Aura Radius + Focused/Select Action
        g.text(pathTxt, 14, 11, accentTextCol, false, SMALL);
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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Starfall Volley Combat Art cards. */
export function beaconRightPage(v: BeaconSpreadView): Node[] {
  const w = v.words;
  const volleys = v.volleys.slice(0, 4);
  const anyMastered =
    volleys.some((vl) => vl.mastered) ||
    /^([1-9]\d*)\//.test(v.volleyTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.volleyTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'bc.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.volleyTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('bc.ef.all', 0, 13, 20, w.volleyFilters.all, v.volleyFilter === 'all', 'root.2', () => v.onVolleyFilter('all')),
    filterChip('bc.ef.solar', 21, 13, 26, w.volleyFilters.solar, v.volleyFilter === 'solar', 'ember.dk', () => v.onVolleyFilter('solar')),
    filterChip('bc.ef.frost', 48, 13, 26, w.volleyFilters.frost, v.volleyFilter === 'frost', 'cyan.dk', () => v.onVolleyFilter('frost')),
    filterChip('bc.ef.storm', 75, 13, 27, w.volleyFilters.storm, v.volleyFilter === 'storm', 'arm.dk', () => v.onVolleyFilter('storm')),
    filterChip('bc.ef.void', 103, 13, 23, w.volleyFilters.void, v.volleyFilter === 'void', 'violet.dk', () => v.onVolleyFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Volley Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!volleys.length) {
    right.push(emptyCard('bc.vl.empty', w.emptyVolley));
    return right;
  }

  volleys.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Volley Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Salvo Summary (aligned at x = 5 below the 7x7 icon) + right-aligned Volley Tag Badge
    const tagTxt = cutSmall(card.volleyTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const salvoMaxW = Math.max(20, tagPillX - 5 - 2);
    const salvoTxt = cutSmall(card.salvoSummary, salvoMaxW);

    // Row 3 (y = 19): Effect Summary (112px) + 4x4 mastery pip at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `bc.vl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.salvoSummary} ${card.volleyTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectVolley(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(STARFALL_VOLLEY_ICONS[card.id], 5, 3);

        // Row 1 (y = 2): Volley Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Salvo Summary + Volley Tag Badge
        g.text(salvoTxt, 5, 11, accentTextCol, false, SMALL);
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

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Memorial Archways & Starfall Volley Combat Arts spread. */
export function beaconPages(v: BeaconSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: beaconLeftPage(v),
    right: beaconRightPage(v),
  };
}
