// Interactive Sanctuary Reliquary-Shrines & Elemental Glyph-Cascade Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const SANCTUARY_RELIQUARY_KEYS = [
  'solar_sun_reliquary',
  'glacial_rime_reliquary',
  'tempest_gale_reliquary',
  'nightlord_dusk_reliquary',
] as const;
export type SanctuaryReliquaryKey = (typeof SANCTUARY_RELIQUARY_KEYS)[number];

export const RELIQUARY_FILTER_KEYS = ['all', 'consecrated', 'sealed'] as const;
export type ReliquaryFilterKey = (typeof RELIQUARY_FILTER_KEYS)[number];

export const GLYPH_CASCADE_KEYS = [
  'solar_sigil_cascade',
  'glacial_frost_cascade',
  'tempest_arc_cascade',
  'nightlord_dusk_cascade',
] as const;
export type GlyphCascadeKey = (typeof GLYPH_CASCADE_KEYS)[number];

export const GLYPH_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type GlyphFilterKey = (typeof GLYPH_FILTER_KEYS)[number];

export interface ReliquariumVesselCardView {
  readonly id: SanctuaryReliquaryKey;
  readonly name: string;
  readonly siteLabel: string;
  readonly auraRadiusM: number;
  readonly auraText: string;
  readonly auraSummary: string;
  readonly consecrated: boolean;
  readonly statusLabel: string;
  readonly selected: boolean;
  readonly actionLabel: string;
  readonly accent: Colour;
}

