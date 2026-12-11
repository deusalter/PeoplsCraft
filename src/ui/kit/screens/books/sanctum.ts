// Interactive Rest Camps & Orbital Judgment Arts spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading } from '../../parts/book';
import { type PixelMap, pixmap } from '../../pixmap';
import { smallPill } from './recipes';

export const CAMP_SHRINE_KEYS = [
  'hearth_bonfire_shrine',
  'frost_lantern_camp',
  'sky_windchime_perch',
  'eclipse_remembrance_altar',
] as const;
export type CampShrineKey = (typeof CAMP_SHRINE_KEYS)[number];

export const CAMP_FILTER_KEYS = ['all', 'kindled', 'unkindled'] as const;
export type CampFilterKey = (typeof CAMP_FILTER_KEYS)[number];

export const ORBITAL_ART_KEYS = [
  'solar_judgment_pillar',
  'glacial_lance_barrage',
  'tempest_sky_smite',
  'nightlord_eclipse_beam',
] as const;
export type OrbitalArtKey = (typeof ORBITAL_ART_KEYS)[number];

export const ORBITAL_FILTER_KEYS = ['all', 'solar', 'frost', 'storm', 'void'] as const;
export type OrbitalFilterKey = (typeof ORBITAL_FILTER_KEYS)[number];

export interface CampCardView {
  readonly id: CampShrineKey;
  readonly name: string;
  readonly biomeZone: string;
  readonly boonSummary: string;
  readonly kindled: boolean;
  readonly statusLabel: string;
  readonly tracked: boolean;
  readonly trackLabel: string;
  readonly accent: Colour;
}

export interface OrbitalArtCardView {
  readonly id: OrbitalArtKey;
  readonly element: 'solar' | 'frost' | 'storm' | 'void';
  readonly name: string;
  readonly patternSummary: string;
  readonly dodgeCue: string;
  readonly anticipationText: string;
  readonly source: 'hero' | 'boss';
  readonly sourceLabel: string;
  readonly mastered: boolean;
  readonly selected: boolean;
  readonly accent: Colour;
}

export interface SanctumWords {
  readonly atlasTab: string;
  readonly expeditionsTab: string;
  readonly vaultsTab: string;
  readonly sanctumTab: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
  readonly campFilters: Readonly<Record<CampFilterKey, string>>;
  readonly artFilters: Readonly<Record<OrbitalFilterKey, string>>;
  readonly emptyCamp: string;
  readonly emptyArt: string;
}

