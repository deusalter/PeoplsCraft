// Interactive Sanctuary Relay-Beacons & Elemental Prismatic-Beam Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_BEACON_KEYS = [
  'solar_helios_beacon',
  'glacial_prism_beacon',
  'tempest_spire_beacon',
  'nightlord_umbral_beacon',
] as const;
export type SanctuaryBeaconKey = (typeof SANCTUARY_BEACON_KEYS)[number];

export const BEACON_FILTER_KEYS = ['all', 'lit', 'unlit'] as const;
export type BeaconFilterKey = (typeof BEACON_FILTER_KEYS)[number];

export const PRISMATIC_BEAM_KEYS = [
  'solar_radiant_ray',
  'glacial_refracted_ray',
  'tempest_rail_arc',
  'nightlord_void_lance',
] as const;
export type PrismaticBeamKey = (typeof PRISMATIC_BEAM_KEYS)[number];

export const BEAM_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type BeamFilterKey = (typeof BEAM_FILTER_KEYS)[number];

export interface PrismariumBeaconCardView {
  readonly id: SanctuaryBeaconKey;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly lit: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface PrismariumBeamCardView {
  readonly id: PrismaticBeamKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly rangeM: number;
  readonly rangeText: string;
  readonly beamTag: string;
  readonly castSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface PrismariumSpreadWords {
  readonly atlasTab: string;
  readonly meridianTab: string;
  readonly astrolabeTab: string;
  readonly prismariumTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly beaconFilters: Readonly<Record<BeaconFilterKey, string>>;
  readonly beamFilters: Readonly<Record<BeamFilterKey, string>>;
  readonly emptyBeacon: string;
  readonly emptyBeam: string;
}

export interface PrismariumSpreadView {
  readonly beaconFilter: BeaconFilterKey;
  readonly beacons: readonly PrismariumBeaconCardView[];
  readonly beaconShortTally: string;
  readonly beaconTally: string;
  readonly selectedBeaconId: SanctuaryBeaconKey | null;
  readonly beamFilter: BeamFilterKey;
  readonly beams: readonly PrismariumBeamCardView[];
  readonly beamTally: string;
  readonly selectedBeamId: PrismaticBeamKey | null;
  readonly words: PrismariumSpreadWords;
  onAtlasMode(): void;
  onMeridianMode(): void;
  onAstrolabeMode(): void;
  onBeaconFilter(f: BeaconFilterKey): void;
  onSelectBeacon(id: SanctuaryBeaconKey): void;
  onBeamFilter(el: BeamFilterKey): void;
  onSelectBeam(id: PrismaticBeamKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
export const BEACON_EMBLEMS: Readonly<Record<SanctuaryBeaconKey, PixelMap>> = {
  solar_helios_beacon: pixmap({
    rows: [
      '..ywy..',
      'y.owo.y',
      '.oOwOo.',
      '..gOg..',
      '..gTg..',
      '.dTTTd.',
      'ddTTTdd',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', T: 'timber.face', d: 'timber.dk' },
  }, 'pm.ico.helios_beacon'),
  glacial_prism_beacon: pixmap({
    rows: [
      '...w...',
      '..hwh..',
      '.cChCc.',
      'cCwwwCc',
      '.cChCc.',
      '..sCs..',
      '.ddSdd.',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', S: 'stone.face', d: 'stone.dk' },
  }, 'pm.ico.prism_beacon'),
  tempest_spire_beacon: pixmap({
    rows: [
      '...w...',
      '..yby..',
      '.bB.Bb.',
      'yBbbbBy',
      '.dB.Bd.',
      '..TBT..',
      '.uTTTu.',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', T: 'timber.face', u: 'timber.dk' },
  }, 'pm.ico.spire_beacon'),
  nightlord_umbral_beacon: pixmap({
    rows: [
      '...r...',
      '..pvp..',
      '.pV.Vp.',
      '.pvwvp.',
      '.pV.Vp.',
      '.pVkVp.',
      'kkpppkk',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'pm.ico.umbral_beacon'),
};

export const BEAM_EMBLEMS: Readonly<Record<PrismaticBeamKey, PixelMap>> = {
  solar_radiant_ray: pixmap({
    rows: [
      '....ywy',
      '...owOy',
      '..owOo.',
      '.owOo..',
      'ywoO...',
      'wOy....',
      'yy.....',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember' },
  }, 'pm.ico.radiant_ray'),
  glacial_refracted_ray: pixmap({
    rows: [
      '.....ch',
      '....cC.',
      '..hwh..',
      'wwCwCcc',
      '..hwh..',
      '....cC.',
      '.....ch',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi' },
  }, 'pm.ico.refracted_ray'),
  tempest_rail_arc: pixmap({
    rows: [
      '..y...y',
      '.bB..bB',
      'dBbbBbd',
      'wwwwwww',
      'dBbbBbd',
      '.bB..bB',
      'y...y..',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'pm.ico.rail_arc'),
  nightlord_void_lance: pixmap({
    rows: [
      '...r...',
      '..vVv..',
      'rvVkVvr',
      'Vkkwkkw',
      'rvVkVvr',
      '..vVv..',
      '...r...',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'pm.ico.void_lance'),
};

export const PRISMARIUM_EMBLEMS: Readonly<Record<SanctuaryBeaconKey | PrismaticBeamKey, PixelMap>> = {
  ...BEACON_EMBLEMS,
  ...BEAM_EMBLEMS,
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Relay-Beacons). */
export function prismariumFocusId(v: PrismariumSpreadView): string {
  const beacons = v.beacons.slice(0, 4);
  if (v.selectedBeaconId && beacons.some((bc) => bc.id === v.selectedBeaconId)) {
    return `jr.prismarium.bc.${v.selectedBeaconId}`;
  }
  if (beacons.length > 0) return `jr.prismarium.bc.${beacons[0].id}`;
  return `jr.prismarium.bf.${v.beaconFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Elemental Prismatic-Beam Arts). */
export function prismariumRightFocusId(v: PrismariumSpreadView): string {
  const beams = v.beams.slice(0, 4);
  if (v.selectedBeamId && beams.some((bm) => bm.id === v.selectedBeamId)) {
    return `jr.prismarium.bm.${v.selectedBeamId}`;
  }
  if (beams.length > 0) return `jr.prismarium.bm.${beams[0].id}`;
  return `jr.prismarium.ef.${v.beamFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, beacon filters, and Sanctuary Relay-Beacon cards. */
export function prismariumLeftPage(v: PrismariumSpreadView): Node[] {
  const w = v.words;
  const beacons = v.beacons.slice(0, 4);
  const anyLit =
    beacons.some((bc) => bc.lit) ||
    /^([1-9]\d*)\//.test(v.beaconShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.beaconTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('jr.prismarium.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('jr.prismarium.meridian', 28, 0, 30, cutSmall(w.meridianTab, 26), false, () => v.onMeridianMode()),
    smallPill('jr.prismarium.astrolabe', 60, 0, 30, cutSmall(w.astrolabeTab, 26), false, () => v.onAstrolabeMode()),
    smallPill('jr.prismarium.prismarium', 92, 0, 32, cutSmall(w.prismariumTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Beacon Filter Chips (18 + 2 + 34 + 2 + 36 = 92) + right-aligned short tally
  const shortTxt = cutSmall(v.beaconShortTally, 32);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('jr.prismarium.bf.all', 0, 13, 18, w.beaconFilters.all, v.beaconFilter === 'all', 'root.2', () => v.onBeaconFilter('all')),
    filterChip('jr.prismarium.bf.lit', 20, 13, 34, w.beaconFilters.lit, v.beaconFilter === 'lit', 'growth.dk', () => v.onBeaconFilter('lit')),
    filterChip('jr.prismarium.bf.unlit', 56, 13, 36, w.beaconFilters.unlit, v.beaconFilter === 'unlit', 'ember.dk', () => v.onBeaconFilter('unlit')),
    {
      id: 'jr.prismarium.left.tally',
      x: 94,
      y: 14,
      w: 32,
      h: 8,
      read: { text: `${w.leftTitle} ${v.beaconTally}` },
      paint: (g) => {
        g.text(shortTxt, 32 - shortW, 1, anyLit ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Relay-Beacon Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!beacons.length) {
    left.push(emptyCard('jr.prismarium.bc.empty', w.emptyBeacon));
    return left;
  }

  beacons.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Beacon Name + right-aligned Status Pill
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

    // Row 3 (y = 19): Aura Summary readout aligned at x = 5 below emblem (full 118px width)
    const auraTxt = cutSmall(card.auraSummary, 118);

    left.push({
      id: `jr.prismarium.bc.${card.id}`,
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
      on: { click: () => v.onSelectBeacon(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(BEACON_EMBLEMS[card.id], 5, 3);

        // Row 1 (y = 2): Beacon Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.lit ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.lit ? 'salt' : 'ink.faded', false, SMALL);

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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Elemental Prismatic-Beam Arts cards. */
export function prismariumRightPage(v: PrismariumSpreadView): Node[] {
  const w = v.words;
  const beams = v.beams.slice(0, 4);
  const anyMastered =
    beams.some((bm) => bm.mastered) ||
    /^([1-9]\d*)\//.test(v.beamTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.beamTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'jr.prismarium.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.beamTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('jr.prismarium.ef.all', 0, 13, 20, w.beamFilters.all, v.beamFilter === 'all', 'root.2', () => v.onBeamFilter('all')),
    filterChip('jr.prismarium.ef.solar', 21, 13, 26, w.beamFilters.solar, v.beamFilter === 'solar', 'ember.dk', () => v.onBeamFilter('solar')),
    filterChip('jr.prismarium.ef.frost', 48, 13, 26, w.beamFilters.frost, v.beamFilter === 'frost', 'cyan.dk', () => v.onBeamFilter('frost')),
    filterChip('jr.prismarium.ef.storm', 75, 13, 27, w.beamFilters.storm, v.beamFilter === 'storm', 'arm.dk', () => v.onBeamFilter('storm')),
    filterChip('jr.prismarium.ef.void', 103, 13, 23, w.beamFilters.void, v.beamFilter === 'void', 'violet.dk', () => v.onBeamFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Prismatic-Beam Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!beams.length) {
    right.push(emptyCard('jr.prismarium.bm.empty', w.emptyBeam));
    return right;
  }

  beams.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Beam Name + right-aligned Range Badge
    const rangeTxt = cutSmall(card.rangeText, 30);
    const rangeW = measure(rangeTxt, SMALL);
    const rangePillW = rangeW + 4;
    const rangePillX = PW - 3 - rangePillW;
    const nameMaxW = Math.max(20, rangePillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Beam Subtitle (aligned at x = 5 below the 7x7 icon) + right-aligned Element Tag Badge
    const tagTxt = cutSmall(card.beamTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const castMaxW = Math.max(20, tagPillX - 5 - 2);
    const castTxt = cutSmall(card.castSummary, castMaxW);

    // Row 3 (y = 19): Combat Effect Summary (aligned at x = 5, 112px) + 4x4 mastery dot at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `jr.prismarium.bm.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.rangeText} ${card.castSummary} ${card.beamTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectBeam(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(BEAM_EMBLEMS[card.id], 5, 3);

        // Row 1 (y = 2): Beam Name + Range Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(rangePillX, 1, rangePillW, 7, accentTextCol);
        g.text(rangeTxt, centreX(rangeTxt, rangePillX, rangePillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Cast Summary + Element Tag Badge
        g.text(castTxt, 5, 11, accentTextCol, false, SMALL);
        g.fill(tagPillX, 10, tagPillW, 7, card.selected ? 'ember.dk' : 'clay.sh');
        g.text(tagTxt, centreX(tagTxt, tagPillX, tagPillW, SMALL), 11, card.selected ? 'salt' : 'ink', false, SMALL);

        // Row 3 (y = 19): Combat Effect Summary + 4x4 mastery dot
        g.text(effectTxt, 5, 19, 'ink.faded', false, SMALL);
        g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
      },
    });
  });

  return right;
}

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Relay-Beacons & Elemental Prismatic-Beam Arts spread. */
export function prismariumSpread(v: PrismariumSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: prismariumLeftPage(v),
    right: prismariumRightPage(v),
  };
}

/** Alias matching sibling spread builders (`astrolabePages`, `meridianPages`, etc.). */
export const prismariumPages = prismariumSpread;