export interface ReliquariumGlyphCardView {
  readonly id: GlyphCascadeKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly radiusM: number;
  readonly radiusText: string;
  readonly chainTag: string;
  readonly castSummary: string;
  readonly effectSummary: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface ReliquariumSpreadWords {
  readonly atlasTab: string;
  readonly astrolabeTab: string;
  readonly prismariumTab: string;
  readonly reliquariumTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly reliquaryFilters: Readonly<Record<ReliquaryFilterKey, string>>;
  readonly glyphFilters: Readonly<Record<GlyphFilterKey, string>>;
  readonly emptyReliquary: string;
  readonly emptyGlyph: string;
}

export interface ReliquariumSpreadView {
  readonly reliquaryFilter: ReliquaryFilterKey;
  readonly reliquaries: readonly ReliquariumVesselCardView[];
  readonly reliquaryShortTally: string;
  readonly reliquaryTally: string;
  readonly selectedReliquaryId: SanctuaryReliquaryKey | null;
  readonly glyphFilter: GlyphFilterKey;
  readonly glyphs: readonly ReliquariumGlyphCardView[];
  readonly glyphTally: string;
  readonly selectedGlyphId: GlyphCascadeKey | null;
  readonly words: ReliquariumSpreadWords;
  onAtlasMode(): void;
  onAstrolabeMode(): void;
  onPrismariumMode(): void;
  onReliquaryFilter(f: ReliquaryFilterKey): void;
  onSelectReliquary(id: SanctuaryReliquaryKey): void;
  onGlyphFilter(el: GlyphFilterKey): void;
  onSelectGlyph(id: GlyphCascadeKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
export const VESSEL_EMBLEMS: Readonly<Record<SanctuaryReliquaryKey, PixelMap>> = {
  solar_sun_reliquary: pixmap({
    rows: [
      '..ywy..',
      'yOowoOy',
      '.oOwOo.',
      '..gOg..',
      '...g...',
      '..gTg..',
      '.dTTTd.',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember', g: 'gilt.dk', T: 'timber.face', d: 'timber.dk' },
  }, 'rg.ico.sun_reliquary'),
  glacial_rime_reliquary: pixmap({
    rows: [
      '..hwh..',
      '...c...',
      '.cCwhc.',
      'cCwwwCc',
      'cCChCCc',
      '.sCCCs.',
      '..dSd..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi', s: 'stone.lt', S: 'stone.face', d: 'stone.dk' },
  }, 'rg.ico.rime_reliquary'),
  tempest_gale_reliquary: pixmap({
    rows: [
      'y..w..y',
      'bBbbbBb',
      '.dBwBd.',
      '.bBwbB.',
      '..dBd..',
      '.TTBTT.',
      'uTTTTTu',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk', T: 'timber.face', u: 'timber.dk' },
  }, 'rg.ico.gale_reliquary'),
  nightlord_dusk_reliquary: pixmap({
    rows: [
      '..rwr..',
      '.pvvvp.',
      'pVkvkVp',
      'pVkwkVp',
      'pVkvkVp',
      '.ppVpp.',
      'k.kkk.k',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0', p: 'stone.pit' },
  }, 'rg.ico.dusk_reliquary'),
};

export const GLYPH_EMBLEMS: Readonly<Record<GlyphCascadeKey, PixelMap>> = {
  solar_sigil_cascade: pixmap({
    rows: [
      'y..w..y',
      '..owo..',
      '.oO.Oo.',
      'wo.w.ow',
      '.oO.Oo.',
      '..owo..',
      'y..w..y',
    ],
    key: { w: 'salt', y: 'ember.hi', o: 'ember.lt', O: 'ember' },
  }, 'rg.ico.solar_cascade'),
  glacial_frost_cascade: pixmap({
    rows: [
      '..cwc..',
      '.hC.Ch.',
      'cC.w.Cc',
      'w.cwc.w',
      'cC.w.Cc',
      '.hC.Ch.',
      '..cwc..',
    ],
    key: { w: 'salt', c: 'cyan.lt', C: 'cyan.dk', h: 'stone.hi' },
  }, 'rg.ico.frost_cascade'),
  tempest_arc_cascade: pixmap({
    rows: [
      '...ywy.',
      '..bBw..',
      '.bBw.y.',
      'dBwwwBd',
      '.y.wBb.',
      '..wBb..',
      '.ywy...',
    ],
    key: { w: 'salt', y: 'ember.hi', b: 'arm.lt', B: 'arm', d: 'arm.dk' },
  }, 'rg.ico.storm_cascade'),
  nightlord_dusk_cascade: pixmap({
    rows: [
      '..rvr..',
      '.vVkkv.',
      'rVk.wVr',
      'vkk.kVv',
      'rVk.wVr',
      '.vVkkv.',
      '..rvr..',
    ],
    key: { w: 'salt', r: 'rose.lt', v: 'violet.lt', V: 'violet.dk', k: 'root.0' },
  }, 'rg.ico.void_cascade'),
};

export const RELIQUARIUM_EMBLEMS: Readonly<Record<SanctuaryReliquaryKey | GlyphCascadeKey, PixelMap>> = {
  ...VESSEL_EMBLEMS,
  ...GLYPH_EMBLEMS,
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

/** Resolve the primary focusable node ID on the left page (Sanctuary Reliquary-Vessels). */
export function reliquariumFocusId(v: ReliquariumSpreadView): string {
  const reliquaries = v.reliquaries.slice(0, 4);
  if (v.selectedReliquaryId && reliquaries.some((rq) => rq.id === v.selectedReliquaryId)) {
    return `jr.reliquarium.rq.${v.selectedReliquaryId}`;
  }
  if (reliquaries.length > 0) return `jr.reliquarium.rq.${reliquaries[0].id}`;
  return `jr.reliquarium.rf.${v.reliquaryFilter}`;
}

/** Resolve the primary focusable node ID on the right page (Elemental Glyph-Cascade Arts). */
export function reliquariumRightFocusId(v: ReliquariumSpreadView): string {
  const glyphs = v.glyphs.slice(0, 4);
  if (v.selectedGlyphId && glyphs.some((gl) => gl.id === v.selectedGlyphId)) {
    return `jr.reliquarium.gl.${v.selectedGlyphId}`;
  }
  if (glyphs.length > 0) return `jr.reliquarium.gl.${glyphs[0].id}`;
  return `jr.reliquarium.ef.${v.glyphFilter}`;
}

/** Build the left page nodes (126 x 148): Mode pills, reliquary filters, and Sanctuary Reliquary-Vessel cards. */
export function reliquariumLeftPage(v: ReliquariumSpreadView): Node[] {
  const w = v.words;
  const reliquaries = v.reliquaries.slice(0, 4);
  const anyConsecrated =
    reliquaries.some((rq) => rq.consecrated) ||
    /^([1-9]\d*)\//.test(v.reliquaryShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.reliquaryTally.trim());

  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 30 + 2 + 30 + 2 + 32 = 124 <= 126)
  const left: Node[] = [
    smallPill('jr.reliquarium.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('jr.reliquarium.astrolabe', 28, 0, 30, cutSmall(w.astrolabeTab, 26), false, () => v.onAstrolabeMode()),
    smallPill('jr.reliquarium.prismarium', 60, 0, 30, cutSmall(w.prismariumTab, 26), false, () => v.onPrismariumMode()),
    smallPill('jr.reliquarium.reliquarium', 92, 0, 32, cutSmall(w.reliquariumTab, 28), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Reliquary Filter Chips (18 + 2 + 34 + 2 + 36 = 92) + right-aligned short tally
  const shortTxt = cutSmall(v.reliquaryShortTally, 32);
  const shortW = measure(shortTxt, SMALL);
  left.push(
    filterChip('jr.reliquarium.rf.all', 0, 13, 18, w.reliquaryFilters.all, v.reliquaryFilter === 'all', 'root.2', () => v.onReliquaryFilter('all')),
    filterChip('jr.reliquarium.rf.consecrated', 20, 13, 34, w.reliquaryFilters.consecrated, v.reliquaryFilter === 'consecrated', 'growth.dk', () => v.onReliquaryFilter('consecrated')),
    filterChip('jr.reliquarium.rf.sealed', 56, 13, 36, w.reliquaryFilters.sealed, v.reliquaryFilter === 'sealed', 'ember.dk', () => v.onReliquaryFilter('sealed')),
    {
      id: 'jr.reliquarium.left.tally',
      x: 94,
      y: 14,
      w: 32,
      h: 8,
      read: { text: `${w.leftTitle} ${v.reliquaryTally}` },
      paint: (g) => {
        g.text(shortTxt, 32 - shortW, 1, anyConsecrated ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Reliquary-Vessel Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!reliquaries.length) {
    left.push(emptyCard('jr.reliquarium.rq.empty', w.emptyReliquary));
    return left;
  }

  reliquaries.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Vessel Name + right-aligned Status Pill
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
      id: `jr.reliquarium.rq.${card.id}`,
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
      on: { click: () => v.onSelectReliquary(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(VESSEL_EMBLEMS[card.id], 5, 3);

        // Row 1 (y = 2): Vessel Name + Status Pill
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(statusPillX, 1, statusPillW, 7, card.consecrated ? 'growth.dk' : 'clay.sh');
        g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.consecrated ? 'salt' : 'ink.faded', false, SMALL);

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

/** Build the right page nodes (126 x 148): Heading, elemental filters, and Elemental Glyph-Cascade Arts cards. */
export function reliquariumRightPage(v: ReliquariumSpreadView): Node[] {
  const w = v.words;
  const glyphs = v.glyphs.slice(0, 4);
  const anyMastered =
    glyphs.some((gl) => gl.mastered) ||
    /^([1-9]\d*)\//.test(v.glyphTally.trim());

  // y = 0..11: Page heading (x=0, w=70) + right-aligned mastery tally (x=72, y=2, w=54, h=9)
  const tallyTxt = cutSmall(v.glyphTally, 54);
  const tallyW = measure(tallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'jr.reliquarium.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.glyphTally },
      paint: (g) => {
        g.text(tallyTxt, 54 - tallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('jr.reliquarium.ef.all', 0, 13, 20, w.glyphFilters.all, v.glyphFilter === 'all', 'root.2', () => v.onGlyphFilter('all')),
    filterChip('jr.reliquarium.ef.solar', 21, 13, 26, w.glyphFilters.solar, v.glyphFilter === 'solar', 'ember.dk', () => v.onGlyphFilter('solar')),
    filterChip('jr.reliquarium.ef.frost', 48, 13, 26, w.glyphFilters.frost, v.glyphFilter === 'frost', 'cyan.dk', () => v.onGlyphFilter('frost')),
    filterChip('jr.reliquarium.ef.storm', 75, 13, 27, w.glyphFilters.storm, v.glyphFilter === 'storm', 'arm.dk', () => v.onGlyphFilter('storm')),
    filterChip('jr.reliquarium.ef.void', 103, 13, 23, w.glyphFilters.void, v.glyphFilter === 'void', 'violet.dk', () => v.onGlyphFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Glyph-Cascade Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!glyphs.length) {
    right.push(emptyCard('jr.reliquarium.gl.empty', w.emptyGlyph));
    return right;
  }

  glyphs.forEach((card, i) => {
    const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
    const accentTextCol = darkAccent(card.accent);

    // Row 1 (y = 2): Glyph Name + right-aligned Radius Badge
    const radiusTxt = cutSmall(card.radiusText, 30);
    const radiusW = measure(radiusTxt, SMALL);
    const radiusPillW = radiusW + 4;
    const radiusPillX = PW - 3 - radiusPillW;
    const nameMaxW = Math.max(20, radiusPillX - 14 - 3);
    const nameTxt = cutSmall(card.name, nameMaxW);

    // Row 2 (y = 11): Cast Subtitle (aligned at x = 5 below the 7x7 icon) + right-aligned Chain Tag Badge
    const tagTxt = cutSmall(card.chainTag, 48);
    const tagW = measure(tagTxt, SMALL);
    const tagPillW = tagW + 4;
    const tagPillX = PW - 3 - tagPillW;
    const castMaxW = Math.max(20, tagPillX - 5 - 2);
    const castTxt = cutSmall(card.castSummary, castMaxW);

    // Row 3 (y = 19): Combat Effect Summary (aligned at x = 5, 112px) + 4x4 mastery dot at (119, 20)
    const effectTxt = cutSmall(card.effectSummary, 112);

    right.push({
      id: `jr.reliquarium.gl.${card.id}`,
      x: 0,
      y: cy,
      w: PW,
      h: CARD_H,
      takes: true,
      focus: true,
      read: {
        label: `${card.name} ${card.radiusText} ${card.castSummary} ${card.chainTag} ${card.effectSummary}`,
        on: card.selected,
      },
      on: { click: () => v.onSelectGlyph(card.id) },
      paint: (g, live) => {
        const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
        const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
        g.fill(0, 0, PW, CARD_H, border);
        g.fill(1, 1, PW - 2, CARD_H - 2, fill);
        g.fill(1, 1, 2, CARD_H - 2, card.accent);
        g.map(GLYPH_EMBLEMS[card.id], 5, 3);

        // Row 1 (y = 2): Glyph Name + Radius Badge
        g.text(nameTxt, 14, 2, 'ink', false, SMALL);
        g.fill(radiusPillX, 1, radiusPillW, 7, accentTextCol);
        g.text(radiusTxt, centreX(radiusTxt, radiusPillX, radiusPillW, SMALL), 2, 'salt', false, SMALL);

        // Row 2 (y = 11): Cast Subtitle + Chain Tag Badge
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

/** Build the left and right page nodes (each 126 x 148) for the Sanctuary Reliquary-Shrines & Elemental Glyph-Cascade Arts spread. */
export function reliquariumSpread(v: ReliquariumSpreadView): { left: Node[]; right: Node[] } {
  return {
    left: reliquariumLeftPage(v),
    right: reliquariumRightPage(v),
  };
}

/** Alias matching sibling spread builders (`prismariumPages`, `astrolabePages`, `meridianPages`, etc.). */
export const reliquariumPages = reliquariumSpread;