export interface SanctumSpreadView {
  readonly campFilter: CampFilterKey;
  readonly camps: readonly CampCardView[];
  readonly campShortTally: string;
  readonly campTally: string;
  readonly trackedCampId: CampShrineKey | null;
  readonly artFilter: OrbitalFilterKey;
  readonly arts: readonly OrbitalArtCardView[];
  readonly artTally: string;
  readonly selectedArtId: OrbitalArtKey | null;
  readonly words: SanctumWords;
  onAtlasMode(): void;
  onExpeditionsMode(): void;
  onVaultsMode(): void;
  onCampFilter(f: CampFilterKey): void;
  onTrackCamp(id: CampShrineKey): void;
  onArtFilter(el: OrbitalFilterKey): void;
  onSelectArt(id: OrbitalArtKey): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const CARD_TOP = 26;
const CARD_STEP = 30;
const CARD_H = 28;
const EMPTY_CARD_Y = 46;
const EMPTY_CARD_H = 28;

// 8 crisp 7x7 pixel-art mini-emblems using only the 49 named palette tones (zero emoji, zero tofu).
const CAMP_ICONS: Readonly<Record<CampShrineKey, PixelMap>> = {
  hearth_bonfire_shrine: pixmap({
    rows: [
      '...h...',
      '..hlh..',
      '.hlllh.',
      '.dlhld.',
      '..ddd..',
      '.ttttt.',
      'tt...tt',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', t: 'timber.dk' },
  }, 'sn.ico.bonfire'),
  frost_lantern_camp: pixmap({
    rows: [
      '..rrr..',
      '.rdwdr.',
      '.rcwcr.',
      '.rcwcr.',
      '.rdcdr.',
      '..rrr..',
      '...r...',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt', r: 'root.2' },
  }, 'sn.ico.lamp'),
  sky_windchime_perch: pixmap({
    rows: [
      'ttttttt',
      '.t.h.t.',
      '.g.l.g.',
      '.l.h.l.',
      '.g.l.g.',
      '...g...',
      '..l.l..',
    ],
    key: { l: 'growth.lt', g: 'growth.dk', h: 'ember.hi', t: 'timber.sh' },
  }, 'sn.ico.chime'),
  eclipse_remembrance_altar: pixmap({
    rows: [
      '..rvr..',
      '.dkkkd.',
      'rkkkkkr',
      'vkkkkkv',
      'dkkkkkd',
      '.vkkkv.',
      '..drd..',
    ],
    key: { v: 'violet.lt', d: 'violet.dk', r: 'rose.lt', k: 'root.0' },
  }, 'sn.ico.eclipse'),
};

const ART_ICONS: Readonly<Record<OrbitalArtKey, PixelMap>> = {
  solar_judgment_pillar: pixmap({
    rows: [
      '..lwl..',
      '..hwl..',
      '.dhwhd.',
      '..hwl..',
      '.dlwld.',
      'd.lwl.d',
      'dhlwlhd',
    ],
    key: { h: 'ember.hi', l: 'ember.lt', d: 'ember.dk', w: 'salt' },
  }, 'sn.ico.solar'),
  glacial_lance_barrage: pixmap({
    rows: [
      '...w...',
      '.c.c.c.',
      '..cwc..',
      'wcwwwcw',
      '..cwc..',
      '.d.c.d.',
      '...d...',
    ],
    key: { c: 'cyan.lt', d: 'cyan.dk', w: 'salt' },
  }, 'sn.ico.frost'),
  tempest_sky_smite: pixmap({
    rows: [
      '...hd..',
      '..bhd..',
      '.bhb...',
      'dhhhb..',
      '...bhd.',
      '..bhd..',
      '.bd....',
    ],
    key: { b: 'arm.lt', d: 'arm.dk', h: 'ember.hi' },
  }, 'sn.ico.storm'),
  nightlord_eclipse_beam: pixmap({
    rows: [
      '.vrrrv.',
      '.rkkkr.',
      '.drrrd.',
      '..rkr..',
      '..rkr..',
      '.drkrd.',
      'v.rkr.v',
    ],
    key: { r: 'rose.lt', d: 'rose.dk', v: 'violet.dk', k: 'root.0' },
  }, 'sn.ico.void'),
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

/** Build the left and right page nodes (each 126 x 148) for the Rest Camps & Orbital Judgment Arts spread. */
export function sanctumPages(v: SanctumSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const camps = v.camps.slice(0, 4);
  const arts = v.arts.slice(0, 4);
  const anyKindled =
    camps.some((c) => c.kindled) ||
    /^([1-9]\d*)\//.test(v.campShortTally.trim()) ||
    /^([1-9]\d*)\//.test(v.campTally.trim());
  const anyMastered =
    arts.some((a) => a.mastered) ||
    /^([1-9]\d*)\//.test(v.artTally.trim());

  // ---- Left Page (126 x 148): Rest Camps ----
  // y = 0..10 (h = 11): 4 zero-ellipsis mode pills (26 + 2 + 28 + 2 + 32 + 2 + 34 = 126)
  const left: Node[] = [
    smallPill('sn.mode.atlas', 0, 0, 26, cutSmall(w.atlasTab, 22), false, () => v.onAtlasMode()),
    smallPill('sn.mode.expeditions', 28, 0, 28, cutSmall(w.expeditionsTab, 24), false, () => v.onExpeditionsMode()),
    smallPill('sn.mode.vaults', 58, 0, 32, cutSmall(w.vaultsTab, 28), false, () => v.onVaultsMode()),
    smallPill('sn.mode.sanctum', 92, 0, 34, cutSmall(w.sanctumTab, 30), true, () => {}, { activeBg: 'ember.dk' }),
  ];

  // y = 13..22 (h = 10): 3 zero-ellipsis Camp Filter Chips + right-aligned short tally
  const campShortTxt = cutSmall(v.campShortTally, 36);
  const campShortW = measure(campShortTxt, SMALL);
  left.push(
    filterChip('sn.cf.all', 0, 13, 22, w.campFilters.all, v.campFilter === 'all', 'root.2', () => v.onCampFilter('all')),
    filterChip('sn.cf.kindled', 24, 13, 36, w.campFilters.kindled, v.campFilter === 'kindled', 'growth.dk', () => v.onCampFilter('kindled')),
    filterChip('sn.cf.unkindled', 62, 13, 26, w.campFilters.unkindled, v.campFilter === 'unkindled', 'ember.dk', () => v.onCampFilter('unkindled')),
    {
      id: 'sn.left.tally',
      x: 90,
      y: 14,
      w: 36,
      h: 8,
      read: { text: `${w.leftTitle} ${v.campTally}` },
      paint: (g) => {
        g.text(campShortTxt, 36 - campShortW, 1, anyKindled ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    rule(24),
  );

  // y = 26..144: Up to 4 Rest Camp Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!camps.length) {
    left.push(emptyCard('sn.camp.empty', w.emptyCamp));
  } else {
    camps.forEach((card, i) => {
      const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
      const accentTextCol = darkAccent(card.accent);

      // Row 1 (y = 2): Name + right-aligned Status Pill
      const statusTxt = cutSmall(card.statusLabel, 36);
      const statusW = measure(statusTxt, SMALL);
      const statusPillW = statusW + 4;
      const statusPillX = PW - 3 - statusPillW;
      const nameMaxW = Math.max(20, statusPillX - 14 - 3);
      const nameTxt = cutSmall(card.name, nameMaxW);

      // Row 2 (y = 11): Biome Zone + right-aligned Track pill/label
      const trackTxt = cutSmall(card.trackLabel, 38);
      const trackW = measure(trackTxt, SMALL);
      const trackPillW = trackW + 4;
      const trackPillX = PW - 3 - trackPillW;
      const zoneRightEdge = card.tracked ? trackPillX : PW - 3 - trackW;
      const zoneMaxW = Math.max(20, zoneRightEdge - 14 - 3);
      const zoneTxt = cutSmall(card.biomeZone, zoneMaxW);

      // Row 3 (y = 19): Boon Summary (full 118px width)
      const boonTxt = cutSmall(card.boonSummary, 118);

      left.push({
        id: `sn.camp.${card.id}`,
        x: 0,
        y: cy,
        w: PW,
        h: CARD_H,
        takes: true,
        focus: true,
        read: {
          label: `${card.name} ${card.biomeZone} ${card.statusLabel} ${card.boonSummary}`,
          on: card.tracked,
        },
        on: { click: () => v.onTrackCamp(card.id) },
        paint: (g, live) => {
          const border: Colour = live.focus && !live.hover ? 'salt' : card.tracked ? 'root.0' : 'clay.sh';
          const fill: Colour = card.tracked || live.hover ? 'clay.lt' : 'clay.face';
          g.fill(0, 0, PW, CARD_H, border);
          g.fill(1, 1, PW - 2, CARD_H - 2, fill);
          g.fill(1, 1, 2, CARD_H - 2, card.accent);
          g.map(CAMP_ICONS[card.id], 5, 3);

          // Row 1 (y = 2): Name + Status Pill
          g.text(nameTxt, 14, 2, 'ink', false, SMALL);
          g.fill(statusPillX, 1, statusPillW, 7, card.kindled ? 'growth.dk' : 'clay.sh');
          g.text(statusTxt, centreX(statusTxt, statusPillX, statusPillW, SMALL), 2, card.kindled ? 'salt' : 'ink.faded', false, SMALL);

          // Row 2 (y = 11): Biome Zone + Track pill/text
          g.text(zoneTxt, 14, 11, accentTextCol, false, SMALL);
          if (card.tracked) {
            g.fill(trackPillX, 10, trackPillW, 7, 'ember.dk');
            g.text(trackTxt, centreX(trackTxt, trackPillX, trackPillW, SMALL), 11, 'salt', false, SMALL);
          } else {
            g.text(trackTxt, PW - 3 - trackW, 11, 'ink.faded', false, SMALL);
          }

          // Row 3 (y = 19): Boon Summary
          g.text(boonTxt, 5, 19, 'ink.faded', false, SMALL);
        },
      });
    });
  }

  // ---- Right Page (126 x 148): Orbital Judgment Arts ----
  // y = 0..11: Page heading (x=0, w=70) + right-aligned art tally (x=72, y=2, w=54, h=9)
  const artTallyTxt = cutSmall(v.artTally, 54);
  const artTallyW = measure(artTallyTxt, SMALL);
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: 70, text: cut(w.rightTitle, 70) }),
    {
      id: 'sn.right.tally',
      x: 72,
      y: 2,
      w: 54,
      h: 9,
      read: { text: v.artTally },
      paint: (g) => {
        g.text(artTallyTxt, 54 - artTallyW, 2, anyMastered ? 'growth.dk' : 'ink.faded', false, SMALL);
      },
    },
    // y = 13..22 (h = 10): 5 zero-ellipsis Elemental Filter Chips (20 + 1 + 26 + 1 + 26 + 1 + 27 + 1 + 23 = 126)
    filterChip('sn.af.all', 0, 13, 20, w.artFilters.all, v.artFilter === 'all', 'root.2', () => v.onArtFilter('all')),
    filterChip('sn.af.solar', 21, 13, 26, w.artFilters.solar, v.artFilter === 'solar', 'ember.dk', () => v.onArtFilter('solar')),
    filterChip('sn.af.frost', 48, 13, 26, w.artFilters.frost, v.artFilter === 'frost', 'cyan.dk', () => v.onArtFilter('frost')),
    filterChip('sn.af.storm', 75, 13, 27, w.artFilters.storm, v.artFilter === 'storm', 'arm.dk', () => v.onArtFilter('storm')),
    filterChip('sn.af.void', 103, 13, 23, w.artFilters.void, v.artFilter === 'void', 'violet.dk', () => v.onArtFilter('void')),
    rule(24),
  ];

  // y = 26..144: Up to 4 Orbital Art Cards (y = 26 + i * 30, h = 28, w = 126) or centered empty card
  if (!arts.length) {
    right.push(emptyCard('sn.art.empty', w.emptyArt));
  } else {
    arts.forEach((card, i) => {
      const cy = Math.min(PAGE_FOOT - CARD_H, CARD_TOP + i * CARD_STEP);
      const accentTextCol = darkAccent(card.accent);

      // Row 1 (y = 2): Name + right-aligned Anticipation Pill
      const antTxt = cutSmall(card.anticipationText, 40);
      const antW = measure(antTxt, SMALL);
      const antPillW = antW + 4;
      const antPillX = PW - 3 - antPillW;
      const nameMaxW = Math.max(20, antPillX - 14 - 3);
      const nameTxt = cutSmall(card.name, nameMaxW);

      // Row 2 (y = 11): Pattern Summary + right-aligned Source Pill
      const srcTxt = cutSmall(card.sourceLabel, 38);
      const srcW = measure(srcTxt, SMALL);
      const srcPillW = srcW + 4;
      const srcPillX = PW - 3 - srcPillW;
      const patMaxW = Math.max(20, srcPillX - 14 - 3);
      const patTxt = cutSmall(card.patternSummary, patMaxW);

      // Row 3 (y = 19): Dodge Cue (112px) + 4x4 mastery pip at (119, 20)
      const cueTxt = cutSmall(card.dodgeCue, 112);

      right.push({
        id: `sn.art.${card.id}`,
        x: 0,
        y: cy,
        w: PW,
        h: CARD_H,
        takes: true,
        focus: true,
        read: {
          label: `${card.name} ${card.anticipationText} ${card.patternSummary} ${card.sourceLabel} ${card.dodgeCue}`,
          on: card.selected,
        },
        on: { click: () => v.onSelectArt(card.id) },
        paint: (g, live) => {
          const border: Colour = live.focus && !live.hover ? 'salt' : card.selected ? 'root.0' : 'clay.sh';
          const fill: Colour = card.selected || live.hover ? 'clay.lt' : 'clay.face';
          g.fill(0, 0, PW, CARD_H, border);
          g.fill(1, 1, PW - 2, CARD_H - 2, fill);
          g.fill(1, 1, 2, CARD_H - 2, card.accent);
          g.map(ART_ICONS[card.id], 5, 3);

          // Row 1 (y = 2): Name + Anticipation Pill
          g.text(nameTxt, 14, 2, 'ink', false, SMALL);
          g.fill(antPillX, 1, antPillW, 7, accentTextCol);
          g.text(antTxt, centreX(antTxt, antPillX, antPillW, SMALL), 2, 'salt', false, SMALL);

          // Row 2 (y = 11): Pattern Summary + Source Pill
          g.text(patTxt, 14, 11, accentTextCol, false, SMALL);
          g.fill(srcPillX, 10, srcPillW, 7, card.source === 'hero' ? 'violet.dk' : 'blood.dk');
          g.text(srcTxt, centreX(srcTxt, srcPillX, srcPillW, SMALL), 11, 'salt', false, SMALL);

          // Row 3 (y = 19): Dodge Cue + 4x4 mastery pip
          g.text(cueTxt, 5, 19, 'ink.faded', false, SMALL);
          g.fill(119, 20, 4, 4, card.mastered ? 'growth.dk' : 'clay.sh');
        },
      });
    });
  }

  return { left, right };
}
